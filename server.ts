import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const SQLITE_DB_FILE = path.join(DATA_DIR, 'exportflow.db');
const LEGACY_JSON_DB_FILE = path.join(DATA_DIR, 'exportflow-db.json');
const LEGACY_UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

const ADMIN_ROLE = 'Administrador Comex';
const SESSION_COOKIE_NAME = 'ef_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const OPERATIONAL_TIMEZONE = 'America/Sao_Paulo';
const IS_DEMO_MODE = String(process.env.EXPORT_FLOW_DEMO_MODE || '').toLowerCase() === 'true';

const SAFE_ID_RE = /^[a-zA-Z0-9_.-]{1,128}$/;

interface StoredUser {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarBg: string;
  avatarUrl?: string;
  passwordHash?: string;
  passwordSalt?: string;
  createdAt: string;
  updatedAt: string;
}

interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarBg: string;
  avatarUrl?: string;
  hasPassword: boolean;
}

interface AuthenticatedRequest extends Request {
  authUser?: StoredUser;
  authMethod?: 'bearer' | 'cookie';
}

function ensureStorageDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function getOperationalYear(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: OPERATIONAL_TIMEZONE,
    year: 'numeric',
  }).formatToParts(now);
  const yearVal = parts.find((p) => p.type === 'year')?.value;
  return yearVal ? parseInt(yearVal, 10) : now.getUTCFullYear();
}

function getOperationalTodayIso(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: OPERATIONAL_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (t: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === t)?.value || '00';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function buildDefaultRoster(): StoredUser[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'user-henrique',
      name: 'Henrique',
      email: 'export04@protork.com',
      role: ADMIN_ROLE,
      avatarBg: 'bg-yellow-400',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'user-2',
      name: 'Fernanda Lima',
      email: 'fernanda.lima@exportflow.com',
      role: 'Analista Sênior Comex',
      avatarBg: 'bg-emerald-600',
      avatarUrl:
        'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&q=80&w=250',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'user-3',
      name: 'Carlos Eduardo',
      email: 'carlos.eduardo@exportflow.com',
      role: 'Gerente de Operações',
      avatarBg: 'bg-blue-600',
      avatarUrl:
        'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=250',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'user-4',
      name: 'Mariana Santos',
      email: 'mariana.santos@exportflow.com',
      role: 'Coordenadora de Logística',
      avatarBg: 'bg-purple-600',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'user-5',
      name: 'Ricardo Oliveira',
      email: 'ricardo.oliveira@exportflow.com',
      role: 'Especialista em Compliance',
      avatarBg: 'bg-amber-600',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

// ==========================================
// SQLITE DATABASE INITIALIZATION & MIGRATION
// ==========================================
ensureStorageDirs();
const db = new DatabaseSync(SQLITE_DB_FILE);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;

  CREATE TABLE IF NOT EXISTS app_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sequences (
    name TEXT PRIMARY KEY,
    current_value INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    role TEXT NOT NULL,
    avatar_bg TEXT NOT NULL,
    avatar_url TEXT,
    password_hash TEXT,
    password_salt TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS processes (
    id TEXT PRIMARY KEY,
    uuid TEXT UNIQUE NOT NULL,
    status TEXT NOT NULL,
    cliente TEXT NOT NULL,
    responsavel TEXT NOT NULL,
    abertura TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    payload_json TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_processes_status ON processes(status);
  CREATE INDEX IF NOT EXISTS idx_processes_updated_at ON processes(updated_at DESC);

  CREATE TABLE IF NOT EXISTS importers (
    id TEXT PRIMARY KEY,
    codigo_senior TEXT,
    cliente TEXT NOT NULL,
    payload_json TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS checklist_templates (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    modal TEXT,
    is_module INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    payload_json TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS master_data (
    id TEXT PRIMARY KEY CHECK (id = 'singleton'),
    payload_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS file_blobs (
    process_id TEXT NOT NULL,
    blob_id TEXT NOT NULL,
    data_url TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (process_id, blob_id)
  );
`);

function getMeta(key: string): string | null {
  const row = db
    .prepare('SELECT value FROM app_meta WHERE key = ?')
    .get(key) as { value?: string } | undefined;
  return row?.value ?? null;
}

function setMeta(key: string, value: string): void {
  db.prepare(
    `INSERT INTO app_meta (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(key, value);
}

function runInTransaction<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback failure
    }
    throw err;
  }
}

function getOrCreateSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret) return envSecret;
  const existing = getMeta('session_secret');
  if (existing) return existing;
  const generated = crypto.randomBytes(32).toString('hex');
  setMeta('session_secret', generated);
  return generated;
}

const SESSION_SECRET = getOrCreateSessionSecret();

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.length > maxLen ? val.slice(0, maxLen) : val;
}

function sanitizeSafeId(raw: string): string | null {
  const cleaned = String(raw || '').trim();
  if (!SAFE_ID_RE.test(cleaned)) return null;
  return cleaned;
}

function normalizeProcessFinancialsServer(proc: any): any {
  const valorFOB = Math.max(0, Number(proc.valorFOB) || 0);
  const hasExplicitFreteEst =
    proc.freteEstimado !== undefined && proc.freteEstimado !== null;
  const hasExplicitSeguroEst =
    proc.seguroEstimado !== undefined && proc.seguroEstimado !== null;
  const freteLegacy = Math.max(0, Number(proc.frete) || 0);
  const seguroLegacy = Math.max(0, Number(proc.seguro) || 0);

  const shouldFallbackFrete =
    !hasExplicitFreteEst ||
    (Number(proc.freteEstimado) === 0 &&
      proc.valorCIFEstimado === undefined &&
      proc.freteRealizado === undefined &&
      freteLegacy > 0);
  const shouldFallbackSeguro =
    !hasExplicitSeguroEst ||
    (Number(proc.seguroEstimado) === 0 &&
      proc.valorCIFEstimado === undefined &&
      proc.seguroRealizado === undefined &&
      seguroLegacy > 0);

  const freteEstimado = Math.max(
    0,
    Number(shouldFallbackFrete ? freteLegacy : proc.freteEstimado) || 0
  );
  const seguroEstimado = Math.max(
    0,
    Number(shouldFallbackSeguro ? seguroLegacy : proc.seguroEstimado) || 0
  );
  const valorCIFEstimado = valorFOB + freteEstimado + seguroEstimado;

  const hasFreteRealizado =
    proc.freteRealizado !== undefined &&
    proc.freteRealizado !== null &&
    Number.isFinite(Number(proc.freteRealizado));
  const hasSeguroRealizado =
    proc.seguroRealizado !== undefined &&
    proc.seguroRealizado !== null &&
    Number.isFinite(Number(proc.seguroRealizado));

  const freteRealizado = hasFreteRealizado
    ? Math.max(0, Number(proc.freteRealizado))
    : undefined;
  const seguroRealizado = hasSeguroRealizado
    ? Math.max(0, Number(proc.seguroRealizado))
    : undefined;
  const hasRealizado = hasFreteRealizado || hasSeguroRealizado;

  const freteVigente = freteRealizado !== undefined ? freteRealizado : freteEstimado;
  const seguroVigente = seguroRealizado !== undefined ? seguroRealizado : seguroEstimado;
  const valorCIFRealizado = hasRealizado
    ? valorFOB + freteVigente + seguroVigente
    : undefined;
  const valorCIFVigente =
    valorCIFRealizado !== undefined ? valorCIFRealizado : valorCIFEstimado;

  return {
    ...proc,
    valorFOB,
    freteEstimado,
    seguroEstimado,
    valorCIFEstimado,
    ...(freteRealizado !== undefined ? { freteRealizado } : { freteRealizado: undefined }),
    ...(seguroRealizado !== undefined ? { seguroRealizado } : { seguroRealizado: undefined }),
    ...(valorCIFRealizado !== undefined
      ? { valorCIFRealizado }
      : { valorCIFRealizado: undefined }),
    frete: freteVigente,
    seguro: seguroVigente,
    valorCIF: valorCIFVigente,
  };
}

function sanitizeProcessForStorage(proc: any): any {
  if (!proc || typeof proc !== 'object') return proc;
  const copy = normalizeProcessFinancialsServer({ ...proc });
  if (Array.isArray(copy.arquivos)) {
    copy.arquivos = copy.arquivos.slice(0, 200).map((f: any) => {
      if (!f || typeof f !== 'object') return f;
      const cleanFile = { ...f };
      if (
        cleanFile.blobId &&
        typeof cleanFile.dataUrl === 'string' &&
        cleanFile.dataUrl.length > 20_000
      ) {
        delete cleanFile.dataUrl;
      }
      return cleanFile;
    });
  }
  if (
    copy.proforma &&
    typeof copy.proforma === 'object' &&
    copy.proforma.blobId &&
    typeof copy.proforma.dataUrl === 'string' &&
    copy.proforma.dataUrl.length > 60_000
  ) {
    copy.proforma = {
      ...copy.proforma,
      dataUrl: '',
    };
  }
  return copy;
}

function syncSequenceAboveExistingIds(ids: string[]): void {
  const maxByYear = new Map<number, number>();
  for (const id of ids) {
    const match = String(id || '').match(/^EX-(\d{4})-(\d+)$/i);
    if (!match) continue;
    const year = parseInt(match[1], 10);
    const num = parseInt(match[2], 10);
    if (Number.isFinite(year) && Number.isFinite(num)) {
      maxByYear.set(year, Math.max(maxByYear.get(year) || 0, num));
    }
  }
  const stmt = db.prepare(
    `INSERT INTO sequences (name, current_value) VALUES (?, ?)
     ON CONFLICT(name) DO UPDATE SET current_value = MAX(sequences.current_value, excluded.current_value)`
  );
  for (const [year, maxNum] of maxByYear.entries()) {
    stmt.run(`process_seq_${year}`, maxNum);
  }
}

function allocateNextProcessIdInTx(year: number = getOperationalYear()): string {
  const seqName = `process_seq_${year}`;
  const currentRow = db
    .prepare('SELECT current_value FROM sequences WHERE name = ?')
    .get(seqName) as { current_value?: number } | undefined;

  let maxExisting = currentRow?.current_value ?? 0;
  const existingRows = db
    .prepare('SELECT id FROM processes WHERE id LIKE ?')
    .all(`EX-${year}-%`) as Array<{ id: string }>;
  for (const r of existingRows) {
    const m = r.id.match(/^EX-\d{4}-(\d+)$/i);
    if (m) {
      const n = parseInt(m[1], 10);
      if (Number.isFinite(n) && n > maxExisting) {
        maxExisting = n;
      }
    }
  }

  let nextNum = maxExisting + 1;
  let candidate = `EX-${year}-${String(nextNum).padStart(3, '0')}`;
  while (db.prepare('SELECT 1 FROM processes WHERE id = ?').get(candidate)) {
    nextNum++;
    candidate = `EX-${year}-${String(nextNum).padStart(3, '0')}`;
  }

  db.prepare(
    `INSERT INTO sequences (name, current_value) VALUES (?, ?)
     ON CONFLICT(name) DO UPDATE SET current_value = excluded.current_value`
  ).run(seqName, nextNum);

  return candidate;
}

function upsertUserRow(u: StoredUser): void {
  db.prepare(
    `INSERT INTO users (id, name, email, role, avatar_bg, avatar_url, password_hash, password_salt, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       email = excluded.email,
       role = excluded.role,
       avatar_bg = excluded.avatar_bg,
       avatar_url = excluded.avatar_url,
       password_hash = excluded.password_hash,
       password_salt = excluded.password_salt,
       updated_at = excluded.updated_at`
  ).run(
    u.id,
    u.name,
    u.email || '',
    u.role || 'Analista Comex',
    u.avatarBg || 'bg-yellow-400',
    u.avatarUrl || null,
    u.passwordHash || null,
    u.passwordSalt || null,
    u.createdAt || new Date().toISOString(),
    u.updatedAt || new Date().toISOString()
  );
}

function upsertProcessRow(proc: any, sortOrder?: number): void {
  const clean = sanitizeProcessForStorage(proc);
  const now = new Date().toISOString();
  const uuid = clean.uuid || `uuid-${clean.id}`;
  clean.uuid = uuid;
  const order =
    sortOrder !== undefined
      ? sortOrder
      : (() => {
          const minRow = db
            .prepare('SELECT MIN(sort_order) AS min_ord FROM processes')
            .get() as { min_ord?: number | null } | undefined;
          return minRow?.min_ord !== null && minRow?.min_ord !== undefined
            ? minRow.min_ord - 1
            : 0;
        })();

  db.prepare(
    `INSERT INTO processes (id, uuid, status, cliente, responsavel, abertura, updated_at, sort_order, payload_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       uuid = excluded.uuid,
       status = excluded.status,
       cliente = excluded.cliente,
       responsavel = excluded.responsavel,
       abertura = excluded.abertura,
       updated_at = excluded.updated_at,
       payload_json = excluded.payload_json`
  ).run(
    clean.id,
    uuid,
    String(clean.status || 'ABERTO'),
    String(clean.cliente || ''),
    String(clean.responsavel || ''),
    String(clean.abertura || getOperationalTodayIso()),
    String(clean.updatedAt || now),
    order,
    JSON.stringify(clean)
  );
}

function upsertImporterRow(imp: any): void {
  db.prepare(
    `INSERT INTO importers (id, codigo_senior, cliente, payload_json)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       codigo_senior = excluded.codigo_senior,
       cliente = excluded.cliente,
       payload_json = excluded.payload_json`
  ).run(
    String(imp.id),
    imp.codigoSenior ? String(imp.codigoSenior) : null,
    String(imp.cliente || ''),
    JSON.stringify(imp)
  );
}

function upsertTemplateRow(tpl: any): void {
  db.prepare(
    `INSERT INTO checklist_templates (id, name, modal, is_module, updated_at, payload_json)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       modal = excluded.modal,
       is_module = excluded.is_module,
       updated_at = excluded.updated_at,
       payload_json = excluded.payload_json`
  ).run(
    String(tpl.id),
    String(tpl.name || ''),
    tpl.modal ? String(tpl.modal) : null,
    tpl.isModule ? 1 : 0,
    String(tpl.updatedAt || new Date().toISOString()),
    JSON.stringify(tpl)
  );
}

function saveMasterDataRow(store: any): void {
  db.prepare(
    `INSERT INTO master_data (id, payload_json, updated_at)
     VALUES ('singleton', ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       payload_json = excluded.payload_json,
       updated_at = excluded.updated_at`
  ).run(JSON.stringify(store), new Date().toISOString());
}

function bootstrapAndMigrateDatabase(): void {
  const alreadyMigrated = getMeta('migrated_from_json');
  const userCount = (
    db.prepare('SELECT COUNT(*) AS cnt FROM users').get() as { cnt: number }
  ).cnt;

  if (!alreadyMigrated && fs.existsSync(LEGACY_JSON_DB_FILE)) {
    try {
      const raw = fs.readFileSync(LEGACY_JSON_DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as {
        seeded?: boolean;
        adminBootstrapDone?: boolean;
        users?: StoredUser[];
        processes?: any[];
        importers?: any[];
        masterData?: any;
        checklistTemplates?: any[];
      };

      runInTransaction(() => {
        const usersToInsert =
          Array.isArray(parsed.users) && parsed.users.length > 0
            ? parsed.users
            : buildDefaultRoster();
        for (const u of usersToInsert) {
          upsertUserRow(u);
        }

        const procs = Array.isArray(parsed.processes) ? parsed.processes : [];
        procs.forEach((p, idx) => {
          if (p && p.id) {
            upsertProcessRow(p, idx);
          }
        });
        syncSequenceAboveExistingIds(procs.map((p) => p?.id).filter(Boolean));

        const imps = Array.isArray(parsed.importers) ? parsed.importers : [];
        for (const imp of imps) {
          if (imp && imp.id) {
            upsertImporterRow(imp);
          }
        }

        if (parsed.masterData && typeof parsed.masterData === 'object') {
          saveMasterDataRow(parsed.masterData);
        }

        const tpls = Array.isArray(parsed.checklistTemplates)
          ? parsed.checklistTemplates
          : [];
        for (const tpl of tpls) {
          if (tpl && tpl.id) {
            upsertTemplateRow(tpl);
          }
        }

        // Migrate legacy upload JSON files into SQLite file_blobs
        if (fs.existsSync(LEGACY_UPLOADS_DIR)) {
          const uploadStmt = db.prepare(
            `INSERT OR IGNORE INTO file_blobs (process_id, blob_id, data_url, size_bytes, updated_at)
             VALUES (?, ?, ?, ?, ?)`
          );
          const now = new Date().toISOString();
          for (const entry of fs.readdirSync(LEGACY_UPLOADS_DIR)) {
            if (!entry.endsWith('.json')) continue;
            const sepIdx = entry.indexOf('__');
            if (sepIdx <= 0) continue;
            const procId = entry.slice(0, sepIdx);
            const blobId = entry.slice(sepIdx + 2, -5);
            try {
              const fileJson = JSON.parse(
                fs.readFileSync(path.join(LEGACY_UPLOADS_DIR, entry), 'utf-8')
              ) as { dataUrl?: string };
              if (fileJson.dataUrl) {
                uploadStmt.run(
                  procId,
                  blobId,
                  fileJson.dataUrl,
                  Buffer.byteLength(fileJson.dataUrl, 'utf-8'),
                  now
                );
              }
            } catch {
              // skip unreadable legacy blob
            }
          }
        }

        setMeta('seeded', parsed.seeded ? 'true' : 'false');
        setMeta(
          'admin_bootstrap_done',
          parsed.adminBootstrapDone ? 'true' : 'false'
        );
        setMeta('migrated_from_json', new Date().toISOString());
      });

      const backupPath = `${LEGACY_JSON_DB_FILE}.migrated.bak`;
      if (!fs.existsSync(backupPath)) {
        fs.renameSync(LEGACY_JSON_DB_FILE, backupPath);
      }
      console.log('EXPORT_FLOW: Migração automática de JSON para SQLite concluída.');
    } catch (err) {
      console.error('Erro na migração de JSON para SQLite:', err);
    }
  } else if (userCount === 0) {
    runInTransaction(() => {
      for (const u of buildDefaultRoster()) {
        upsertUserRow(u);
      }
      if (!getMeta('seeded')) setMeta('seeded', 'false');
      if (!getMeta('admin_bootstrap_done')) setMeta('admin_bootstrap_done', 'false');
    });
  }
}

bootstrapAndMigrateDatabase();

// ==========================================
// DATA ACCESS HELPERS
// ==========================================
function rowToStoredUser(row: any): StoredUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email || '',
    role: row.role,
    avatarBg: row.avatar_bg || 'bg-yellow-400',
    avatarUrl: row.avatar_url || undefined,
    passwordHash: row.password_hash || undefined,
    passwordSalt: row.password_salt || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function listUsers(): StoredUser[] {
  const rows = db
    .prepare('SELECT * FROM users ORDER BY created_at ASC, id ASC')
    .all();
  return rows.map(rowToStoredUser);
}

function findUserById(id: string): StoredUser | null {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  return row ? rowToStoredUser(row) : null;
}

function listProcesses(): any[] {
  const rows = db
    .prepare('SELECT payload_json FROM processes ORDER BY sort_order ASC, updated_at DESC')
    .all() as Array<{ payload_json: string }>;
  return rows
    .map((r) => {
      try {
        return JSON.parse(r.payload_json);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

function listImporters(): any[] {
  const rows = db
    .prepare('SELECT payload_json FROM importers ORDER BY cliente COLLATE NOCASE ASC')
    .all() as Array<{ payload_json: string }>;
  return rows
    .map((r) => {
      try {
        return JSON.parse(r.payload_json);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

function getMasterData(): any | null {
  const row = db
    .prepare("SELECT payload_json FROM master_data WHERE id = 'singleton'")
    .get() as { payload_json?: string } | undefined;
  if (!row?.payload_json) return null;
  try {
    return JSON.parse(row.payload_json);
  } catch {
    return null;
  }
}

function listChecklistTemplates(): any[] {
  const rows = db
    .prepare('SELECT payload_json FROM checklist_templates ORDER BY is_module ASC, name ASC')
    .all() as Array<{ payload_json: string }>;
  return rows
    .map((r) => {
      try {
        return JSON.parse(r.payload_json);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

function isComexAdmin(user?: StoredUser | null): boolean {
  return Boolean(
    user?.role && user.role.trim().toLowerCase() === ADMIN_ROLE.toLowerCase()
  );
}

function hashPassword(
  password: string,
  existingSalt?: string
): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

function verifyScryptPassword(
  password: string,
  storedHash?: string,
  storedSalt?: string
): boolean {
  if (!storedHash || !storedSalt) return false;
  try {
    const derived = crypto.scryptSync(password, storedSalt, 64);
    const expected = Buffer.from(storedHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function toPublicUser(u: StoredUser): PublicUser {
  const isEnvAdmin =
    u.id === 'user-henrique' && Boolean(process.env.ADMIN_PASSCODE?.trim());
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    avatarBg: u.avatarBg || 'bg-yellow-400',
    avatarUrl: u.avatarUrl,
    hasPassword: Boolean((u.passwordHash && u.passwordSalt) || isEnvAdmin),
  };
}

function signSessionToken(userId: string): string {
  const payload = {
    uid: userId,
    exp: Date.now() + SESSION_TTL_MS,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(
  token: string
): { uid: string; exp: number } | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  if (!timingSafeCompareStrings(sig, expectedSig)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf-8')
    ) as { uid?: string; exp?: number };
    if (!decoded.uid || !decoded.exp || decoded.exp < Date.now()) {
      return null;
    }
    return { uid: decoded.uid, exp: decoded.exp };
  } catch {
    return null;
  }
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  const result: Record<string, string> = {};
  if (!header) return result;
  header.split(';').forEach((pair) => {
    const idx = pair.indexOf('=');
    if (idx > 0) {
      const key = pair.slice(0, idx).trim();
      const val = pair.slice(idx + 1).trim();
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  });
  return result;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const xfProto = req.headers['x-forwarded-proto'];
  if (typeof xfProto === 'string' && xfProto.toLowerCase().includes('https')) {
    return true;
  }
  return false;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const parts = [`${SESSION_COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function hasAdminCredentialsConfigured(): boolean {
  if (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0) {
    return true;
  }
  if (getMeta('admin_bootstrap_done') === 'true') return true;
  return listUsers().some(
    (u) => isComexAdmin(u) && Boolean(u.passwordHash && u.passwordSalt)
  );
}

function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  let token: string | null = null;
  let method: 'bearer' | 'cookie' | null = null;

  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
    method = 'bearer';
  } else {
    const cookies = parseCookies(req);
    if (cookies[SESSION_COOKIE_NAME]) {
      token = cookies[SESSION_COOKIE_NAME];
      method = 'cookie';
    }
  }

  if (!token || !method) {
    res.status(401).json({ error: 'Sessão não autenticada.' });
    return;
  }

  if (
    method === 'cookie' &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())
  ) {
    const xReq = req.headers['x-requested-with'];
    const origin = req.headers.origin;
    const host = req.headers.host;
    const originMatchesHost =
      typeof origin === 'string' &&
      typeof host === 'string' &&
      (() => {
        try {
          return new URL(origin).host === host;
        } catch {
          return false;
        }
      })();
    if (xReq !== 'EXPORT_FLOW' && !originMatchesHost) {
      res.status(403).json({ error: 'Validação CSRF recusada.' });
      return;
    }
  }

  const parsed = verifySessionToken(token);
  if (!parsed) {
    res.status(401).json({ error: 'Sessão expirada ou inválida.' });
    return;
  }

  const user = findUserById(parsed.uid);
  if (!user) {
    res.status(401).json({ error: 'Usuário da sessão não encontrado.' });
    return;
  }

  req.authUser = user;
  req.authMethod = method;
  next();
}

// ==========================================
// REAL-TIME SSE BROADCAST BUS
// ==========================================
const sseClients = new Set<Response>();

function broadcastSse(event: string, data: unknown): void {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  sseClients.forEach((client) => {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  });
}

async function createServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  const httpServer = http.createServer(app);

  const jsonDefault = express.json({ limit: '10mb' });
  const jsonUploads = express.json({ limit: '25mb' });

  app.use((req, res, next) => {
    if (req.path.startsWith('/api/files/')) {
      return jsonUploads(req, res, next);
    }
    return jsonDefault(req, res, next);
  });

  // ==========================================
  // AUTH ROUTES
  // ==========================================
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

    const matched = listUsers().find(
      (u) =>
        u.name.trim().toLowerCase() === identifier ||
        u.email.trim().toLowerCase() === identifier
    );

    if (!matched) {
      res.status(401).json({ error: 'Usuário não Cadastrado' });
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
      res.status(401).json({ error: 'Usuário e Senha não coincidem' });
      return;
    }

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

  // ==========================================
  // USERS CRUD ROUTES
  // ==========================================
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

  // ==========================================
  // WORKSPACE SYNC, IMPORT, DEMO SEED & SSE
  // ==========================================
  app.get('/api/workspace', requireAuth, (_req, res) => {
    res.json({
      seeded: getMeta('seeded') === 'true',
      demoMode: IS_DEMO_MODE,
      processes: listProcesses(),
      importers: listImporters(),
      masterData: getMasterData(),
      checklistTemplates: listChecklistTemplates(),
      users: listUsers().map(toPublicUser),
    });
  });

  /**
   * Inicialização inicial de catálogos padrão (Incoterms / Checklists padrão) se o banco estiver vazio.
   * Processos de exemplo (seed) só são inseridos automaticamente quando EXPORT_FLOW_DEMO_MODE=true.
   */
  app.post('/api/workspace/seed', requireAuth, (req, res) => {
    const existingProcesses = listProcesses();
    const existingImporters = listImporters();
    const existingTemplates = listChecklistTemplates();
    const existingMasterData = getMasterData();

    runInTransaction(() => {
      if (!existingMasterData && req.body?.masterData && typeof req.body.masterData === 'object') {
        saveMasterDataRow(req.body.masterData);
      }

      if (existingTemplates.length === 0 && Array.isArray(req.body?.checklistTemplates)) {
        for (const tpl of req.body.checklistTemplates) {
          if (tpl && tpl.id) upsertTemplateRow(tpl);
        }
      }

      // Dados de exemplo (processos/importadores fictícios) restritos a ambiente de demonstração
      if (IS_DEMO_MODE && existingProcesses.length === 0) {
        if (Array.isArray(req.body?.processes)) {
          req.body.processes.forEach((p: any, idx: number) => {
            if (p && p.id) upsertProcessRow(p, idx);
          });
          syncSequenceAboveExistingIds(
            req.body.processes.map((p: any) => p?.id).filter(Boolean)
          );
        }
        if (existingImporters.length === 0 && Array.isArray(req.body?.importers)) {
          for (const imp of req.body.importers) {
            if (imp && imp.id) upsertImporterRow(imp);
          }
        }
        setMeta('seeded', 'true');
      }
    });

    const snapshot = {
      seeded: getMeta('seeded') === 'true',
      demoMode: IS_DEMO_MODE,
      processes: listProcesses(),
      importers: listImporters(),
      masterData: getMasterData(),
      checklistTemplates: listChecklistTemplates(),
    };

    broadcastSse('workspace', snapshot);
    res.json(snapshot);
  });

  /**
   * Restauração explícita dos dados de demonstração — estritamente bloqueada em produção.
   */
  app.post(
    '/api/workspace/reset-demo',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      if (!IS_DEMO_MODE) {
        res.status(403).json({
          error:
            'Restauração de dados de exemplo bloqueada neste ambiente. Para proteger processos reais, esta função só funciona com EXPORT_FLOW_DEMO_MODE=true.',
        });
        return;
      }

      if (!isComexAdmin(req.authUser)) {
        res.status(403).json({
          error: 'Somente o Administrador Comex pode restaurar a base de demonstração.',
        });
        return;
      }

      if (!Array.isArray(req.body?.processes)) {
        res.status(400).json({ error: 'Pacote de demonstração inválido.' });
        return;
      }

      runInTransaction(() => {
        db.exec('DELETE FROM processes');
        db.exec('DELETE FROM file_blobs');
        db.exec('DELETE FROM sequences');

        req.body.processes.forEach((p: any, idx: number) => {
          if (p && p.id) upsertProcessRow(p, idx);
        });
        syncSequenceAboveExistingIds(
          req.body.processes.map((p: any) => p?.id).filter(Boolean)
        );

        if (Array.isArray(req.body?.importers)) {
          db.exec('DELETE FROM importers');
          for (const imp of req.body.importers) {
            if (imp && imp.id) upsertImporterRow(imp);
          }
        }
        if (req.body?.masterData && typeof req.body.masterData === 'object') {
          saveMasterDataRow(req.body.masterData);
        }
        if (Array.isArray(req.body?.checklistTemplates)) {
          db.exec('DELETE FROM checklist_templates');
          for (const tpl of req.body.checklistTemplates) {
            if (tpl && tpl.id) upsertTemplateRow(tpl);
          }
        }
        setMeta('seeded', 'true');
      });

      const snapshot = {
        seeded: true,
        demoMode: IS_DEMO_MODE,
        processes: listProcesses(),
        importers: listImporters(),
        masterData: getMasterData(),
        checklistTemplates: listChecklistTemplates(),
      };
      broadcastSse('workspace', snapshot);
      res.json(snapshot);
    }
  );

  /**
   * Importação transacional validada de backup JSON (mesclar ou substituir após confirmação do usuário).
   */
  app.post('/api/workspace/import', requireAuth, (req, res) => {
    const mode = req.body?.mode === 'replace' ? 'replace' : 'merge';
    const processes = Array.isArray(req.body?.processes) ? req.body.processes : null;
    if (!processes || processes.length === 0) {
      res.status(400).json({ error: 'Backup sem processos válidos para importação.' });
      return;
    }

    for (const p of processes) {
      if (!p || typeof p !== 'object' || typeof p.id !== 'string' || !p.id.trim()) {
        res.status(400).json({ error: 'Processo inválido no pacote de backup (ID ausente).' });
        return;
      }
      if (typeof p.cliente !== 'string' || !p.cliente.trim()) {
        res.status(400).json({
          error: `Processo "${p.id}" inválido no backup (campo cliente ausente).`,
        });
        return;
      }
    }

    runInTransaction(() => {
      if (mode === 'replace') {
        db.exec('DELETE FROM processes');
      }

      processes.forEach((p: any, idx: number) => {
        upsertProcessRow(p, idx);
      });
      syncSequenceAboveExistingIds(processes.map((p: any) => p.id));

      if (Array.isArray(req.body?.importers)) {
        if (mode === 'replace') db.exec('DELETE FROM importers');
        for (const imp of req.body.importers) {
          if (imp && imp.id) upsertImporterRow(imp);
        }
      }
      if (req.body?.masterData && typeof req.body.masterData === 'object') {
        saveMasterDataRow(req.body.masterData);
      }
      if (Array.isArray(req.body?.checklistTemplates)) {
        if (mode === 'replace') db.exec('DELETE FROM checklist_templates');
        for (const tpl of req.body.checklistTemplates) {
          if (tpl && tpl.id) upsertTemplateRow(tpl);
        }
      }
      setMeta('seeded', 'true');
    });

    const snapshot = {
      seeded: true,
      demoMode: IS_DEMO_MODE,
      processes: listProcesses(),
      importers: listImporters(),
      masterData: getMasterData(),
      checklistTemplates: listChecklistTemplates(),
    };
    broadcastSse('workspace', snapshot);
    res.json(snapshot);
  });

  app.get('/api/events', requireAuth, (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
    sseClients.add(res);

    const keepAlive = setInterval(() => {
      try {
        res.write(': heartbeat\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 25_000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  // ==========================================
  // PROCESSES & ATOMIC SEQUENCE ROUTES
  // ==========================================
  app.post('/api/processes/next-id', requireAuth, (req, res) => {
    const requestedYear = Number(req.body?.year);
    const year =
      Number.isInteger(requestedYear) && requestedYear >= 2020 && requestedYear <= 2100
        ? requestedYear
        : getOperationalYear();

    const id = runInTransaction(() => allocateNextProcessIdInTx(year));
    res.json({ id });
  });

  app.post('/api/processes', requireAuth, (req, res) => {
    const mode = req.body?._mode === 'create' ? 'create' : 'upsert';
    const rawProc = { ...req.body };
    delete rawProc._mode;

    if (!rawProc || typeof rawProc !== 'object' || !rawProc.cliente) {
      res.status(400).json({ error: 'Dados de processo inválidos.' });
      return;
    }

    try {
      const savedProc = runInTransaction(() => {
        const proc = sanitizeProcessForStorage(rawProc);
        const rawId = typeof proc.id === 'string' ? proc.id.trim() : '';

        if (!rawId || rawId.toUpperCase() === 'AUTO') {
          proc.id = allocateNextProcessIdInTx();
          if (Array.isArray(proc.timeline) && proc.timeline.length > 0) {
            proc.timeline = proc.timeline.map((evt: any) => ({
              ...evt,
              description:
                typeof evt.description === 'string'
                  ? evt.description.replace(/\bAUTO\b/g, proc.id)
                  : evt.description,
            }));
          }
        } else if (mode === 'create') {
          const duplicate = db
            .prepare('SELECT id FROM processes WHERE id = ?')
            .get(rawId) as { id?: string } | undefined;
          if (duplicate) {
            throw Object.assign(
              new Error(`Já existe um processo cadastrado com o código "${rawId}".`),
              { statusCode: 409 }
            );
          }
          syncSequenceAboveExistingIds([rawId]);
        } else {
          syncSequenceAboveExistingIds([rawId]);
        }

        upsertProcessRow(proc);
        setMeta('seeded', 'true');
        return proc;
      });

      broadcastSse('processes', { processes: listProcesses() });
      res.json({ process: savedProc });
    } catch (err: any) {
      const status = err?.statusCode || 500;
      res.status(status).json({ error: err?.message || 'Erro ao salvar processo.' });
    }
  });

  app.put('/api/processes/:id', requireAuth, (req, res) => {
    const rawProc = req.body;
    const id = req.params.id;
    if (!rawProc || typeof rawProc !== 'object') {
      res.status(400).json({ error: 'Dados de processo inválidos.' });
      return;
    }

    const savedProc = runInTransaction(() => {
      const proc = sanitizeProcessForStorage({
        ...rawProc,
        id: rawProc.id && rawProc.id !== 'AUTO' ? rawProc.id : id,
      });

      if (id !== proc.id) {
        const existingOld = db
          .prepare('SELECT id, sort_order FROM processes WHERE id = ?')
          .get(id) as { id: string; sort_order: number } | undefined;
        if (existingOld) {
          const conflict = db
            .prepare('SELECT id FROM processes WHERE id = ?')
            .get(proc.id) as { id: string } | undefined;
          if (conflict) {
            throw Object.assign(
              new Error(`O código "${proc.id}" já está em uso por outro processo.`),
              { statusCode: 409 }
            );
          }
          db.prepare('DELETE FROM processes WHERE id = ?').run(id);
          db.prepare('UPDATE file_blobs SET process_id = ? WHERE process_id = ?').run(
            proc.id,
            id
          );
          upsertProcessRow(proc, existingOld.sort_order);
        } else {
          upsertProcessRow(proc);
        }
      } else {
        upsertProcessRow(proc);
      }

      syncSequenceAboveExistingIds([proc.id]);
      setMeta('seeded', 'true');
      return proc;
    });

    broadcastSse('processes', { processes: listProcesses() });
    res.json({ process: savedProc });
  });

  app.put('/api/processes', requireAuth, (req, res) => {
    if (!Array.isArray(req.body?.processes)) {
      res.status(400).json({ error: 'Lista de processos inválida.' });
      return;
    }

    runInTransaction(() => {
      db.exec('DELETE FROM processes');
      req.body.processes.forEach((p: any, idx: number) => {
        if (p && p.id) upsertProcessRow(p, idx);
      });
      syncSequenceAboveExistingIds(
        req.body.processes.map((p: any) => p?.id).filter(Boolean)
      );
      setMeta('seeded', 'true');
    });

    const processes = listProcesses();
    broadcastSse('processes', { processes });
    res.json({ processes });
  });

  app.delete('/api/processes/:id', requireAuth, (req, res) => {
    const id = req.params.id;
    runInTransaction(() => {
      db.prepare('DELETE FROM processes WHERE id = ? OR uuid = ?').run(id, id);
      db.prepare('DELETE FROM file_blobs WHERE process_id = ?').run(id);
    });

    broadcastSse('processes', { processes: listProcesses() });
    res.json({ ok: true });
  });

  // ==========================================
  // IMPORTERS ROUTES
  // ==========================================
  app.post('/api/importers', requireAuth, (req, res) => {
    const record = req.body;
    if (!record || !record.id) {
      res.status(400).json({ error: 'Dados do importador inválidos.' });
      return;
    }
    upsertImporterRow(record);
    broadcastSse('importers', { importers: listImporters() });
    res.json({ importer: record });
  });

  app.put('/api/importers', requireAuth, (req, res) => {
    if (!Array.isArray(req.body?.importers)) {
      res.status(400).json({ error: 'Lista de importadores inválida.' });
      return;
    }
    runInTransaction(() => {
      db.exec('DELETE FROM importers');
      for (const imp of req.body.importers) {
        if (imp && imp.id) upsertImporterRow(imp);
      }
    });
    const importers = listImporters();
    broadcastSse('importers', { importers });
    res.json({ importers });
  });

  app.delete('/api/importers/:id', requireAuth, (req, res) => {
    db.prepare('DELETE FROM importers WHERE id = ?').run(req.params.id);
    broadcastSse('importers', { importers: listImporters() });
    res.json({ ok: true });
  });

  // ==========================================
  // MASTER DATA ROUTE
  // ==========================================
  app.put('/api/master-data', requireAuth, (req, res) => {
    if (!req.body || typeof req.body !== 'object') {
      res.status(400).json({ error: 'Dados do Cadastro Único inválidos.' });
      return;
    }
    saveMasterDataRow(req.body);
    const masterData = getMasterData();
    broadcastSse('masterData', { masterData });
    res.json({ masterData });
  });

  // ==========================================
  // CHECKLIST TEMPLATES ROUTES
  // ==========================================
  app.post('/api/checklist-templates', requireAuth, (req, res) => {
    const tpl = req.body;
    if (!tpl || !tpl.id) {
      res.status(400).json({ error: 'Modelo de checklist inválido.' });
      return;
    }
    upsertTemplateRow(tpl);
    broadcastSse('checklistTemplates', { templates: listChecklistTemplates() });
    res.json({ template: tpl });
  });

  app.put('/api/checklist-templates/:id', requireAuth, (req, res) => {
    const tpl = req.body;
    const id = req.params.id;
    if (!tpl) {
      res.status(400).json({ error: 'Modelo de checklist inválido.' });
      return;
    }
    const merged = { ...tpl, id: tpl.id || id };
    upsertTemplateRow(merged);
    broadcastSse('checklistTemplates', { templates: listChecklistTemplates() });
    res.json({ template: merged });
  });

  app.put('/api/checklist-templates', requireAuth, (req, res) => {
    if (!Array.isArray(req.body?.templates)) {
      res.status(400).json({ error: 'Lista de modelos inválida.' });
      return;
    }
    runInTransaction(() => {
      db.exec('DELETE FROM checklist_templates');
      for (const tpl of req.body.templates) {
        if (tpl && tpl.id) upsertTemplateRow(tpl);
      }
    });
    const templates = listChecklistTemplates();
    broadcastSse('checklistTemplates', { templates });
    res.json({ templates });
  });

  app.delete('/api/checklist-templates/:id', requireAuth, (req, res) => {
    db.prepare('DELETE FROM checklist_templates WHERE id = ?').run(req.params.id);
    broadcastSse('checklistTemplates', { templates: listChecklistTemplates() });
    res.json({ ok: true });
  });

  // ==========================================
  // PROCESS FILES STORAGE ROUTES (SQLITE BLOBS)
  // ==========================================
  app.post('/api/files/:processId/:blobId', requireAuth, (req, res) => {
    const safeProcess = sanitizeSafeId(req.params.processId);
    const safeBlob = sanitizeSafeId(req.params.blobId);
    if (!safeProcess || !safeBlob) {
      res.status(400).json({ error: 'Identificador de arquivo inválido.' });
      return;
    }
    const dataUrl = req.body?.dataUrl;
    if (typeof dataUrl !== 'string' || !dataUrl) {
      res.status(400).json({ error: 'Conteúdo do arquivo ausente.' });
      return;
    }
    if (dataUrl.length > 20 * 1024 * 1024) {
      res.status(413).json({
        error: 'Arquivo excede o limite máximo suportado pelo servidor (15 MB).',
      });
      return;
    }

    const now = new Date().toISOString();
    const sizeBytes = Buffer.byteLength(dataUrl, 'utf-8');
    db.prepare(
      `INSERT INTO file_blobs (process_id, blob_id, data_url, size_bytes, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(process_id, blob_id) DO UPDATE SET
         data_url = excluded.data_url,
         size_bytes = excluded.size_bytes,
         updated_at = excluded.updated_at`
    ).run(safeProcess, safeBlob, dataUrl, sizeBytes, now);

    res.json({ ok: true });
  });

  app.get('/api/files/:processId/:blobId', requireAuth, (req, res) => {
    const safeProcess = sanitizeSafeId(req.params.processId);
    const safeBlob = sanitizeSafeId(req.params.blobId);
    if (!safeProcess || !safeBlob) {
      res.status(400).json({ error: 'Identificador de arquivo inválido.' });
      return;
    }

    const row = db
      .prepare(
        'SELECT data_url FROM file_blobs WHERE process_id = ? AND blob_id = ?'
      )
      .get(safeProcess, safeBlob) as { data_url?: string } | undefined;

    if (!row?.data_url) {
      res.status(404).json({ error: 'Arquivo não encontrado no servidor.' });
      return;
    }
    res.json({ dataUrl: row.data_url });
  });

  app.delete('/api/files/:processId/:blobId', requireAuth, (req, res) => {
    const safeProcess = sanitizeSafeId(req.params.processId);
    const safeBlob = sanitizeSafeId(req.params.blobId);
    if (!safeProcess || !safeBlob) {
      res.status(400).json({ error: 'Identificador de arquivo inválido.' });
      return;
    }
    db.prepare(
      'DELETE FROM file_blobs WHERE process_id = ? AND blob_id = ?'
    ).run(safeProcess, safeBlob);
    res.json({ ok: true });
  });

  // ==========================================
  // FRONTEND DEV / PROD SERVING
  // ==========================================
  const isProd =
    process.env.NODE_ENV === 'production' &&
    fs.existsSync(path.resolve(__dirname, 'dist', 'index.html'));

  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(`${path.sep}sw.js`) || filePath.endsWith(`${path.sep}registerSW.js`)) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          }
        },
      })
    );
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Rota de API não encontrada.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      `EXPORT_FLOW Server (SQLite) ativo em http://0.0.0.0:${PORT} (${isProd ? 'production' : 'development'}${IS_DEMO_MODE ? ', DEMO_MODE' : ''})`
    );
  });
}

void createServer();
