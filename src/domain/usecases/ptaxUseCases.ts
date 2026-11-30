import type { Currency, FxRatesSnapshot } from '../../types/exportProcess';
import { OPERATIONAL_TIMEZONE } from '../../utils/dateUtils';

export interface BcbSgsRateEntry {
  data: string;
  valor: string | number;
}

export interface PtaxQuoteResult {
  rate: number;
  date: string;
}

export function parseBrDateToIso(brDate: string): string {
  const parts = String(brDate || '').trim().split('/');
  if (parts.length !== 3) return '';
  const [day, month, year] = parts;
  if (!day || !month || !year) return '';
  return `${year.padStart(4, '0')}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
}

export function getOperationalTodayBr(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: OPERATIONAL_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(now);
}

/**
 * Seleciona a última cotação PTAX publicada antes da data operacional atual (dia útil anterior),
 * recorrendo à entrada mais recente disponível caso todas sejam do mesmo dia.
 */
export function selectPreviousBusinessDayPtax(
  entries: BcbSgsRateEntry[],
  todayBr: string = getOperationalTodayBr()
): PtaxQuoteResult | null {
  if (!Array.isArray(entries) || entries.length === 0) return null;

  const valid = entries.filter(
    (item) => item && typeof item.data === 'string' && parseBrDateToIso(item.data) !== ''
  );
  if (valid.length === 0) return null;

  const sorted = [...valid].sort((a, b) =>
    parseBrDateToIso(a.data).localeCompare(parseBrDateToIso(b.data))
  );
  const beforeToday = sorted.filter((item) => item.data !== todayBr);
  const target =
    beforeToday.length > 0 ? beforeToday[beforeToday.length - 1] : sorted[sorted.length - 1];

  const parsedRate = parseFloat(String(target.valor).replace(',', '.'));
  if (!Number.isFinite(parsedRate) || parsedRate <= 0) return null;

  return {
    rate: parsedRate,
    date: target.data,
  };
}

import type { Currency, FxRatesSnapshot } from '../../types/exportProcess';

export function convertUsdToBrl(amountUsd: number, ptaxRate: number): number {
  const safeUsd = Math.max(0, Number(amountUsd) || 0);
  const safeRate = Math.max(0, Number(ptaxRate) || 0);
  return Math.round(safeUsd * safeRate * 100) / 100;
}

export function convertBrlToUsd(amountBrl: number, ptaxRate: number): number {
  const safeBrl = Math.max(0, Number(amountBrl) || 0);
  const safeRate = Number(ptaxRate);
  if (!Number.isFinite(safeRate) || safeRate <= 0) return 0;
  return Math.round((safeBrl / safeRate) * 100) / 100;
}

export const DEFAULT_FX_RATES: FxRatesSnapshot = {
  usdBrl: 5.5,
  eurBrl: 6.0,
  source: 'Referência Offline',
};

export function getBrlPerCurrencyRate(
  currency: Currency | undefined,
  rates: FxRatesSnapshot = DEFAULT_FX_RATES
): number {
  if (currency === 'BRL') return 1;
  if (currency === 'EUR') {
    return rates.eurBrl > 0 ? rates.eurBrl : DEFAULT_FX_RATES.eurBrl;
  }
  return rates.usdBrl > 0 ? rates.usdBrl : DEFAULT_FX_RATES.usdBrl;
}

export function convertCurrency(
  amount: number,
  fromCurrency: Currency | undefined,
  toCurrency: Currency | undefined,
  rates: FxRatesSnapshot = DEFAULT_FX_RATES
): number {
  const safeAmount = Number(amount) || 0;
  const from: Currency = fromCurrency || 'USD';
  const to: Currency = toCurrency || 'USD';
  if (from === to || safeAmount === 0) return safeAmount;

  const fromRateBrl = getBrlPerCurrencyRate(from, rates);
  const toRateBrl = getBrlPerCurrencyRate(to, rates);
  if (toRateBrl <= 0) return safeAmount;

  const inBrl = safeAmount * fromRateBrl;
  return Math.round((inBrl / toRateBrl) * 100) / 100;
}

export function formatConvertedCurrency(
  amount: number,
  currency: Currency = 'USD',
  maximumFractionDigits: number = 0
): string {
  try {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency,
      minimumFractionDigits: maximumFractionDigits === 0 ? 0 : 2,
      maximumFractionDigits,
    }).format(Number(amount) || 0);
  } catch {
    return `${currency} ${(Number(amount) || 0).toLocaleString('pt-BR')}`;
  }
}

