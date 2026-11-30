import crypto from 'node:crypto';
import type { Express } from 'express';
import {
  IS_DEMO_MODE,
  LOGIN_IP_BURST_MAX,
  LOGIN_MAX_ATTEMPTS,
  clampString,
} from '../config.ts';
import {
  db,
  findUserById,
  listUsers,
  recordAuditLog,
  runInTransaction,
  setMeta,
  upsertUserRow,
} from '../database.ts';
import {
  broadcastSse,
  checkLoginLockout,
  clearLoginAttempts,
  clearSessionCookie,
  getClientIp,
  hasAdminCredentialsConfigured,
  hashPassword,
  isComexAdmin,
  recordLoginFailure,
  requireAuth,
  setSessionCookie,
  signSessionToken,
  timingSafeCompareStrings,
  toPublicUser,
  verifyScryptPassword,
} from '../security.ts';
import type { AuthenticatedRequest, StoredUser } from '../types.ts';

export function registerAuthAndUserRoutes(app: Express): void {
  app.get('/api/auth/status', (_req, res) => {
    const users = listUsers();
    const adminUser = users.find((u) => isComexAdmin(u)) || users[0];
    res.json({
      needsAdminSetup: !hasAdminCredentialsConfigured(),
      adminName: adminUser?.name || 'Henrique',
      adminEmail: adminUser?.email || 'export04@protork.com',
      demoMode: IS_DEMO_MODE,
    });
  });

  app.post('/api/auth/bootstrap-admin', (req, res) => {
    if (hasAdminCredentialsConfigured()) {
      res.status(409).json({
        error: 'A senha inicial do Administrador Comex já foi configurada.',
      });
      return;
    }

    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';
    const keepConnected = Boolean(req.body?.keepConnected);

    if (password.trim().length < 6) {
      res.status(400).json({
        error:
          'Defina uma senha com pelo menos 6 caracteres para o Administrador Comex.',
      });
      return;
    }

    const users = listUsers();
    const adminUser = users.find((u) => isComexAdmin(u));
    if (!adminUser) {
      res.status(500).json({ error: 'Conta de Administrador Comex não localizada.' });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const now = new Date().toISOString();
    const updatedAdmin: StoredUser = {
      ...adminUser,
      passwordHash: hash,
      passwordSalt: salt,
      updatedAt: now,
    };

    runInTransaction(() => {
      upsertUserRow(updatedAdmin);
      setMeta('admin_bootstrap_done', 'true');
    });

    const token = signSessionToken(updatedAdmin.id);
    if (keepConnected) {
      setSessionCookie(req, res, token);
    }

    const publicUsers = listUsers().map(toPublicUser);
    broadcastSse('users', { users: publicUsers });
    res.status(201).json({ token, user: toPublicUser(updatedAdmin) });
  });

  app.post('/api/auth/login', (req, res) => {
    const identifier = clampString(req.body?.identifier, 160).trim().toLowerCase();
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';
    const keepConnected = Boolean(req.body?.keepConnected);

    if (!identifier || !password) {
      res.status(400).json({ error: 'Informe o usuário e a senha para entrar.' });
      return;
    }

    const clientIp = getClientIp(req);
    const rateKeys = [
      { key: `acct:${identifier}`, maxAttempts: LOGIN_MAX_ATTEMPTS },
      { key: `pair:${clientIp}:${identifier}`, maxAttempts: LOGIN_MAX_ATTEMPTS },
      { key: `ip:${clientIp}`, maxAttempts: LOGIN_IP_BURST_MAX },
    ];

    const lockout = checkLoginLockout(rateKeys);
    if (lockout.locked) {
      const mins = Math.max(1, Math.ceil(lockout.retryAfterSeconds / 60));
      res.setHeader('Retry-After', String(lockout.retryAfterSeconds));
      res.status(429).json({
        error: `Muitas tentativas incorretas de login. Aguarde ${mins} minuto(s) antes de tentar novamente.`,
        retryAfterSeconds: lockout.retryAfterSeconds,
      });
      return;
    }

    const matched = listUsers().find(
      (u) =>
        u.name.trim().toLowerCase() === identifier ||
        u.email.trim().toLowerCase() === identifier
    );

    if (!matched) {
      const failState = recordLoginFailure(rateKeys);
      if (failState.locked) {
        const mins = Math.max(1, Math.ceil(failState.retryAfterSeconds / 60));
        recordAuditLog({
          actorName: identifier,
          action: 'LOGIN_LOCKED',
          entityType: 'auth',
          entityId: identifier,
          summary: `Bloqueio temporário após ${LOGIN_MAX_ATTEMPTS} tentativas falhas (IP ${clientIp}).`,
        });
        res.setHeader('Retry-After', String(failState.retryAfterSeconds));
        res.status(429).json({
          error: `Limite de ${LOGIN_MAX_ATTEMPTS} tentativas excedido. Acesso bloqueado temporariamente por ${mins} minuto(s).`,
          retryAfterSeconds: failState.retryAfterSeconds,
        });
        return;
      }
      res.status(401).json({
        error: `Usuário não Cadastrado (${failState.remainingAttempts} tentativa(s) restante(s))`,
      });
      return;
    }

    const envAdminPass = process.env.ADMIN_PASSCODE?.trim();
    let valid = false;

    if (matched.passwordHash && matched.passwordSalt) {
      valid = verifyScryptPassword(
        password,
        matched.passwordHash,
        matched.passwordSalt
      );
    }

    if (
      !valid &&
      envAdminPass &&
      isComexAdmin(matched) &&
      matched.id === 'user-henrique'
    ) {
      valid = timingSafeCompareStrings(password, envAdminPass);
    }

    if (!matched.passwordHash && !(envAdminPass && isComexAdmin(matched))) {
      res.status(401).json({
        error:
          'Senha ainda não definida para este usuário. Solicite ao Administrador Comex.',
      });
      return;
    }

    if (!valid) {
      const failState = recordLoginFailure(rateKeys);
      if (failState.locked) {
        const mins = Math.max(1, Math.ceil(failState.retryAfterSeconds / 60));
        recordAuditLog({
          actor: matched,
          action: 'LOGIN_LOCKED',
          entityType: 'auth',
          entityId: matched.id,
          summary: `Conta bloqueada temporariamente por ${mins} min após ${LOGIN_MAX_ATTEMPTS} erros de senha (IP ${clientIp}).`,
        });
        res.setHeader('Retry-After', String(failState.retryAfterSeconds));
        res.status(429).json({
          error: `Limite de ${LOGIN_MAX_ATTEMPTS} tentativas excedido. Aguarde ${mins} minuto(s) antes de tentar novamente.`,
          retryAfterSeconds: failState.retryAfterSeconds,
        });
        return;
      }
      res.status(401).json({
        error: `Usuário e Senha não coincidem (${failState.remainingAttempts} tentativa(s) restante(s))`,
      });
      return;
    }

    clearLoginAttempts([
      `acct:${identifier}`,
      `pair:${clientIp}:${identifier}`,
    ]);
    recordAuditLog({
      actor: matched,
      action: 'LOGIN_SUCCESS',
      entityType: 'auth',
      entityId: matched.id,
      summary: `Login efetuado por ${matched.name} (${matched.role}).`,
    });

    const token = signSessionToken(matched.id);
    if (keepConnected) {
      setSessionCookie(req, res, token);
    } else {
      clearSessionCookie(req, res);
    }

    res.json({ token, user: toPublicUser(matched) });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const freshToken = signSessionToken(user.id);
    if (req.authMethod === 'cookie') {
      setSessionCookie(req, res, freshToken);
    }
    res.json({ token: freshToken, user: toPublicUser(user), demoMode: IS_DEMO_MODE });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/users', requireAuth, (_req, res) => {
    res.json({ users: listUsers().map(toPublicUser) });
  });

  app.post('/api/users', requireAuth, (req: AuthenticatedRequest, res) => {
    if (!isComexAdmin(req.authUser)) {
      res.status(403).json({
        error: 'Somente o Administrador Comex pode criar novos usuários.',
      });
      return;
    }

    const name = clampString(req.body?.name, 120).trim();
    const email = clampString(req.body?.email, 160).trim();
    const role = clampString(req.body?.role, 80).trim() || 'Analista de Comex';
    const avatarBg = clampString(req.body?.avatarBg, 40) || 'bg-yellow-400';
    const avatarUrl =
      typeof req.body?.avatarUrl === 'string' && req.body.avatarUrl.trim()
        ? clampString(req.body.avatarUrl.trim(), 1_500_000)
        : undefined;
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (!name) {
      res.status(400).json({ error: 'Informe o nome completo do usuário.' });
      return;
    }
    if (password.trim().length < 4) {
      res.status(400).json({
        error: 'Defina uma senha com pelo menos 4 caracteres.',
      });
      return;
    }

    const duplicate = listUsers().some(
      (u) => u.name.trim().toLowerCase() === name.toLowerCase()
    );
    if (duplicate) {
      res.status(409).json({
        error: 'Já existe um usuário cadastrado com este nome.',
      });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const now = new Date().toISOString();
    const created: StoredUser = {
      id: `user-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      name,
      email,
      role,
      avatarBg,
      avatarUrl,
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: now,
      updatedAt: now,
    };

    upsertUserRow(created);

    const publicUsers = listUsers().map(toPublicUser);
    broadcastSse('users', { users: publicUsers });
    res.status(201).json({ user: toPublicUser(created), users: publicUsers });
  });

  app.put('/api/users/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const targetId = req.params.id;
    const caller = req.authUser!;
    const callerIsAdmin = isComexAdmin(caller);

    if (!callerIsAdmin && caller.id !== targetId) {
      res.status(403).json({
        error: 'Somente o Administrador Comex pode editar outros usuários.',
      });
      return;
    }

    const existing = findUserById(targetId);
    if (!existing) {
      res.status(404).json({ error: 'Usuário não encontrado.' });
      return;
    }

    const nextName =
      req.body?.name !== undefined
        ? clampString(req.body.name, 120).trim()
        : existing.name;

    if (!nextName) {
      res.status(400).json({ error: 'O nome do usuário não pode ficar vazio.' });
      return;
    }

    const duplicate = listUsers().some(
      (u) =>
        u.id !== targetId &&
        u.name.trim().toLowerCase() === nextName.toLowerCase()
    );
    if (duplicate) {
      res.status(409).json({
        error: 'Já existe outro usuário com este nome.',
      });
      return;
    }

    const updated: StoredUser = {
      ...existing,
      name: nextName,
      email:
        req.body?.email !== undefined
          ? clampString(req.body.email, 160).trim()
          : existing.email,
      avatarBg:
        req.body?.avatarBg !== undefined
          ? clampString(req.body.avatarBg, 40) || 'bg-yellow-400'
          : existing.avatarBg,
      avatarUrl:
        req.body?.avatarUrl === null || req.body?.avatarUrl === ''
          ? undefined
          : req.body?.avatarUrl !== undefined
          ? clampString(req.body.avatarUrl, 1_500_000)
          : existing.avatarUrl,
      role:
        callerIsAdmin && req.body?.role !== undefined
          ? clampString(req.body.role, 80).trim() || existing.role
          : existing.role,
      updatedAt: new Date().toISOString(),
    };

    if (typeof req.body?.password === 'string' && req.body.password.length > 0) {
      if (req.body.password.trim().length < 4) {
        res.status(400).json({
          error: 'A nova senha deve ter pelo menos 4 caracteres.',
        });
        return;
      }
      const { hash, salt } = hashPassword(req.body.password);
      updated.passwordHash = hash;
      updated.passwordSalt = salt;
    }

    upsertUserRow(updated);

    const publicUsers = listUsers().map(toPublicUser);
    broadcastSse('users', { users: publicUsers });
    res.json({ user: toPublicUser(updated), users: publicUsers });
  });

  app.delete('/api/users/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    if (!isComexAdmin(req.authUser)) {
      res.status(403).json({
        error: 'Somente o Administrador Comex pode excluir usuários.',
      });
      return;
    }

    const targetId = req.params.id;
    if (req.authUser?.id === targetId) {
      res.status(400).json({
        error: 'Você não pode excluir o usuário atualmente conectado.',
      });
      return;
    }

    const allUsers = listUsers();
    if (allUsers.length <= 1) {
      res.status(400).json({
        error: 'Não é possível excluir o único usuário cadastrado.',
      });
      return;
    }

    const info = db.prepare('DELETE FROM users WHERE id = ?').run(targetId);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Usuário não encontrado.' });
      return;
    }

    const publicUsers = listUsers().map(toPublicUser);
    broadcastSse('users', { users: publicUsers });
    res.json({ ok: true, users: publicUsers });
  });
}
