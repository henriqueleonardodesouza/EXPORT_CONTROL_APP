import fs from 'node:fs';
import path from 'node:path';
import type { Express } from 'express';
import {
  BACKUPS_DIR,
  BACKUP_FILE_RE,
  BACKUP_RETENTION_DAYS,
} from '../config.ts';
import {
  createDatabaseBackup,
  getMeta,
  listAuditLogs,
  listBackupFiles,
  recordAuditLog,
} from '../database.ts';
import { isComexAdmin, requireAuth } from '../security.ts';
import type { AuthenticatedRequest } from '../types.ts';

export function registerAdminRoutes(app: Express): void {
  app.get('/api/backups', requireAuth, (req: AuthenticatedRequest, res) => {
    if (!isComexAdmin(req.authUser)) {
      res.status(403).json({
        error: 'Somente o Administrador Comex pode gerenciar backups do servidor.',
      });
      return;
    }
    res.json({
      backups: listBackupFiles(),
      retentionDays: BACKUP_RETENTION_DAYS,
      lastAutoBackupAt: getMeta('last_auto_backup_at'),
    });
  });

  app.post('/api/backups/now', requireAuth, (req: AuthenticatedRequest, res) => {
    if (!isComexAdmin(req.authUser)) {
      res.status(403).json({
        error: 'Somente o Administrador Comex pode gerar cópias de segurança.',
      });
      return;
    }

    try {
      const result = createDatabaseBackup('manual');
      recordAuditLog({
        actor: req.authUser,
        action: 'BACKUP_MANUAL',
        entityType: 'backup',
        entityId: result.file.name,
        summary: `Cópia de segurança manual gerada: ${result.file.name}.`,
      });
      res.status(201).json({
        backup: result.file,
        backups: listBackupFiles(),
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Erro ao gerar backup do banco SQLite.';
      res.status(500).json({ error: message });
    }
  });

  app.get(
    '/api/backups/:filename',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      if (!isComexAdmin(req.authUser)) {
        res.status(403).json({
          error:
            'Somente o Administrador Comex pode baixar backups do banco de dados.',
        });
        return;
      }

      const filename = String(req.params.filename || '').trim();
      if (!BACKUP_FILE_RE.test(filename)) {
        res.status(400).json({ error: 'Nome de arquivo de backup inválido.' });
        return;
      }

      const resolved = path.resolve(BACKUPS_DIR, filename);
      if (
        !resolved.startsWith(BACKUPS_DIR + path.sep) ||
        !fs.existsSync(resolved)
      ) {
        res.status(404).json({ error: 'Arquivo de backup não encontrado.' });
        return;
      }

      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${filename}"`
      );
      res.sendFile(resolved);
    }
  );

  app.get('/api/audit-logs', requireAuth, (req: AuthenticatedRequest, res) => {
    if (!isComexAdmin(req.authUser)) {
      res.status(403).json({
        error:
          'Somente o Administrador Comex pode consultar a trilha de auditoria.',
      });
      return;
    }
    const limit = Number(req.query?.limit) || 200;
    res.json({ logs: listAuditLogs(limit) });
  });
}
