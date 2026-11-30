import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { StoredUser } from './types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ROOT_DIR = path.resolve(__dirname, '..');
export const PORT = Number(process.env.PORT) || 3000;
export const DATA_DIR = path.resolve(ROOT_DIR, 'data');
export const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
export const SQLITE_DB_FILE = path.join(DATA_DIR, 'exportflow.db');
export const LEGACY_JSON_DB_FILE = path.join(DATA_DIR, 'exportflow-db.json');
export const LEGACY_UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

export const ADMIN_ROLE = 'Administrador Comex';
export const SESSION_COOKIE_NAME = 'ef_session';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
export const OPERATIONAL_TIMEZONE = 'America/Sao_Paulo';
export const IS_DEMO_MODE =
  String(process.env.EXPORT_FLOW_DEMO_MODE || '').toLowerCase() === 'true';

export const LOGIN_MAX_ATTEMPTS = 5;
export const LOGIN_IP_BURST_MAX = 15;
export const LOGIN_LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes
export const BACKUP_RETENTION_DAYS = 30;
export const BACKUP_FILE_RE = /^exportflow-\d{4}-\d{2}-\d{2}(?:-\d{6})?\.db$/;
export const SAFE_ID_RE = /^[a-zA-Z0-9_.-]{1,128}$/;

export function ensureStorageDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(BACKUPS_DIR)) {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  }
}

export function getOperationalYear(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: OPERATIONAL_TIMEZONE,
    year: 'numeric',
  }).formatToParts(now);
  const yearVal = parts.find((p) => p.type === 'year')?.value;
  return yearVal ? parseInt(yearVal, 10) : now.getUTCFullYear();
}

export function getOperationalTodayIso(now: Date = new Date()): string {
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

export function getOperationalTimeSuffix(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: OPERATIONAL_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const get = (t: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === t)?.value || '00';
  return `${get('hour')}${get('minute')}${get('second')}`;
}

export function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.length > maxLen ? val.slice(0, maxLen) : val;
}

export function sanitizeSafeId(raw: string): string | null {
  const cleaned = String(raw || '').trim();
  if (!SAFE_ID_RE.test(cleaned)) return null;
  return cleaned;
}

export function buildDefaultRoster(): StoredUser[] {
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
