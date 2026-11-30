import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  BACKUPS_DIR,
  BACKUP_FILE_RE,
  BACKUP_RETENTION_DAYS,
  LEGACY_JSON_DB_FILE,
  LEGACY_UPLOADS_DIR,
  SQLITE_DB_FILE,
  buildDefaultRoster,
  clampString,
  ensureStorageDirs,
  getOperationalTimeSuffix,
  getOperationalTodayIso,
  getOperationalYear,
} from './config.ts';
import type {
  AuditChangeEntry,
  AuditLogEntry,
  BackupFileEntry,
  ServerChecklistTemplateRecord,
  ServerImporterRecord,
  ServerMasterData,
  ServerProcessFileRecord,
  ServerProcessRecord,
  StoredUser,
  UserDbRow,
} from './types.ts';

ensureStorageDirs();
export const db = new DatabaseSync(SQLITE_DB_FILE);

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
    deleted_at TEXT,
    deleted_by TEXT,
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

  CREATE TABLE IF NOT EXISTS login_attempts (
    attempt_key TEXT PRIMARY KEY,
    failures INTEGER NOT NULL DEFAULT 0,
    locked_until TEXT,
    last_attempt_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp TEXT NOT NULL,
    actor_id TEXT,
    actor_name TEXT NOT NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    summary TEXT NOT NULL,
    details_json TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_audit_logs_ts ON audit_logs(id DESC);
`);

// Safe additive migration for existing SQLite databases created before soft-delete columns
{
  const processColumns = db.prepare('PRAGMA table_info(processes)').all() as Array<{
    name: string;
  }>;
  const colNames = new Set(processColumns.map((c) => c.name));
  if (!colNames.has('deleted_at')) {
    db.exec('ALTER TABLE processes ADD COLUMN deleted_at TEXT');
  }
  if (!colNames.has('deleted_by')) {
    db.exec('ALTER TABLE processes ADD COLUMN deleted_by TEXT');
  }
  if (!colNames.has('portal_token')) {
    db.exec('ALTER TABLE processes ADD COLUMN portal_token TEXT');
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_processes_deleted_at ON processes(deleted_at)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_processes_portal_token ON processes(portal_token)');
}

export function getMeta(key: string): string | null {
  const row = db
    .prepare('SELECT value FROM app_meta WHERE key = ?')
    .get(key) as { value?: string } | undefined;
  return row?.value ?? null;
}

export function setMeta(key: string, value: string): void {
  db.prepare(
    `INSERT INTO app_meta (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(key, value);
}

export function runInTransaction<T>(fn: () => T): T {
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

export function normalizeProcessFinancialsServer(
  proc: ServerProcessRecord
): ServerProcessRecord {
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

export function sanitizeProcessForStorage(
  proc: ServerProcessRecord
): ServerProcessRecord {
  const copy = normalizeProcessFinancialsServer({ ...proc });
  if (Array.isArray(copy.arquivos)) {
    copy.arquivos = copy.arquivos
      .slice(0, 200)
      .map((f: ServerProcessFileRecord) => {
        if (!f || typeof f !== 'object') return f;
        const cleanFile: ServerProcessFileRecord = { ...f };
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

export function syncSequenceAboveExistingIds(ids: string[]): void {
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

export function allocateNextProcessIdInTx(
  year: number = getOperationalYear()
): string {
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

export function upsertUserRow(u: StoredUser): void {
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

export function upsertProcessRow(
  proc: ServerProcessRecord,
  sortOrder?: number
): void {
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

  const portalToken =
    typeof clean.portalToken === 'string' && clean.portalToken.trim()
      ? clean.portalToken.trim()
      : null;

  db.prepare(
    `INSERT INTO processes (id, uuid, status, cliente, responsavel, abertura, updated_at, sort_order, deleted_at, deleted_by, portal_token, payload_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       uuid = excluded.uuid,
       status = excluded.status,
       cliente = excluded.cliente,
       responsavel = excluded.responsavel,
       abertura = excluded.abertura,
       updated_at = excluded.updated_at,
       deleted_at = NULL,
       deleted_by = NULL,
       portal_token = excluded.portal_token,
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
    portalToken,
    JSON.stringify(clean)
  );
}

export function upsertImporterRow(imp: ServerImporterRecord): void {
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

export function upsertTemplateRow(tpl: ServerChecklistTemplateRecord): void {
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

export function saveMasterDataRow(store: ServerMasterData): void {
  db.prepare(
    `INSERT INTO master_data (id, payload_json, updated_at)
     VALUES ('singleton', ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       payload_json = excluded.payload_json,
       updated_at = excluded.updated_at`
  ).run(JSON.stringify(store), new Date().toISOString());
}

export function bootstrapAndMigrateDatabase(): void {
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
        processes?: ServerProcessRecord[];
        importers?: ServerImporterRecord[];
        masterData?: ServerMasterData;
        checklistTemplates?: ServerChecklistTemplateRecord[];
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
        syncSequenceAboveExistingIds(
          procs.map((p) => p?.id).filter((id): id is string => Boolean(id))
        );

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

function rowToStoredUser(row: UserDbRow): StoredUser {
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

export function listUsers(): StoredUser[] {
  const rows = db
    .prepare('SELECT * FROM users ORDER BY created_at ASC, id ASC')
    .all() as unknown as UserDbRow[];
  return rows.map(rowToStoredUser);
}

export function findUserById(id: string): StoredUser | null {
  const row = db
    .prepare('SELECT * FROM users WHERE id = ?')
    .get(id) as unknown as UserDbRow | undefined;
  return row ? rowToStoredUser(row) : null;
}

export function listProcesses(): ServerProcessRecord[] {
  const rows = db
    .prepare(
      'SELECT payload_json FROM processes WHERE deleted_at IS NULL ORDER BY sort_order ASC, updated_at DESC'
    )
    .all() as Array<{ payload_json: string }>;
  const results: ServerProcessRecord[] = [];
  for (const r of rows) {
    try {
      const parsed = JSON.parse(r.payload_json) as ServerProcessRecord | null;
      if (parsed && typeof parsed === 'object') results.push(parsed);
    } catch {
      // skip malformed JSON
    }
  }
  return results;
}

export function listArchivedProcesses(): ServerProcessRecord[] {
  const rows = db
    .prepare(
      'SELECT deleted_at, deleted_by, payload_json FROM processes WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC'
    )
    .all() as Array<{
    deleted_at: string;
    deleted_by: string | null;
    payload_json: string;
  }>;
  const results: ServerProcessRecord[] = [];
  for (const r of rows) {
    try {
      const parsed = JSON.parse(r.payload_json) as ServerProcessRecord;
      results.push({
        ...parsed,
        deletedAt: r.deleted_at,
        deletedBy: r.deleted_by || undefined,
      });
    } catch {
      // skip malformed JSON
    }
  }
  return results;
}

export function getProcessPayloadById(
  id: string
): { payload: ServerProcessRecord; deletedAt: string | null } | null {
  const row = db
    .prepare('SELECT payload_json, deleted_at FROM processes WHERE id = ? OR uuid = ?')
    .get(id, id) as
    | { payload_json?: string; deleted_at?: string | null }
    | undefined;
  if (!row?.payload_json) return null;
  try {
    return {
      payload: JSON.parse(row.payload_json) as ServerProcessRecord,
      deletedAt: row.deleted_at ?? null,
    };
  } catch {
    return null;
  }
}

export function findProcessByPortalToken(token: string): ServerProcessRecord | null {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) return null;
  const row = db
    .prepare(
      'SELECT payload_json FROM processes WHERE portal_token = ? AND deleted_at IS NULL LIMIT 1'
    )
    .get(cleanToken) as { payload_json?: string } | undefined;
  if (row?.payload_json) {
    try {
      return JSON.parse(row.payload_json) as ServerProcessRecord;
    } catch {
      return null;
    }
  }
  // Fallback for rows stored before portal_token column sync
  const all = listProcesses();
  return all.find((p) => p.portalToken === cleanToken) || null;
}

export function getFileBlobDataUrl(processId: string, blobId: string): string | null {
  const row = db
    .prepare('SELECT data_url FROM file_blobs WHERE process_id = ? AND blob_id = ?')
    .get(processId, blobId) as { data_url?: string } | undefined;
  return row?.data_url ?? null;
}

function formatAuditValue(val: unknown): string {
  if (val === undefined || val === null || val === '') return '—';
  if (typeof val === 'number') return String(val);
  return String(val);
}

export function diffProcessFieldsServer(
  prev: ServerProcessRecord | null | undefined,
  next: ServerProcessRecord | null | undefined
): AuditChangeEntry[] {
  if (!prev || !next) return [];
  const fields: Array<{ key: keyof ServerProcessRecord; label: string }> = [
    { key: 'status', label: 'Status' },
    { key: 'cliente', label: 'Cliente' },
    { key: 'responsavel', label: 'Responsável' },
    { key: 'modal', label: 'Modal' },
    { key: 'incoterm', label: 'Incoterm' },
    { key: 'pais', label: 'País' },
    { key: 'produto', label: 'Produto' },
    { key: 'moeda', label: 'Moeda' },
    { key: 'valorFOB', label: 'Valor FOB' },
    { key: 'freteEstimado', label: 'Frete Estimado' },
    { key: 'seguroEstimado', label: 'Seguro Estimado' },
    { key: 'freteRealizado', label: 'Frete Realizado' },
    { key: 'seguroRealizado', label: 'Seguro Realizado' },
    { key: 'abertura', label: 'Abertura' },
    { key: 'previsaoEmbarque', label: 'Previsão de Embarque' },
    { key: 'dataEmbarqueEfetiva', label: 'Embarque Efetivo' },
    { key: 'dataProducao', label: 'Produção' },
    { key: 'deadlineDraft', label: 'Deadline Draft' },
    { key: 'deadlineCarga', label: 'Deadline Carga' },
    { key: 'dataAprovacao', label: 'Aprovação' },
    { key: 'dataInstrucao', label: 'Instrução' },
    { key: 'dueNumero', label: 'DU-E' },
    { key: 'dueCanal', label: 'Canal DU-E' },
    { key: 'nfeNumero', label: 'NF-e' },
    { key: 'dataNf', label: 'Data NF' },
    { key: 'blNumero', label: 'BL / AWB' },
    { key: 'navioViagemVoo', label: 'Navio / Viagem / Voo' },
    { key: 'etd', label: 'ETD' },
    { key: 'eta', label: 'ETA' },
  ];
  const changes: AuditChangeEntry[] = [];
  for (const { key, label } of fields) {
    const before = formatAuditValue(prev[key]);
    const after = formatAuditValue(next[key]);
    if (before !== after) {
      changes.push({ field: String(key), label, before, after });
    }
  }
  return changes;
}

export function recordAuditLog(params: {
  actor?: StoredUser | null;
  actorName?: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  details?: unknown;
}): void {
  try {
    const now = new Date().toISOString();
    const actorName = params.actor?.name || params.actorName || 'Sistema';
    db.prepare(
      `INSERT INTO audit_logs (timestamp, actor_id, actor_name, action, entity_type, entity_id, summary, details_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      now,
      params.actor?.id || null,
      clampString(actorName, 120),
      clampString(params.action, 60),
      clampString(params.entityType, 60),
      params.entityId ? clampString(params.entityId, 120) : null,
      clampString(params.summary, 500),
      params.details !== undefined ? JSON.stringify(params.details) : null
    );
  } catch (err) {
    console.error('EXPORT_FLOW audit_log write error:', err);
  }
}

export function listAuditLogs(limit = 200): AuditLogEntry[] {
  const safeLimit = Math.min(Math.max(1, limit), 500);
  const rows = db
    .prepare(
      `SELECT id, timestamp, actor_id, actor_name, action, entity_type, entity_id, summary, details_json
       FROM audit_logs ORDER BY id DESC LIMIT ?`
    )
    .all(safeLimit) as Array<{
    id: number;
    timestamp: string;
    actor_id: string | null;
    actor_name: string;
    action: string;
    entity_type: string;
    entity_id: string | null;
    summary: string;
    details_json: string | null;
  }>;
  return rows.map((r) => {
    let details: unknown = undefined;
    if (r.details_json) {
      try {
        details = JSON.parse(r.details_json);
      } catch {
        details = undefined;
      }
    }
    return {
      id: r.id,
      timestamp: r.timestamp,
      actorId: r.actor_id || undefined,
      actorName: r.actor_name,
      action: r.action,
      entityType: r.entity_type,
      entityId: r.entity_id || undefined,
      summary: r.summary,
      details,
    };
  });
}

export function listBackupFiles(): BackupFileEntry[] {
  ensureStorageDirs();
  const entries = fs.readdirSync(BACKUPS_DIR);
  const files: BackupFileEntry[] = [];
  for (const name of entries) {
    if (!BACKUP_FILE_RE.test(name)) continue;
    const full = path.resolve(BACKUPS_DIR, name);
    if (!full.startsWith(BACKUPS_DIR + path.sep)) continue;
    try {
      const stat = fs.statSync(full);
      if (!stat.isFile()) continue;
      files.push({
        name,
        sizeBytes: stat.size,
        createdAt: stat.mtime.toISOString(),
        kind: name.length > 'exportflow-YYYY-MM-DD.db'.length ? 'manual' : 'diario',
      });
    } catch {
      // skip unreadable entry
    }
  }
  return files.sort((a, b) => b.name.localeCompare(a.name));
}

function pruneOldBackups(): void {
  const files = listBackupFiles();
  if (files.length <= BACKUP_RETENTION_DAYS) return;
  for (const old of files.slice(BACKUP_RETENTION_DAYS)) {
    const target = path.resolve(BACKUPS_DIR, old.name);
    if (target.startsWith(BACKUPS_DIR + path.sep)) {
      try {
        fs.unlinkSync(target);
      } catch {
        // ignore prune failure
      }
    }
  }
}

export function createDatabaseBackup(
  mode: 'auto' | 'manual'
): { created: boolean; file: BackupFileEntry } {
  ensureStorageDirs();
  const today = getOperationalTodayIso();
  const filename =
    mode === 'auto'
      ? `exportflow-${today}.db`
      : `exportflow-${today}-${getOperationalTimeSuffix()}.db`;

  if (!BACKUP_FILE_RE.test(filename)) {
    throw new Error('Nome de backup inválido.');
  }

  const targetPath = path.resolve(BACKUPS_DIR, filename);
  if (!targetPath.startsWith(BACKUPS_DIR + path.sep)) {
    throw new Error('Caminho de backup inválido.');
  }

  if (mode === 'auto' && fs.existsSync(targetPath)) {
    const stat = fs.statSync(targetPath);
    return {
      created: false,
      file: {
        name: filename,
        sizeBytes: stat.size,
        createdAt: stat.mtime.toISOString(),
        kind: 'diario',
      },
    };
  }

  const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  try {
    db.prepare('VACUUM INTO ?').run(tmpPath);
    fs.renameSync(tmpPath, targetPath);
  } catch (err) {
    if (fs.existsSync(tmpPath)) {
      try {
        fs.unlinkSync(tmpPath);
      } catch {
        // ignore cleanup
      }
    }
    throw err;
  }

  pruneOldBackups();
  const stat = fs.statSync(targetPath);
  return {
    created: true,
    file: {
      name: filename,
      sizeBytes: stat.size,
      createdAt: stat.mtime.toISOString(),
      kind: mode === 'auto' ? 'diario' : 'manual',
    },
  };
}

export function ensureDailyBackupSafe(): void {
  try {
    const res = createDatabaseBackup('auto');
    if (res.created) {
      setMeta('last_auto_backup_at', new Date().toISOString());
      recordAuditLog({
        actorName: 'Sistema (Backup Automático)',
        action: 'BACKUP_AUTO',
        entityType: 'backup',
        entityId: res.file.name,
        summary: `Cópia diária automática gerada (${res.file.name}).`,
      });
    }
  } catch (err) {
    console.error('EXPORT_FLOW auto backup error:', err);
  }
}

export function listImporters(): ServerImporterRecord[] {
  const rows = db
    .prepare('SELECT payload_json FROM importers ORDER BY cliente COLLATE NOCASE ASC')
    .all() as Array<{ payload_json: string }>;
  const results: ServerImporterRecord[] = [];
  for (const r of rows) {
    try {
      const parsed = JSON.parse(r.payload_json) as ServerImporterRecord | null;
      if (parsed && typeof parsed === 'object') results.push(parsed);
    } catch {
      // skip
    }
  }
  return results;
}

export function getMasterData(): ServerMasterData | null {
  const row = db
    .prepare("SELECT payload_json FROM master_data WHERE id = 'singleton'")
    .get() as { payload_json?: string } | undefined;
  if (!row?.payload_json) return null;
  try {
    return JSON.parse(row.payload_json) as ServerMasterData;
  } catch {
    return null;
  }
}

export function listChecklistTemplates(): ServerChecklistTemplateRecord[] {
  const rows = db
    .prepare('SELECT payload_json FROM checklist_templates ORDER BY is_module ASC, name ASC')
    .all() as Array<{ payload_json: string }>;
  const results: ServerChecklistTemplateRecord[] = [];
  for (const r of rows) {
    try {
      const parsed = JSON.parse(r.payload_json) as ServerChecklistTemplateRecord | null;
      if (parsed && typeof parsed === 'object') results.push(parsed);
    } catch {
      // skip
    }
  }
  return results;
}
