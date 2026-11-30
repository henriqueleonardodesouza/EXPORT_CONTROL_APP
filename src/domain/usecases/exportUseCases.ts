import {
  Currency,
  ExportProcess,
  FxRatesSnapshot,
  KPIStats,
  ProcessFilter,
  SortOption,
  ProcessStatus,
  FormValidationResult,
  TransportModal,
} from '../../types/exportProcess';
import {
  addDaysToOperationalIso,
  diffOperationalCalendarDays,
  formatOperationalShortDateTime,
  getOperationalDateTimeMs,
  getOperationalMonthKey,
  getOperationalTodayIso,
  parseOperationalIsoDayMs,
} from '../../utils/dateUtils';
import { convertCurrency, DEFAULT_FX_RATES } from './ptaxUseCases';
import {
  calculateDemurrageStatus,
  calculateProcessMargin,
} from './operationalRulesUseCases';

export function calculateCIF(fob: number, frete: number, seguro: number): number {
  const safeFob = Math.max(0, Number(fob) || 0);
  const safeFrete = Math.max(0, Number(frete) || 0);
  const safeSeguro = Math.max(0, Number(seguro) || 0);
  return safeFob + safeFrete + safeSeguro;
}

export interface ResolvedFinancials {
  valorFOB: number;
  freteEstimado: number;
  seguroEstimado: number;
  valorCIFEstimado: number;
  freteRealizado?: number;
  seguroRealizado?: number;
  valorCIFRealizado?: number;
  hasRealizado: boolean;
  freteVigente: number;
  seguroVigente: number;
  valorCIFVigente: number;
}

export function resolveProcessFinancials(p: Partial<ExportProcess>): ResolvedFinancials {
  const valorFOB = Math.max(0, Number(p.valorFOB) || 0);

  const hasExplicitFreteEstimado =
    p.freteEstimado !== undefined && p.freteEstimado !== null;
  const hasExplicitSeguroEstimado =
    p.seguroEstimado !== undefined && p.seguroEstimado !== null;

  const freteLegacy = Math.max(0, Number(p.frete) || 0);
  const seguroLegacy = Math.max(0, Number(p.seguro) || 0);

  // Preserva valor explícito (inclusive 0 quando editado), mas recupera legado se nunca foi migrado
  const shouldFallbackLegacyFrete =
    !hasExplicitFreteEstimado ||
    (Number(p.freteEstimado) === 0 &&
      p.valorCIFEstimado === undefined &&
      p.freteRealizado === undefined &&
      freteLegacy > 0);
  const shouldFallbackLegacySeguro =
    !hasExplicitSeguroEstimado ||
    (Number(p.seguroEstimado) === 0 &&
      p.valorCIFEstimado === undefined &&
      p.seguroRealizado === undefined &&
      seguroLegacy > 0);

  const freteEstimado = Math.max(
    0,
    Number(shouldFallbackLegacyFrete ? freteLegacy : p.freteEstimado) || 0
  );
  const seguroEstimado = Math.max(
    0,
    Number(shouldFallbackLegacySeguro ? seguroLegacy : p.seguroEstimado) || 0
  );
  const valorCIFEstimado = calculateCIF(valorFOB, freteEstimado, seguroEstimado);

  const hasFreteRealizado =
    p.freteRealizado !== undefined && p.freteRealizado !== null && Number.isFinite(Number(p.freteRealizado));
  const hasSeguroRealizado =
    p.seguroRealizado !== undefined && p.seguroRealizado !== null && Number.isFinite(Number(p.seguroRealizado));

  const freteRealizado = hasFreteRealizado ? Math.max(0, Number(p.freteRealizado)) : undefined;
  const seguroRealizado = hasSeguroRealizado ? Math.max(0, Number(p.seguroRealizado)) : undefined;
  const hasRealizado = hasFreteRealizado || hasSeguroRealizado;

  const freteVigente = freteRealizado !== undefined ? freteRealizado : freteEstimado;
  const seguroVigente = seguroRealizado !== undefined ? seguroRealizado : seguroEstimado;
  const valorCIFRealizado = hasRealizado
    ? calculateCIF(valorFOB, freteVigente, seguroVigente)
    : undefined;
  const valorCIFVigente = valorCIFRealizado !== undefined ? valorCIFRealizado : valorCIFEstimado;

  return {
    valorFOB,
    freteEstimado,
    seguroEstimado,
    valorCIFEstimado,
    freteRealizado,
    seguroRealizado,
    valorCIFRealizado,
    hasRealizado,
    freteVigente,
    seguroVigente,
    valorCIFVigente,
  };
}

export function getLocalTodayIso(): string {
  return getOperationalTodayIso();
}

export interface ProcessAlertInfo {
  hasAlert: boolean;
  isShipmentOverdue: boolean;
  isDraftOverdue: boolean;
  isCargaOverdue: boolean;
  shipmentDate: string;
  shipmentDaysOverdue: number;
  overdueTasksCount: number;
  overdueTaskIds: string[];
  overdueInstallmentsCount: number;
  isDemurrageExpired: boolean;
  reasons: string[];
}

export function getProcessAlertInfo(
  p: ExportProcess,
  todayStr: string = getLocalTodayIso()
): ProcessAlertInfo {
  const shipmentDate = p.previsaoEmbarque || p.etd || p.embarque || p.previsao || '';
  const isClosed =
    p.status === ProcessStatus.FINALIZADO || p.status === ProcessStatus.CANCELADO;

  if (isClosed) {
    return {
      hasAlert: false,
      isShipmentOverdue: false,
      isDraftOverdue: false,
      isCargaOverdue: false,
      shipmentDate,
      shipmentDaysOverdue: 0,
      overdueTasksCount: 0,
      overdueTaskIds: [],
      overdueInstallmentsCount: 0,
      isDemurrageExpired: false,
      reasons: [],
    };
  }

  const isShipmentConfirmed = Boolean(p.dataEmbarqueEfetiva);
  const draftDate = p.embarque || p.deadlineDraft || '';
  const cargaDate = p.previsao || p.deadlineCarga || '';

  const isDraftOverdue = Boolean(!isShipmentConfirmed && draftDate && draftDate < todayStr);
  const isCargaOverdue = Boolean(!isShipmentConfirmed && cargaDate && cargaDate < todayStr);
  const isShipmentOverdue = Boolean(!isShipmentConfirmed && shipmentDate && shipmentDate < todayStr);
  let shipmentDaysOverdue = 0;
  if (isShipmentOverdue) {
    shipmentDaysOverdue = Math.max(1, diffOperationalCalendarDays(shipmentDate, todayStr));
  }

  const overdueTasks = (p.checklist || []).filter(
    (t) => !t.completed && Boolean(t.prazo && t.prazo < todayStr)
  );
  const overdueTaskIds = overdueTasks.map((t) => t.id);

  const overdueInstallments = (p.recebimento?.parcelas || []).filter(
    (parc) => !parc.pago && Boolean(parc.dataVencimento && parc.dataVencimento < todayStr)
  );

  const demurrage = calculateDemurrageStatus(p, todayStr);
  const isDemurrageExpired = demurrage.isExpired;

  const reasons: string[] = [];
  if (isShipmentOverdue) {
    reasons.push(
      shipmentDaysOverdue === 1
        ? 'Embarque previsto vencido há 1 dia'
        : `Embarque previsto vencido há ${shipmentDaysOverdue} dias`
    );
  }
  if (isDraftOverdue && draftDate !== shipmentDate) {
    reasons.push('Deadline Draft vencido');
  }
  if (isCargaOverdue && cargaDate !== shipmentDate) {
    reasons.push('Deadline Carga vencido');
  }
  if (overdueTasks.length > 0) {
    reasons.push(
      overdueTasks.length === 1
        ? '1 tarefa de checklist vencida'
        : `${overdueTasks.length} tarefas de checklist vencidas`
    );
  }
  if (overdueInstallments.length > 0) {
    reasons.push(
      overdueInstallments.length === 1
        ? '1 parcela financeira vencida'
        : `${overdueInstallments.length} parcelas financeiras vencidas`
    );
  }
  if (isDemurrageExpired) {
    reasons.push(`Free Time vencido há ${demurrage.expiredDays}d`);
  }

  return {
    hasAlert:
      isShipmentOverdue ||
      isDraftOverdue ||
      isCargaOverdue ||
      overdueTasks.length > 0 ||
      overdueInstallments.length > 0 ||
      isDemurrageExpired,
    isShipmentOverdue,
    isDraftOverdue,
    isCargaOverdue,
    shipmentDate,
    shipmentDaysOverdue,
    overdueTasksCount: overdueTasks.length,
    overdueTaskIds,
    overdueInstallmentsCount: overdueInstallments.length,
    isDemurrageExpired,
    reasons,
  };
}

export interface InactivityThresholds {
  normalMaxDays: number;
  attentionMaxDays: number;
}

export const DEFAULT_INACTIVITY_THRESHOLDS: InactivityThresholds = {
  normalMaxDays: 3,
  attentionMaxDays: 7,
};

export type InactivityLevel = 'NORMAL' | 'ATENCAO' | 'PARADO';

export interface ProcessInactivityInfo {
  daysWithoutUpdate: number;
  level: InactivityLevel;
  label: string;
  shortLabel: string;
  updatedTimestamp: string;
  formattedUpdatedAt: string;
  relativeLabel: string;
  isClosed: boolean;
}

export function sanitizeInactivityThresholds(
  raw?: Partial<InactivityThresholds> | null
): InactivityThresholds {
  const normalMaxDays = Math.max(
    0,
    Math.min(90, Math.floor(Number(raw?.normalMaxDays ?? DEFAULT_INACTIVITY_THRESHOLDS.normalMaxDays)))
  );
  const rawAttention = Math.floor(
    Number(raw?.attentionMaxDays ?? DEFAULT_INACTIVITY_THRESHOLDS.attentionMaxDays)
  );
  const attentionMaxDays = Math.max(normalMaxDays + 1, Math.min(180, rawAttention));
  return { normalMaxDays, attentionMaxDays };
}

export function getProcessInactivityInfo(
  p: ExportProcess,
  thresholds: InactivityThresholds = DEFAULT_INACTIVITY_THRESHOLDS,
  nowMs: number = Date.now()
): ProcessInactivityInfo {
  const safeThresholds = sanitizeInactivityThresholds(thresholds);
  const isClosed =
    p.status === ProcessStatus.FINALIZADO || p.status === ProcessStatus.CANCELADO;
  const updatedTimestamp = p.updatedAt || p.createdAt || '';
  const parsedMs = updatedTimestamp ? new Date(updatedTimestamp).getTime() : NaN;

  let daysWithoutUpdate = 0;
  let formattedUpdatedAt = 'Sem registro';

  if (!Number.isNaN(parsedMs)) {
    const diffMs = Math.max(0, nowMs - parsedMs);
    daysWithoutUpdate = Math.floor(diffMs / 86400000);
    formattedUpdatedAt = formatOperationalShortDateTime(parsedMs);
  }

  const relativeLabel =
    daysWithoutUpdate === 0
      ? 'Hoje'
      : daysWithoutUpdate === 1
      ? 'Há 1 dia'
      : `Há ${daysWithoutUpdate} dias`;

  if (isClosed) {
    return {
      daysWithoutUpdate,
      level: 'NORMAL',
      label: 'Encerrado',
      shortLabel: 'Encerrado',
      updatedTimestamp,
      formattedUpdatedAt,
      relativeLabel,
      isClosed: true,
    };
  }

  let level: InactivityLevel = 'NORMAL';
  let label = 'Normal';
  let shortLabel = 'Normal';

  if (daysWithoutUpdate > safeThresholds.attentionMaxDays) {
    level = 'PARADO';
    label = `Processo parado (${daysWithoutUpdate}d)`;
    shortLabel = `Parado · ${daysWithoutUpdate}d`;
  } else if (daysWithoutUpdate > safeThresholds.normalMaxDays) {
    level = 'ATENCAO';
    label = `Atenção (${daysWithoutUpdate}d sem atualização)`;
    shortLabel = `Atenção · ${daysWithoutUpdate}d`;
  }

  return {
    daysWithoutUpdate,
    level,
    label,
    shortLabel,
    updatedTimestamp,
    formattedUpdatedAt,
    relativeLabel,
    isClosed: false,
  };
}

export function getDeadlineTimestamp(dateStr?: string, timeStr?: string): number {
  return getOperationalDateTimeMs(dateStr, timeStr);
}

export function getEarliestDeadlineTimestamp(p: ExportProcess): number {
  const draftTs = getDeadlineTimestamp(p.embarque, p.horaEmbarque);
  const cargaTs = getDeadlineTimestamp(p.previsao, p.horaPrevisao);
  return Math.min(draftTs, cargaTs);
}

export function calculateKPIs(
  processes: ExportProcess[],
  displayCurrency: Currency = 'USD',
  fxRates: FxRatesSnapshot = DEFAULT_FX_RATES
): KPIStats {
  const totalProcessos = processes.length;
  const todayStr = getOperationalTodayIso();

  let valorFOBTotal = 0;
  let valorCIFTotal = 0;
  let freteTotal = 0;
  let seguroTotal = 0;
  let freteEstimadoTotal = 0;
  let seguroEstimadoTotal = 0;
  let valorCIFEstimadoTotal = 0;
  let freteRealizadoTotal = 0;
  let seguroRealizadoTotal = 0;
  let valorCIFRealizadoTotal = 0;
  let processosComRealizado = 0;
  let custoRealTotal = 0;
  let marginWeightedSum = 0;
  let marginWeightedFobBase = 0;
  let parcelasVencidasCount = 0;
  let parcelasVencidasTotal = 0;
  let demurrageExpiradosCount = 0;
  let concluidos = 0;
  let cancelados = 0;
  let emAtraso = 0;
  let totalLeadTimeDays = 0;
  let leadTimeCount = 0;

  const activeClientsSet = new Set<string>();
  const activeCountriesSet = new Set<string>();
  const clientFobMap: Record<string, { totalFOB: number; count: number }> = {};
  const countryFobMap: Record<string, { totalFOB: number; count: number }> = {};
  const modalCountMap: Record<TransportModal, number> = {
    MARITIMO: 0,
    AERO: 0,
    RODOVIARIO: 0,
    FERROVIARIO: 0,
    MULTIMODAL: 0,
  };

  const monthMap: Record<string, { valueFOB: number; count: number }> = {};

  processes.forEach((p) => {
    const procCurrency: Currency = p.moeda || 'USD';
    const conv = (amount: number) => convertCurrency(amount, procCurrency, displayCurrency, fxRates);
    const convertedFOB = conv(p.valorFOB || 0);

    // Totals (normalizados na moeda selecionada)
    if (p.status !== ProcessStatus.CANCELADO) {
      const fin = resolveProcessFinancials(p);
      valorFOBTotal += conv(fin.valorFOB);
      valorCIFTotal += conv(fin.valorCIFVigente);
      freteTotal += conv(fin.freteVigente);
      seguroTotal += conv(fin.seguroVigente);
      freteEstimadoTotal += conv(fin.freteEstimado);
      seguroEstimadoTotal += conv(fin.seguroEstimado);
      valorCIFEstimadoTotal += conv(fin.valorCIFEstimado);
      if (fin.hasRealizado) {
        processosComRealizado++;
        freteRealizadoTotal += conv(fin.freteVigente);
        seguroRealizadoTotal += conv(fin.seguroVigente);
        valorCIFRealizadoTotal += conv(fin.valorCIFRealizado ?? fin.valorCIFVigente);
      }

      const margin = calculateProcessMargin(p, displayCurrency, fxRates);
      if (margin.hasCosts) {
        custoRealTotal += margin.custoTotalReais;
        marginWeightedSum += margin.netMarginValue;
        marginWeightedFobBase += margin.receitaFOB;
      }

      (p.recebimento?.parcelas || []).forEach((parc) => {
        if (!parc.pago && parc.dataVencimento && parc.dataVencimento < todayStr) {
          parcelasVencidasCount++;
          parcelasVencidasTotal += conv(parc.valorMoedaOriginal || 0);
        }
      });
    }

    // Counts by status
    if (p.status === ProcessStatus.FINALIZADO) {
      concluidos++;
      if (p.abertura && p.conclusao) {
        const diffDays = Math.max(1, diffOperationalCalendarDays(p.abertura, p.conclusao));
        totalLeadTimeDays += diffDays;
        leadTimeCount++;
      }
    } else if (p.status === ProcessStatus.CANCELADO) {
      cancelados++;
    } else {
      const alertInfo = getProcessAlertInfo(p, todayStr);
      if (alertInfo.hasAlert) {
        emAtraso++;
      }
      if (alertInfo.isDemurrageExpired) {
        demurrageExpiradosCount++;
      }
    }

    // Clients & Countries (em moeda normalizada)
    if (p.cliente && p.status !== ProcessStatus.CANCELADO) {
      activeClientsSet.add(p.cliente.trim());
      const cName = p.cliente.trim();
      if (!clientFobMap[cName]) {
        clientFobMap[cName] = { totalFOB: 0, count: 0 };
      }
      clientFobMap[cName].totalFOB += convertedFOB;
      clientFobMap[cName].count += 1;
    } else if (p.cliente) {
      activeClientsSet.add(p.cliente.trim());
    }

    if (p.paisDestino && p.status !== ProcessStatus.CANCELADO) {
      activeCountriesSet.add(p.paisDestino.trim());
      const country = p.paisDestino.trim();
      if (!countryFobMap[country]) {
        countryFobMap[country] = { totalFOB: 0, count: 0 };
      }
      countryFobMap[country].totalFOB += convertedFOB;
      countryFobMap[country].count += 1;
    } else if (p.paisDestino) {
      activeCountriesSet.add(p.paisDestino.trim());
    }

    // Modals
    if (p.modal && modalCountMap[p.modal] !== undefined) {
      modalCountMap[p.modal] += 1;
    }

    // Monthly Trends
    if (p.abertura) {
      const monthKey = getOperationalMonthKey(p.abertura);
      if (monthKey) {
        if (!monthMap[monthKey]) {
          monthMap[monthKey] = { valueFOB: 0, count: 0 };
        }
        if (p.status !== ProcessStatus.CANCELADO) {
          monthMap[monthKey].valueFOB += convertedFOB;
        }
        monthMap[monthKey].count += 1;
      }
    }
  });

  const round2 = (n: number) => Math.round(n * 100) / 100;
  const processosAtivos = totalProcessos - concluidos - cancelados;
  const tempoMedioDias = leadTimeCount > 0 ? Math.round(totalLeadTimeDays / leadTimeCount) : null;
  const ticketMedioFOB =
    totalProcessos > 0 ? Math.round(valorFOBTotal / Math.max(1, totalProcessos - cancelados)) : 0;
  const margemMediaPercent =
    marginWeightedFobBase > 0
      ? Math.round((marginWeightedSum / marginWeightedFobBase) * 1000) / 10
      : null;

  // Format Top Clientes
  const topClientes = Object.entries(clientFobMap)
    .map(([cliente, data]) => ({ cliente, ...data }))
    .sort((a, b) => b.totalFOB - a.totalFOB)
    .slice(0, 5);

  // Format Top Países
  const topPaises = Object.entries(countryFobMap)
    .map(([pais, data]) => ({ pais, ...data }))
    .sort((a, b) => b.totalFOB - a.totalFOB)
    .slice(0, 5);

  // Format Monthly Trends sorted chronologically
  const monthlyTrends = Object.entries(monthMap)
    .map(([month, data]) => {
      const [y, m] = month.split('-');
      const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
      const monthLabel = `${monthNames[parseInt(m, 10) - 1]}/${y.substring(2)}`;
      return {
        monthKey: month,
        month: monthLabel,
        valueFOB: round2(data.valueFOB),
        count: data.count,
      };
    })
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey));

  return {
    totalProcessos,
    processosAtivos,
    concluidos,
    cancelados,
    emAtraso,
    valorFOBTotal: round2(valorFOBTotal),
    valorCIFTotal: round2(valorCIFTotal),
    freteTotal: round2(freteTotal),
    seguroTotal: round2(seguroTotal),
    freteEstimadoTotal: round2(freteEstimadoTotal),
    seguroEstimadoTotal: round2(seguroEstimadoTotal),
    valorCIFEstimadoTotal: round2(valorCIFEstimadoTotal),
    freteRealizadoTotal: round2(freteRealizadoTotal),
    seguroRealizadoTotal: round2(seguroRealizadoTotal),
    valorCIFRealizadoTotal: round2(valorCIFRealizadoTotal),
    processosComRealizado,
    tempoMedioDias,
    displayCurrency,
    custoRealTotal: round2(custoRealTotal),
    margemMediaPercent,
    parcelasVencidasCount,
    parcelasVencidasTotal: round2(parcelasVencidasTotal),
    demurrageExpiradosCount,
    clientesAtivos: activeClientsSet.size,
    paisesAtendidos: activeCountriesSet.size,
    ticketMedioFOB,
    proporcaoModais: modalCountMap,
    topClientes,
    topPaises,
    monthlyTrends,
  };
}

export function filterAndSortProcesses(
  processes: ExportProcess[],
  filter: ProcessFilter,
  sortOption: SortOption
): ExportProcess[] {
  let result = [...processes];

  // 1. Text search (inclui container, DU-E, NF-e, BL, navio, código cliente e itens)
  if (filter.search.trim()) {
    const q = filter.search.toLowerCase().trim();
    result = result.filter(
      (p) =>
        p.id.toLowerCase().includes(q) ||
        p.cliente.toLowerCase().includes(q) ||
        (p.codigoCliente || '').toLowerCase().includes(q) ||
        (p.produto || '').toLowerCase().includes(q) ||
        (p.proforma?.name || '').toLowerCase().includes(q) ||
        p.paisDestino.toLowerCase().includes(q) ||
        (p.pais || '').toLowerCase().includes(q) ||
        (p.nomeContato || '').toLowerCase().includes(q) ||
        (p.numeroContato || '').toLowerCase().includes(q) ||
        (p.emailContato || '').toLowerCase().includes(q) ||
        p.responsavel.toLowerCase().includes(q) ||
        (p.criadoPor || '').toLowerCase().includes(q) ||
        (p.atualizadoPor || '').toLowerCase().includes(q) ||
        p.incoterm.toLowerCase().includes(q) ||
        p.empresa.toLowerCase().includes(q) ||
        p.status.toLowerCase().includes(q) ||
        (p.cargas || '').toLowerCase().includes(q) ||
        (p.booking || '').toLowerCase().includes(q) ||
        (p.portoEmbarque || '').toLowerCase().includes(q) ||
        (p.dueNumero || '').toLowerCase().includes(q) ||
        (p.nfeNumero || '').toLowerCase().includes(q) ||
        (p.nfeChave || '').toLowerCase().includes(q) ||
        (p.blNumero || '').toLowerCase().includes(q) ||
        (p.navioViagemVoo || '').toLowerCase().includes(q) ||
        (p.containers || []).some(
          (c) =>
            c.numero.toLowerCase().includes(q) ||
            c.lacre.toLowerCase().includes(q)
        ) ||
        (p.itensPedido || []).some(
          (item) =>
            (item.codigo || '').toLowerCase().includes(q) ||
            item.descricao.toLowerCase().includes(q) ||
            (item.ncm || '').toLowerCase().includes(q)
        ) ||
        (p.arquivos || []).some((f) => f.name.toLowerCase().includes(q)) ||
        (p.checklist || []).some((c) => c.title.toLowerCase().includes(q))
    );
  }

  // 2. Status filter
  if (filter.status && filter.status !== 'ALL') {
    result = result.filter((p) => p.status === filter.status);
  }

  // 3. Country filter
  if (filter.pais && filter.pais !== 'ALL') {
    result = result.filter((p) => (p.pais || p.paisDestino) === filter.pais);
  }

  // 4. Incoterm filter
  if (filter.incoterm && filter.incoterm !== 'ALL') {
    result = result.filter((p) => p.incoterm === filter.incoterm);
  }

  // 5. Modal filter
  if (filter.modal && filter.modal !== 'ALL') {
    result = result.filter((p) => p.modal === filter.modal);
  }

  // 6. Responsible filter
  if (filter.responsavel && filter.responsavel !== 'ALL') {
    result = result.filter((p) => p.responsavel === filter.responsavel);
  }

  // 7. Client filter
  if (filter.cliente && filter.cliente !== 'ALL') {
    result = result.filter((p) => p.cliente === filter.cliente);
  }

  // 8. Opening Date Range
  if (filter.dateFrom) {
    result = result.filter((p) => p.abertura >= filter.dateFrom);
  }
  if (filter.dateTo) {
    result = result.filter((p) => p.abertura <= filter.dateTo);
  }

  // 8b. Shipment Forecast Date Range (Previsão de embarque)
  if (filter.embarqueFrom) {
    result = result.filter((p) => {
      const shipDate = p.previsaoEmbarque || p.embarque || p.previsao || '';
      return Boolean(shipDate && shipDate >= filter.embarqueFrom!);
    });
  }
  if (filter.embarqueTo) {
    result = result.filter((p) => {
      const shipDate = p.previsaoEmbarque || p.embarque || p.previsao || '';
      return Boolean(shipDate && shipDate <= filter.embarqueTo!);
    });
  }

  // 9. Deadline Filter (Previsão de Embarque / Draft / Carga)
  if (filter.deadlineFilter && filter.deadlineFilter !== 'ALL') {
    const todayStr = getOperationalTodayIso();
    const next7Str = addDaysToOperationalIso(todayStr, 7);
    const next30Str = addDaysToOperationalIso(todayStr, 30);

    if (filter.deadlineFilter === 'COM_PRAZO') {
      result = result.filter((p) => Boolean(p.previsaoEmbarque || p.embarque || p.previsao));
    } else if (filter.deadlineFilter === 'SEM_PRAZO') {
      result = result.filter((p) => !p.previsaoEmbarque && !p.embarque && !p.previsao);
    } else if (filter.deadlineFilter === 'HOJE') {
      result = result.filter((p) => {
        if (p.status === ProcessStatus.FINALIZADO || p.status === ProcessStatus.CANCELADO) {
          return false;
        }
        return p.previsaoEmbarque === todayStr || p.embarque === todayStr || p.previsao === todayStr;
      });
    } else if (filter.deadlineFilter === 'ATRASADOS') {
      result = result.filter((p) => getProcessAlertInfo(p, todayStr).hasAlert);
    } else if (filter.deadlineFilter === 'PROXIMOS_7D') {
      result = result.filter((p) => {
        if (p.status === ProcessStatus.FINALIZADO || p.status === ProcessStatus.CANCELADO) {
          return false;
        }
        const forecastIn7 = Boolean(
          p.previsaoEmbarque && p.previsaoEmbarque >= todayStr && p.previsaoEmbarque <= next7Str
        );
        const draftIn7 = Boolean(p.embarque && p.embarque >= todayStr && p.embarque <= next7Str);
        const cargaIn7 = Boolean(p.previsao && p.previsao >= todayStr && p.previsao <= next7Str);
        return forecastIn7 || draftIn7 || cargaIn7;
      });
    } else if (filter.deadlineFilter === 'PROXIMOS_30D') {
      result = result.filter((p) => {
        if (p.status === ProcessStatus.FINALIZADO || p.status === ProcessStatus.CANCELADO) {
          return false;
        }
        const forecastIn30 = Boolean(
          p.previsaoEmbarque && p.previsaoEmbarque >= todayStr && p.previsaoEmbarque <= next30Str
        );
        const draftIn30 = Boolean(p.embarque && p.embarque >= todayStr && p.embarque <= next30Str);
        const cargaIn30 = Boolean(p.previsao && p.previsao >= todayStr && p.previsao <= next30Str);
        return forecastIn30 || draftIn30 || cargaIn30;
      });
    }
  }

  // 10. Pendency Filter (Checklist tasks)
  if (filter.pendencyFilter && filter.pendencyFilter !== 'ALL') {
    const todayStr = getLocalTodayIso();
    if (filter.pendencyFilter === 'COM_PENDENCIAS') {
      result = result.filter((p) => (p.checklist || []).some((t) => !t.completed));
    } else if (filter.pendencyFilter === 'SEM_PENDENCIAS') {
      result = result.filter((p) => (p.checklist || []).every((t) => t.completed));
    } else if (filter.pendencyFilter === 'TAREFAS_ATRASADAS') {
      result = result.filter((p) =>
        (p.checklist || []).some((t) => !t.completed && t.prazo && t.prazo < todayStr)
      );
    }
  }

  // 11. Automatic Alert Filter (Exceeded shipment date OR overdue checklist tasks)
  if (filter.onlyAlerts) {
    const todayStr = getLocalTodayIso();
    result = result.filter((p) => getProcessAlertInfo(p, todayStr).hasAlert);
  }

  // Sorting
  switch (sortOption) {
    case 'prazo_proximo':
      result.sort((a, b) => {
        const diff = getEarliestDeadlineTimestamp(a) - getEarliestDeadlineTimestamp(b);
        if (diff !== 0) return diff;
        return (parseOperationalIsoDayMs(b.abertura) || 0) - (parseOperationalIsoDayMs(a.abertura) || 0);
      });
      break;
    case 'deadline_draft':
      result.sort((a, b) => {
        const diff =
          getDeadlineTimestamp(a.embarque, a.horaEmbarque) -
          getDeadlineTimestamp(b.embarque, b.horaEmbarque);
        if (diff !== 0) return diff;
        return (parseOperationalIsoDayMs(b.abertura) || 0) - (parseOperationalIsoDayMs(a.abertura) || 0);
      });
      break;
    case 'deadline_carga':
      result.sort((a, b) => {
        const diff =
          getDeadlineTimestamp(a.previsao, a.horaPrevisao) -
          getDeadlineTimestamp(b.previsao, b.horaPrevisao);
        if (diff !== 0) return diff;
        return (parseOperationalIsoDayMs(b.abertura) || 0) - (parseOperationalIsoDayMs(a.abertura) || 0);
      });
      break;
    case 'recente':
      result.sort(
        (a, b) => (parseOperationalIsoDayMs(b.abertura) || 0) - (parseOperationalIsoDayMs(a.abertura) || 0)
      );
      break;
    case 'antigo':
      result.sort(
        (a, b) => (parseOperationalIsoDayMs(a.abertura) || 0) - (parseOperationalIsoDayMs(b.abertura) || 0)
      );
      break;
    case 'maior_valor':
      result.sort((a, b) => (b.valorFOB || 0) - (a.valorFOB || 0));
      break;
    case 'menor_valor':
      result.sort((a, b) => (a.valorFOB || 0) - (b.valorFOB || 0));
      break;
    case 'cliente_az':
      result.sort((a, b) => a.cliente.localeCompare(b.cliente));
      break;
    case 'cliente_za':
      result.sort((a, b) => b.cliente.localeCompare(a.cliente));
      break;
    case 'status':
      result.sort((a, b) => a.status.localeCompare(b.status));
      break;
    default:
      break;
  }

  return result;
}

export function validateExportProcess(p: Partial<ExportProcess>): FormValidationResult {
  const errors: Record<string, string> = {};

  if (!p.cliente || !p.cliente.trim()) {
    errors.cliente = 'O nome do cliente é obrigatório.';
  }

  if (!p.empresa || !p.empresa.trim()) {
    errors.empresa = 'A empresa exportadora é obrigatória.';
  }

  if ((!p.paisDestino || !p.paisDestino.trim()) && (!p.pais || !p.pais.trim())) {
    errors.paisDestino = 'O país de destino é obrigatório.';
  }

  if (!p.portoOrigem || !p.portoOrigem.trim()) {
    errors.portoOrigem = 'O porto/local de origem é obrigatório.';
  }

  if (!p.portoDestino || !p.portoDestino.trim()) {
    errors.portoDestino = 'O porto/local de destino é obrigatório.';
  }

  if (!p.abertura) {
    errors.abertura = 'A data de abertura é obrigatória.';
  }

  if (p.peso === undefined || p.peso < 0) {
    errors.peso = 'O peso não pode ser negativo.';
  }

  if (p.valorFOB === undefined || p.valorFOB < 0) {
    errors.valorFOB = 'O valor FOB deve ser maior ou igual a zero.';
  }

  if ((p.freteEstimado !== undefined && p.freteEstimado < 0) || (p.frete !== undefined && p.frete < 0)) {
    errors.freteEstimado = 'O valor do frete estimado não pode ser negativo.';
  }

  if ((p.seguroEstimado !== undefined && p.seguroEstimado < 0) || (p.seguro !== undefined && p.seguro < 0)) {
    errors.seguroEstimado = 'O valor do seguro estimado não pode ser negativo.';
  }

  if (p.freteRealizado !== undefined && p.freteRealizado < 0) {
    errors.freteRealizado = 'O valor do frete realizado não pode ser negativo.';
  }

  if (p.seguroRealizado !== undefined && p.seguroRealizado < 0) {
    errors.seguroRealizado = 'O valor do seguro realizado não pode ser negativo.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
