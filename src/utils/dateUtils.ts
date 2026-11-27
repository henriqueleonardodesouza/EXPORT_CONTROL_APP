export const OPERATIONAL_TIMEZONE = 'America/Sao_Paulo';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function getDatePartsInOperationalTz(date: Date = new Date()): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: OPERATIONAL_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes): number => {
    const val = parts.find((p) => p.type === type)?.value;
    return val ? parseInt(val, 10) : 0;
  };
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour') % 24,
    minute: get('minute'),
    second: get('second'),
  };
}

/**
 * Retorna a data operacional atual (YYYY-MM-DD) sempre no fuso America/Sao_Paulo,
 * evitando viradas precoces de dia causadas por toISOString() em UTC.
 */
export function getOperationalTodayIso(now: Date = new Date()): string {
  const p = getDatePartsInOperationalTz(now);
  return `${String(p.year).padStart(4, '0')}-${String(p.month).padStart(2, '0')}-${String(
    p.day
  ).padStart(2, '0')}`;
}

export function getOperationalYear(now: Date = new Date()): number {
  return getDatePartsInOperationalTz(now).year;
}

export function getOperationalTimeHM(now: Date = new Date()): string {
  const p = getDatePartsInOperationalTz(now);
  return `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
}

/**
 * Soma/subtrai dias de uma data operacional YYYY-MM-DD usando aritmética de calendário UTC pura,
 * imune a horário de verão ou deslocamento local do navegador.
 */
export function addDaysToOperationalIso(baseIso: string, deltaDays: number): string {
  const match = baseIso.match(ISO_DATE_RE);
  if (!match) return baseIso;
  const y = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  const d = parseInt(match[3], 10);
  const utc = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${utc.getUTCFullYear()}-${String(utc.getUTCMonth() + 1).padStart(2, '0')}-${String(
    utc.getUTCDate()
  ).padStart(2, '0')}`;
}

/**
 * Converte uma data operacional YYYY-MM-DD em timestamp UTC 00:00:00 (representação de dia civil)
 * para ordenações e diferenças exatas em dias entre datas YYYY-MM-DD.
 */
export function parseOperationalIsoDayMs(isoDate?: string): number {
  if (!isoDate) return Number.NaN;
  const match = isoDate.trim().match(ISO_DATE_RE);
  if (!match) {
    const parsed = new Date(isoDate).getTime();
    return Number.isNaN(parsed) ? Number.NaN : parsed;
  }
  const y = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  const d = parseInt(match[3], 10);
  return Date.UTC(y, m - 1, d);
}

/**
 * Retorna a diferença inteira em dias de calendário (toIso - fromIso).
 */
export function diffOperationalCalendarDays(fromIso?: string, toIso?: string): number {
  const fromMs = parseOperationalIsoDayMs(fromIso);
  const toMs = parseOperationalIsoDayMs(toIso);
  if (Number.isNaN(fromMs) || Number.isNaN(toMs)) return 0;
  return Math.round((toMs - fromMs) / 86400000);
}

/**
 * Timestamp de deadline operacional no fuso de Brasília (-03:00).
 */
export function getOperationalDateTimeMs(dateStr?: string, timeStr?: string): number {
  if (!dateStr || !ISO_DATE_RE.test(dateStr)) return Number.POSITIVE_INFINITY;
  const normalizedTime = timeStr && /^\d{2}:\d{2}$/.test(timeStr) ? timeStr : '23:59';
  const ts = new Date(`${dateStr}T${normalizedTime}:00-03:00`).getTime();
  return Number.isNaN(ts) ? Number.POSITIVE_INFINITY : ts;
}

/**
 * Formata uma data YYYY-MM-DD ou ISO timestamp para DD/MM/AAAA no fuso operacional.
 */
export function formatOperationalDateBR(value?: string | Date | number): string {
  if (value === undefined || value === null || value === '') return '—';
  if (typeof value === 'string') {
    const isoMatch = value.trim().match(ISO_DATE_RE);
    if (isoMatch) {
      return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
    }
  }
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return typeof value === 'string' ? value : '—';
  return d.toLocaleDateString('pt-BR', { timeZone: OPERATIONAL_TIMEZONE });
}

/**
 * Formata data e hora no padrão pt-BR fixado no fuso operacional America/Sao_Paulo.
 */
export function formatOperationalDateTimeBR(value: string | Date | number = new Date()): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return '—';
    // Se já vier formatado em pt-BR (ex: DD/MM/AAAA, HH:mm:ss), preserva
    if (/^\d{2}\/\d{2}\/\d{4}/.test(trimmed)) return trimmed;
  }
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return typeof value === 'string' ? value : '—';
  return d.toLocaleString('pt-BR', { timeZone: OPERATIONAL_TIMEZONE });
}

/**
 * Formata data curta + hora (DD/MM HH:mm) no fuso operacional America/Sao_Paulo.
 */
export function formatOperationalShortDateTime(value: string | Date | number): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return 'Sem registro';
  const p = getDatePartsInOperationalTz(d);
  return `${String(p.day).padStart(2, '0')}/${String(p.month).padStart(2, '0')} ${String(
    p.hour
  ).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
}

/**
 * Extrai ano-mês (YYYY-MM) de uma data YYYY-MM-DD ou timestamp no fuso operacional.
 */
export function getOperationalMonthKey(value?: string): string | null {
  if (!value) return null;
  const isoMatch = value.trim().match(/^(\d{4})-(\d{2})-\d{2}$/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}`;
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  const p = getDatePartsInOperationalTz(d);
  return `${String(p.year).padStart(4, '0')}-${String(p.month).padStart(2, '0')}`;
}

/**
 * Extrai ano, mês (0-11) e dia atuais no fuso operacional.
 */
export function getOperationalCalendarParts(now: Date = new Date()): {
  year: number;
  monthIndex: number;
  day: number;
} {
  const p = getDatePartsInOperationalTz(now);
  return {
    year: p.year,
    monthIndex: p.month - 1,
    day: p.day,
  };
}
