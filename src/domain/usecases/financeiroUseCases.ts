import {
  Currency,
  ExportProcess,
  FinancialInstallment,
  FinancialOrderType,
  FxRatesSnapshot,
} from '../../types/exportProcess';
import { addDaysToOperationalIso, getOperationalTodayIso } from '../../utils/dateUtils';
import { convertCurrency, DEFAULT_FX_RATES } from './ptaxUseCases';

export interface InstallmentGenerationInput {
  valorTotalMoedaOriginal: number;
  moeda: Currency;
  dataBaseIso: string; // Ex: Data NF ou Data Embarque
  numeroParcelas: number;
  intervaloDias?: number;
  padraoDias?: string; // Ex: "30/60/90"
  taxaCotacaoUSD?: number;
  totalDanfesBRL?: number;
  totalInvoiceBRL?: number;
  paymentTermsLabel?: string;
}

export function parseCustomDayOffsets(
  padraoDias: string | undefined,
  numeroParcelas: number,
  intervaloDias: number
): number[] {
  const safeCount = Math.max(1, Math.min(36, Math.floor(numeroParcelas || 1)));
  if (padraoDias && padraoDias.trim()) {
    const parsed = padraoDias
      .split(/[\s/,;+-]+/)
      .map((token) => parseInt(token.trim(), 10))
      .filter((n) => Number.isFinite(n) && n >= 0);
    if (parsed.length > 0) {
      if (parsed.length >= safeCount) {
        return parsed.slice(0, safeCount);
      }
      const lastStep = parsed.length >= 2 ? parsed[parsed.length - 1] - parsed[parsed.length - 2] : parsed[0] || intervaloDias;
      const result = [...parsed];
      while (result.length < safeCount) {
        result.push((result[result.length - 1] || 0) + Math.max(1, lastStep || 30));
      }
      return result;
    }
  }
  const safeInterval = Math.max(0, Math.floor(intervaloDias ?? 30));
  return Array.from({ length: safeCount }, (_, idx) => (idx + 1) * safeInterval);
}

export function generateInstallmentsSchedule(
  input: InstallmentGenerationInput
): FinancialInstallment[] {
  const safeTotal = Math.max(0, Number(input.valorTotalMoedaOriginal) || 0);
  const safeCount = Math.max(1, Math.min(36, Math.floor(input.numeroParcelas || 1)));
  const baseDate = input.dataBaseIso || getOperationalTodayIso();
  const offsets = parseCustomDayOffsets(
    input.padraoDias,
    safeCount,
    input.intervaloDias ?? 30
  );
  const usdRate = Number(input.taxaCotacaoUSD) > 0 ? Number(input.taxaCotacaoUSD) : DEFAULT_FX_RATES.usdBrl;

  const baseInstallmentCents = Math.floor((safeTotal * 100) / safeCount);
  const remainderCents = Math.round(safeTotal * 100) - baseInstallmentCents * safeCount;
  const ts = Date.now();

  return offsets.map((daysOffset, index) => {
    const cents = baseInstallmentCents + (index === safeCount - 1 ? remainderCents : 0);
    const valorMoedaOriginal = Math.round(cents) / 100;

    let valorBRLTitle: number;
    let valorUSDTitle: number;
    if (input.moeda === 'USD') {
      valorUSDTitle = valorMoedaOriginal;
      valorBRLTitle = Math.round(valorMoedaOriginal * usdRate * 100) / 100;
    } else if (input.moeda === 'BRL') {
      valorBRLTitle = valorMoedaOriginal;
      valorUSDTitle = usdRate > 0 ? Math.round((valorMoedaOriginal / usdRate) * 100) / 100 : 0;
    } else {
      // EUR
      valorBRLTitle = convertCurrency(valorMoedaOriginal, 'EUR', 'BRL', {
        ...DEFAULT_FX_RATES,
        usdBrl: usdRate,
      });
      valorUSDTitle = usdRate > 0 ? Math.round((valorBRLTitle / usdRate) * 100) / 100 : 0;
    }

    return {
      id: `parc-${ts}-${index + 1}`,
      numeroParcela: index + 1,
      dataVencimento: addDaysToOperationalIso(baseDate, daysOffset),
      valorMoedaOriginal,
      valorBRLTitle,
      valorUSDTitle,
      taxaCotacaoUSD: usdRate,
      totalDanfesBRL: input.totalDanfesBRL,
      totalInvoiceBRL: input.totalInvoiceBRL,
      tipoOrdem: '',
      pago: false,
    };
  });
}

export function computeValorContratoBrl(parcela: FinancialInstallment): number | undefined {
  if (parcela.valorContratoBRL !== undefined && parcela.valorContratoBRL !== null) {
    return Number(parcela.valorContratoBRL);
  }
  const usd = Number(parcela.valorContratoUSD);
  const taxa = Number(parcela.taxaContrato);
  if (Number.isFinite(usd) && usd > 0 && Number.isFinite(taxa) && taxa > 0) {
    return Math.round(usd * taxa * 100) / 100;
  }
  return undefined;
}

export function computeDiferencaCambial(parcela: FinancialInstallment): number | null {
  const contratoBrl = computeValorContratoBrl(parcela);
  if (contratoBrl === undefined || !Number.isFinite(contratoBrl)) return null;
  const titleBrl = Number(parcela.valorBRLTitle) || 0;
  return Math.round((contratoBrl - titleBrl) * 100) / 100;
}

/**
 * Representa exatamente as 26 colunas da planilha Financeiro & Câmbio
 */
export interface FinanceiroLedgerRow {
  rowKey: string;
  processId: string;
  parcelaId: string | null;
  numeroParcela: number;
  totalParcelas: number;
  // 26 colunas oficiais:
  processo: string;
  codigoCliente: string;
  nomeCliente: string;
  pais: string;
  dataNf: string;
  dataEmbarque: string;
  incoterms: string;
  moedaFat: Currency;
  totalDanfesBRL: number;
  totalInvoiceBRL: number;
  taxaCotacaoUSD: number;
  totalInvoiceUSD: number;
  paymentTerms: string;
  dataVencimentoParcela: string;
  valorBRLParcelaTitulo: number;
  valorUSDParcelaTitulo: number;
  tipoOrdem: FinancialOrderType;
  dataOrdem: string;
  nrOrdemPagamento: string;
  dataContrato: string;
  nrContratoBanco: string;
  nrContrato: string;
  taxaContrato: number | null;
  valorContratoUSD: number | null;
  valorContratoBRL: number | null;
  diferencaCambial: number | null;
  // Metadados operacionais de status:
  pago: boolean;
  isOverdue: boolean;
}

export function buildFinanceiroLedgerRows(
  processes: ExportProcess[],
  fxRates: FxRatesSnapshot = DEFAULT_FX_RATES,
  todayIso: string = getOperationalTodayIso()
): FinanceiroLedgerRow[] {
  const rows: FinanceiroLedgerRow[] = [];

  processes.forEach((proc) => {
    const moeda: Currency = proc.moeda || 'USD';
    const usdRate =
      Number(proc.recebimento?.taxaCotacaoUSD) > 0
        ? Number(proc.recebimento?.taxaCotacaoUSD)
        : fxRates.usdBrl > 0
        ? fxRates.usdBrl
        : DEFAULT_FX_RATES.usdBrl;

    const ratesForProc: FxRatesSnapshot = {
      ...fxRates,
      usdBrl: usdRate,
    };

    const totalInvoiceOriginal = Number(proc.valorFOB) || 0;
    const totalInvoiceUSD = convertCurrency(totalInvoiceOriginal, moeda, 'USD', ratesForProc);
    const totalInvoiceBRL =
      proc.recebimento?.totalInvoiceBRL !== undefined
        ? Number(proc.recebimento.totalInvoiceBRL)
        : convertCurrency(totalInvoiceOriginal, moeda, 'BRL', ratesForProc);
    const totalDanfesBRL =
      proc.recebimento?.totalDanfesBRL !== undefined
        ? Number(proc.recebimento.totalDanfesBRL)
        : totalInvoiceBRL;

    const dataNf = proc.dataNf || '';
    const dataEmbarque =
      proc.dataEmbarqueEfetiva || proc.etd || proc.previsaoEmbarque || proc.embarque || '';
    const paymentTerms =
      proc.recebimento?.paymentTermsLabel || proc.recebimento?.condicaoPagamento || 'A definir';

    const parcelas = proc.recebimento?.parcelas || [];
    if (parcelas.length === 0) {
      rows.push({
        rowKey: `${proc.id}::no-parcel`,
        processId: proc.id,
        parcelaId: null,
        numeroParcela: 1,
        totalParcelas: 0,
        processo: proc.id,
        codigoCliente: proc.codigoCliente || '',
        nomeCliente: proc.cliente,
        pais: proc.paisDestino || proc.pais || '',
        dataNf,
        dataEmbarque,
        incoterms: proc.incoterm,
        moedaFat: moeda,
        totalDanfesBRL,
        totalInvoiceBRL,
        taxaCotacaoUSD: usdRate,
        totalInvoiceUSD,
        paymentTerms,
        dataVencimentoParcela: '',
        valorBRLParcelaTitulo: totalInvoiceBRL,
        valorUSDParcelaTitulo: totalInvoiceUSD,
        tipoOrdem: '',
        dataOrdem: '',
        nrOrdemPagamento: '',
        dataContrato: '',
        nrContratoBanco: '',
        nrContrato: '',
        taxaContrato: null,
        valorContratoUSD: null,
        valorContratoBRL: null,
        diferencaCambial: null,
        pago: false,
        isOverdue: false,
      });
      return;
    }

    parcelas.forEach((p) => {
      const pUsdRate = Number(p.taxaCotacaoUSD) > 0 ? Number(p.taxaCotacaoUSD) : usdRate;
      const pRates: FxRatesSnapshot = { ...fxRates, usdBrl: pUsdRate };
      const titleUsd =
        p.valorUSDTitle !== undefined
          ? Number(p.valorUSDTitle)
          : convertCurrency(p.valorMoedaOriginal || 0, moeda, 'USD', pRates);
      const titleBrl =
        p.valorBRLTitle !== undefined
          ? Number(p.valorBRLTitle)
          : convertCurrency(p.valorMoedaOriginal || 0, moeda, 'BRL', pRates);

      const enrichedParcela: FinancialInstallment = {
        ...p,
        valorBRLTitle: titleBrl,
        valorUSDTitle: titleUsd,
      };

      const contratoBrl = computeValorContratoBrl(enrichedParcela) ?? null;
      const diferencaCambial = computeDiferencaCambial(enrichedParcela);
      const isOverdue = Boolean(!p.pago && p.dataVencimento && p.dataVencimento < todayIso);

      rows.push({
        rowKey: `${proc.id}::${p.id}`,
        processId: proc.id,
        parcelaId: p.id,
        numeroParcela: p.numeroParcela,
        totalParcelas: parcelas.length,
        processo: proc.id,
        codigoCliente: proc.codigoCliente || '',
        nomeCliente: proc.cliente,
        pais: proc.paisDestino || proc.pais || '',
        dataNf,
        dataEmbarque,
        incoterms: proc.incoterm,
        moedaFat: moeda,
        totalDanfesBRL: p.totalDanfesBRL ?? totalDanfesBRL,
        totalInvoiceBRL: p.totalInvoiceBRL ?? totalInvoiceBRL,
        taxaCotacaoUSD: pUsdRate,
        totalInvoiceUSD,
        paymentTerms:
          parcelas.length > 1
            ? `${paymentTerms} (${p.numeroParcela}/${parcelas.length})`
            : paymentTerms,
        dataVencimentoParcela: p.dataVencimento || '',
        valorBRLParcelaTitulo: titleBrl,
        valorUSDParcelaTitulo: titleUsd,
        tipoOrdem: p.tipoOrdem || '',
        dataOrdem: p.dataOrdem || '',
        nrOrdemPagamento: p.numeroOrdemPagamento || '',
        dataContrato: p.dataContrato || '',
        nrContratoBanco: p.numeroContratoBanco || '',
        nrContrato: p.numeroContrato || '',
        taxaContrato: p.taxaContrato ?? null,
        valorContratoUSD: p.valorContratoUSD ?? null,
        valorContratoBRL: contratoBrl,
        diferencaCambial,
        pago: Boolean(p.pago),
        isOverdue,
      });
    });
  });

  return rows;
}
