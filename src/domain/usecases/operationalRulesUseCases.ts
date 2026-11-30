import {
  ChecklistItem,
  ChecklistTemplateItem,
  Currency,
  ExportProcess,
  FxRatesSnapshot,
  Incoterm,
  ProcessStatus,
  STATUS_CONFIGS,
  TransportModal,
} from '../../types/exportProcess';
import {
  addDaysToOperationalIso,
  diffOperationalCalendarDays,
  formatOperationalDateBR,
  getOperationalTodayIso,
} from '../../utils/dateUtils';
import { convertCurrency, DEFAULT_FX_RATES } from './ptaxUseCases';

export interface SmartChecklistRule {
  title: string;
  categoria: string;
  anchor: 'draft' | 'carga' | 'etd' | 'eta' | 'nf' | 'none';
  offsetDays: number;
}

const INCOTERMS_WITH_FREIGHT: Set<Incoterm> = new Set([
  'CFR',
  'CIF',
  'CPT',
  'CIP',
  'DAP',
  'DPU',
  'DDP',
]);

const INCOTERMS_WITH_INSURANCE: Set<Incoterm> = new Set(['CIF', 'CIP']);

const INCOTERMS_WITH_DEST_DELIVERY: Set<Incoterm> = new Set(['DAP', 'DPU', 'DDP']);

function computeAnchorDate(
  dates: {
    embarque?: string;
    previsao?: string;
    etd?: string;
    eta?: string;
    dataNf?: string;
    deadlineDraft?: string;
    deadlineCarga?: string;
    previsaoEmbarque?: string;
  },
  anchor: SmartChecklistRule['anchor'],
  offsetDays: number
): string {
  const draftBase = dates.embarque || dates.deadlineDraft || '';
  const cargaBase = dates.previsao || dates.deadlineCarga || '';
  const etdBase = dates.etd || dates.previsaoEmbarque || cargaBase || '';
  const etaBase = dates.eta || '';
  const nfBase = dates.dataNf || cargaBase || '';

  let base = '';
  if (anchor === 'draft') base = draftBase;
  else if (anchor === 'carga') base = cargaBase || draftBase;
  else if (anchor === 'etd') base = etdBase;
  else if (anchor === 'eta') base = etaBase || etdBase;
  else if (anchor === 'nf') base = nfBase;

  if (!base) return '';
  return addDaysToOperationalIso(base, offsetDays);
}

function resolveRuleFromTitle(title: string, categoria?: string): Pick<SmartChecklistRule, 'anchor' | 'offsetDays'> {
  const lower = title.toLowerCase();
  if (lower.includes('draft')) return { anchor: 'draft', offsetDays: -2 };
  if (lower.includes('nf-e') || lower.includes('nota fiscal') || lower.includes('danfe')) {
    return { anchor: 'carga', offsetDays: -3 };
  }
  if (lower.includes('du-e') || lower.includes('siscomex')) {
    return { anchor: 'carga', offsetDays: -1 };
  }
  if (lower.includes('seguro') || lower.includes('apólice') || lower.includes('apolice')) {
    return { anchor: 'etd', offsetDays: -3 };
  }
  if (lower.includes('booking') || lower.includes('reserva')) {
    return { anchor: 'draft', offsetDays: -4 };
  }
  if (lower.includes('bl') || lower.includes('awb') || lower.includes('crt') || lower.includes('conhecimento')) {
    return { anchor: 'etd', offsetDays: 2 };
  }
  if (lower.includes('câmbio') || lower.includes('cambio') || lower.includes('recebimento')) {
    return { anchor: 'eta', offsetDays: 5 };
  }
  if (lower.includes('packing') || lower.includes('invoice') || lower.includes('fatura')) {
    return { anchor: 'carga', offsetDays: -2 };
  }
  if (categoria?.toLowerCase() === 'aduaneiro' || categoria?.toLowerCase() === 'fiscal') {
    return { anchor: 'carga', offsetDays: -2 };
  }
  return { anchor: 'carga', offsetDays: -1 };
}

export function generateSmartChecklistForProcess(params: {
  modal: TransportModal;
  incoterm: Incoterm;
  responsavel?: string;
  embarque?: string;
  previsao?: string;
  etd?: string;
  eta?: string;
  dataNf?: string;
  deadlineDraft?: string;
  deadlineCarga?: string;
  previsaoEmbarque?: string;
  templateItems?: ChecklistTemplateItem[];
}): ChecklistItem[] {
  const { modal, incoterm, responsavel = '', templateItems } = params;

  const rules: SmartChecklistRule[] = [
    {
      title: 'Confirmar Proforma Invoice e Condição de Pagamento',
      categoria: 'Comercial',
      anchor: 'draft',
      offsetDays: -5,
    },
    {
      title:
        modal === 'AERO'
          ? 'Reservar Praça Aérea (AWB / Booking)'
          : modal === 'RODOVIARIO'
          ? 'Agendar Coleta / Transporte Rodoviário (CRT)'
          : 'Confirmar Booking com Armador / Forwarder',
      categoria: 'Logística',
      anchor: 'draft',
      offsetDays: -4,
    },
    {
      title:
        modal === 'AERO'
          ? 'Enviar Instrução e Conferir Draft do MAWB/HAWB'
          : 'Enviar Instrução e Conferir Draft do BL',
      categoria: 'Documentação',
      anchor: 'draft',
      offsetDays: -2,
    },
    {
      title: 'Emitir Commercial Invoice & Packing List Definitivos',
      categoria: 'Documentação',
      anchor: 'carga',
      offsetDays: -2,
    },
    {
      title: 'Emitir NF-e de Exportação (Chave 44 dígitos + DANFE)',
      categoria: 'Fiscal',
      anchor: 'carga',
      offsetDays: -3,
    },
    {
      title: 'Registrar DU-E e Validar Parametrização (Canal Receita)',
      categoria: 'Aduaneiro',
      anchor: 'carga',
      offsetDays: -1,
    },
  ];

  if (modal === 'MARITIMO') {
    rules.push({
      title: 'Informar VGM, Números dos Containers e Lacres (SIF/Armador)',
      categoria: 'Logística',
      anchor: 'carga',
      offsetDays: -1,
    });
  }

  if (INCOTERMS_WITH_FREIGHT.has(incoterm)) {
    rules.push({
      title: `Fechar Cotação e Confirmação de Frete Internacional (${incoterm})`,
      categoria: 'Logística',
      anchor: 'draft',
      offsetDays: -3,
    });
  }

  if (INCOTERMS_WITH_INSURANCE.has(incoterm)) {
    rules.push({
      title: `Emitir Apólice de Seguro Internacional (${incoterm})`,
      categoria: 'Seguros',
      anchor: 'etd',
      offsetDays: -3,
    });
  }

  if (INCOTERMS_WITH_DEST_DELIVERY.has(incoterm)) {
    rules.push({
      title: `Acionar Despachante e Transporte Local no Destino (${incoterm})`,
      categoria: 'Aduaneiro',
      anchor: 'eta',
      offsetDays: -5,
    });
  }

  rules.push(
    {
      title:
        modal === 'AERO'
          ? 'Anexar AWB Final e Confirmar Decolagem (ETD)'
          : modal === 'RODOVIARIO'
          ? 'Anexar CRT / MIC-DTA e Confirmar Saída'
          : 'Anexar Bill of Lading (BL) Final e Confirmar Embarque',
      categoria: 'Logística',
      anchor: 'etd',
      offsetDays: 2,
    },
    {
      title: 'Conferir Liquidação Financeira / Contrato de Câmbio',
      categoria: 'Financeiro',
      anchor: 'eta',
      offsetDays: 7,
    }
  );

  // Merge non-duplicate extras from selected custom template if provided
  if (Array.isArray(templateItems) && templateItems.length > 0) {
    const existingLower = new Set(rules.map((r) => r.title.toLowerCase()));
    const isFobLike = !INCOTERMS_WITH_FREIGHT.has(incoterm);
    templateItems.forEach((tplItem) => {
      const lower = tplItem.title.toLowerCase();
      if (isFobLike && (lower.includes('frete internacional') || lower.includes('apólice de seguro'))) {
        return;
      }
      if (!existingLower.has(lower)) {
        const inferred = resolveRuleFromTitle(tplItem.title, tplItem.categoria);
        rules.push({
          title: tplItem.title,
          categoria: tplItem.categoria || 'Operacional',
          anchor: inferred.anchor,
          offsetDays: inferred.offsetDays,
        });
        existingLower.add(lower);
      }
    });
  }

  const ts = Date.now();
  return rules.map((rule, idx) => ({
    id: `chk-smart-${ts}-${idx}`,
    title: rule.title,
    completed: false,
    responsavel,
    prazo: computeAnchorDate(params, rule.anchor, rule.offsetDays),
    categoria: rule.categoria,
  }));
}

export function recalculateChecklistDeadlines(
  items: ChecklistItem[],
  dates: {
    embarque?: string;
    previsao?: string;
    etd?: string;
    eta?: string;
    dataNf?: string;
    deadlineDraft?: string;
    deadlineCarga?: string;
    previsaoEmbarque?: string;
  }
): ChecklistItem[] {
  return (items || []).map((item) => {
    if (item.completed) return item;
    const rule = resolveRuleFromTitle(item.title, item.categoria);
    const calculated = computeAnchorDate(dates, rule.anchor, rule.offsetDays);
    return calculated ? { ...item, prazo: calculated } : item;
  });
}

export interface StageGateResult {
  allowed: boolean;
  requiresConfirmation: boolean;
  targetStatus: ProcessStatus;
  blockers: string[];
  warnings: string[];
}

const STAGE_RANK: Record<ProcessStatus, number> = {
  [ProcessStatus.ABERTO]: 1,
  [ProcessStatus.EM_ANALISE]: 2,
  [ProcessStatus.PRODUCAO]: 2,
  [ProcessStatus.DOCUMENTACAO]: 3,
  [ProcessStatus.DESEMBARACO_EXPORTACAO]: 4,
  [ProcessStatus.EMBARQUE]: 5,
  [ProcessStatus.TRANSITO]: 6,
  [ProcessStatus.DESEMBARACO]: 7,
  [ProcessStatus.ENTREGUE]: 8,
  [ProcessStatus.AGUARDANDO_RECEBIMENTO]: 9,
  [ProcessStatus.FINALIZADO]: 10,
  [ProcessStatus.CANCELADO]: 99,
};

export function validateStageTransition(
  proc: ExportProcess,
  nextStatus: ProcessStatus
): StageGateResult {
  const currentRank = STAGE_RANK[proc.status] ?? 0;
  const targetRank = STAGE_RANK[nextStatus] ?? 0;

  if (nextStatus === ProcessStatus.CANCELADO || targetRank <= currentRank) {
    return {
      allowed: true,
      requiresConfirmation: false,
      targetStatus: nextStatus,
      blockers: [],
      warnings: [],
    };
  }

  const warnings: string[] = [];
  const files = (proc.arquivos || []).filter((f) => !f.isSuperseded);
  const hasDue = Boolean(
    proc.dueNumero?.trim() ||
      files.some((f) => f.category === 'ADUANEIRO' || f.docType === 'DU-E' || Boolean(f.dueNumber))
  );
  const hasNfe = Boolean(
    proc.nfeNumero?.trim() ||
      proc.nfeChave?.trim() ||
      files.some((f) => f.category === 'FISCAL' || Boolean(f.nfeNumber))
  );
  const hasShipmentDoc = Boolean(
    proc.blNumero?.trim() ||
      files.some(
        (f) =>
          f.category === 'LOGISTICA' ||
          f.docType === 'Bill of Lading (B/L)' ||
          f.docType === 'AWB' ||
          f.docType === 'CRT / MIC-DTA' ||
          Boolean(f.blNumber)
      )
  );
  const hasInvoice = files.some(
    (f) =>
      f.docType === 'Commercial Invoice' ||
      f.docType === 'Proforma Invoice' ||
      f.category === 'DOCUMENTACAO'
  );

  if (targetRank >= STAGE_RANK[ProcessStatus.DESEMBARACO_EXPORTACAO]) {
    if (!hasNfe) warnings.push('Número ou XML/DANFE da NF-e ainda não informado.');
    if (!hasInvoice) warnings.push('Commercial Invoice ou documento comercial não anexado.');
  }

  if (targetRank >= STAGE_RANK[ProcessStatus.EMBARQUE]) {
    if (!hasDue) {
      warnings.push('Número da DU-E ou comprovante aduaneiro ainda não registrado.');
    } else if (proc.dueCanal === 'VERMELHO' || proc.dueCanal === 'CINZA') {
      warnings.push(
        `DU-E parametrizada em Canal ${proc.dueCanal} — confirme a liberação antes do embarque.`
      );
    }
    if (!hasShipmentDoc) {
      warnings.push('Conhecimento de embarque (BL / AWB / CRT) ainda não informado ou anexado.');
    }
  }

  if (nextStatus === ProcessStatus.FINALIZADO) {
    const unpaid = (proc.recebimento?.parcelas || []).filter((p) => !p.pago);
    if (unpaid.length > 0) {
      warnings.push(
        `Existem ${unpaid.length} parcela(s) em aberto no controle Financeiro & Câmbio.`
      );
    }
    const openChecklist = (proc.checklist || []).filter((c) => !c.completed);
    if (openChecklist.length > 0) {
      warnings.push(`Há ${openChecklist.length} tarefa(s) pendente(s) no checklist operacional.`);
    }
  }

  return {
    allowed: warnings.length === 0,
    requiresConfirmation: warnings.length > 0,
    targetStatus: nextStatus,
    blockers: [],
    warnings,
  };
}

export interface DemurrageStatusInfo {
  hasConfig: boolean;
  freeTimeDias: number;
  dataRetirada: string;
  dataLimite: string;
  remainingDays: number | null;
  expiredDays: number;
  isExpired: boolean;
  isNearExpiry: boolean;
  containerCount: number;
  estimatedCost: number;
  moeda: Currency;
}

export function parseFreeTimeDaysFromProcess(proc: Partial<ExportProcess>): number {
  if (proc.freeTimeDias !== undefined && Number(proc.freeTimeDias) > 0) {
    return Math.floor(Number(proc.freeTimeDias));
  }
  const match = String(proc.freeTime || '').match(/\d+/);
  if (match) {
    const parsed = parseInt(match[0], 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }
  return 0;
}

export function calculateDemurrageStatus(
  proc: Partial<ExportProcess>,
  todayIso: string = getOperationalTodayIso()
): DemurrageStatusInfo {
  const freeTimeDias = parseFreeTimeDaysFromProcess(proc);
  const dataRetirada = proc.dataRetiradaContainer || '';
  const moeda: Currency = proc.moedaDemurrage || 'USD';
  const custoDiario = Math.max(0, Number(proc.custoDiarioDemurrage) || 0);
  const explicitQty = proc.equipamentoQtd ? parseInt(proc.equipamentoQtd, 10) : 0;
  const containerCount = Math.max(
    1,
    Array.isArray(proc.containers) && proc.containers.length > 0
      ? proc.containers.length
      : Number.isFinite(explicitQty) && explicitQty > 0
      ? explicitQty
      : 1
  );

  if (!dataRetirada || freeTimeDias <= 0) {
    return {
      hasConfig: false,
      freeTimeDias,
      dataRetirada,
      dataLimite: '',
      remainingDays: null,
      expiredDays: 0,
      isExpired: false,
      isNearExpiry: false,
      containerCount,
      estimatedCost: 0,
      moeda,
    };
  }

  const dataLimite = addDaysToOperationalIso(dataRetirada, freeTimeDias);
  const remainingDays = diffOperationalCalendarDays(todayIso, dataLimite);
  const isExpired = remainingDays < 0;
  const expiredDays = isExpired ? Math.abs(remainingDays) : 0;
  const isNearExpiry = !isExpired && remainingDays <= 3;
  const estimatedCost = isExpired
    ? Math.round(expiredDays * custoDiario * containerCount * 100) / 100
    : 0;

  return {
    hasConfig: true,
    freeTimeDias,
    dataRetirada,
    dataLimite,
    remainingDays,
    expiredDays,
    isExpired,
    isNearExpiry,
    containerCount,
    estimatedCost,
    moeda,
  };
}

export interface ProcessMarginInfo {
  receitaFOB: number;
  custoMercadoria: number;
  custoLogistico: number;
  custoTotalReais: number;
  logisticsPctOfFob: number;
  netMarginValue: number;
  netMarginPct: number | null;
  currency: Currency;
  hasCosts: boolean;
}

export function calculateProcessMargin(
  proc: ExportProcess,
  displayCurrency?: Currency,
  rates: FxRatesSnapshot = DEFAULT_FX_RATES
): ProcessMarginInfo {
  const targetCurrency: Currency = displayCurrency || proc.moeda || 'USD';
  const sourceCostCurrency: Currency = proc.custosReais?.moeda || proc.moeda || 'USD';
  const receitaFOB = convertCurrency(proc.valorFOB || 0, proc.moeda || 'USD', targetCurrency, rates);

  const cr = proc.custosReais;
  const rawMerc = Math.max(0, Number(cr?.custoMercadoria) || 0);
  const rawLog =
    Math.max(0, Number(cr?.frete) || 0) +
    Math.max(0, Number(cr?.despachante) || 0) +
    Math.max(0, Number(cr?.armazenagem) || 0) +
    Math.max(0, Number(cr?.taxasPortuarias) || 0) +
    Math.max(0, Number(cr?.seguro) || 0) +
    Math.max(0, Number(cr?.outros) || 0);

  const custoMercadoria = convertCurrency(rawMerc, sourceCostCurrency, targetCurrency, rates);
  const custoLogistico = convertCurrency(rawLog, sourceCostCurrency, targetCurrency, rates);
  const custoTotalReais = Math.round((custoMercadoria + custoLogistico) * 100) / 100;
  const hasCosts = custoTotalReais > 0;

  const netMarginValue = Math.round((receitaFOB - custoTotalReais) * 100) / 100;
  const netMarginPct =
    hasCosts && receitaFOB > 0 ? Math.round((netMarginValue / receitaFOB) * 1000) / 10 : null;
  const logisticsPctOfFob =
    receitaFOB > 0 ? Math.round((custoLogistico / receitaFOB) * 1000) / 10 : 0;

  return {
    receitaFOB,
    custoMercadoria,
    custoLogistico,
    custoTotalReais,
    logisticsPctOfFob,
    netMarginValue,
    netMarginPct,
    currency: targetCurrency,
    hasCosts,
  };
}

export interface DigestAlertEntry {
  processId: string;
  cliente: string;
  kind: 'DEADLINE' | 'OVERDUE' | 'PAYMENT' | 'APPROVAL' | 'DEMURRAGE';
  summary: string;
  urgency: 'HIGH' | 'MEDIUM';
}

export interface DailyOperationalDigest {
  todayIso: string;
  expiringDeadlinesCount: number;
  overdueProcessesCount: number;
  overdueInstallmentsCount: number;
  overdueInstallmentsTotalUSD: number;
  pendingApprovalFilesCount: number;
  expiredDemurrageCount: number;
  items: DigestAlertEntry[];
}

export function buildDailyOperationalDigest(
  processes: ExportProcess[],
  rates: FxRatesSnapshot = DEFAULT_FX_RATES,
  todayIso: string = getOperationalTodayIso()
): DailyOperationalDigest {
  const twoDaysOut = addDaysToOperationalIso(todayIso, 2);
  let expiringDeadlinesCount = 0;
  let overdueProcessesCount = 0;
  let overdueInstallmentsCount = 0;
  let overdueInstallmentsTotalUSD = 0;
  let pendingApprovalFilesCount = 0;
  let expiredDemurrageCount = 0;
  const items: DigestAlertEntry[] = [];

  processes.forEach((p) => {
    if (p.status === ProcessStatus.CANCELADO) return;
    const isClosed = p.status === ProcessStatus.FINALIZADO;

    // 1. Deadlines in next 48h (active & not shipped)
    if (!isClosed && !p.dataEmbarqueEfetiva) {
      const datesToCheck: Array<{ label: string; iso?: string }> = [
        { label: 'Deadline Draft', iso: p.embarque || p.deadlineDraft },
        { label: 'Deadline Carga', iso: p.previsao || p.deadlineCarga },
        { label: 'ETD / Previsão Embarque', iso: p.etd || p.previsaoEmbarque },
      ];
      let hasNear = false;
      let hasOverdue = false;
      for (const d of datesToCheck) {
        if (!d.iso) continue;
        if (d.iso < todayIso) {
          hasOverdue = true;
        } else if (d.iso >= todayIso && d.iso <= twoDaysOut) {
          hasNear = true;
          items.push({
            processId: p.id,
            cliente: p.cliente,
            kind: 'DEADLINE',
            summary: `${d.label} em ${formatOperationalDateBR(d.iso)}`,
            urgency: d.iso === todayIso ? 'HIGH' : 'MEDIUM',
          });
        }
      }
      if (hasNear) expiringDeadlinesCount++;
      if (hasOverdue) {
        overdueProcessesCount++;
        items.push({
          processId: p.id,
          cliente: p.cliente,
          kind: 'OVERDUE',
          summary: `Prazo operacional vencido (${STATUS_CONFIGS[p.status]?.label || p.status})`,
          urgency: 'HIGH',
        });
      }
    }

    // 2. Overdue unpaid installments
    (p.recebimento?.parcelas || []).forEach((parc) => {
      if (!parc.pago && parc.dataVencimento && parc.dataVencimento < todayIso) {
        overdueInstallmentsCount++;
        const usdAmt =
          parc.valorUSDTitle ??
          convertCurrency(parc.valorMoedaOriginal || 0, p.moeda || 'USD', 'USD', rates);
        overdueInstallmentsTotalUSD += usdAmt;
        items.push({
          processId: p.id,
          cliente: p.cliente,
          kind: 'PAYMENT',
          summary: `Parcela #${parc.numeroParcela} vencida em ${formatOperationalDateBR(parc.dataVencimento)} ($ ${usdAmt.toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`,
          urgency: 'HIGH',
        });
      }
    });

    // 3. Files pending approval
    const pendingFiles = (p.arquivos || []).filter(
      (f) => !f.isSuperseded && (f.approvalStatus === 'PENDENTE' || f.approvalStatus === 'EM_ANALISE')
    );
    if (pendingFiles.length > 0 && !isClosed) {
      pendingApprovalFilesCount += pendingFiles.length;
      items.push({
        processId: p.id,
        cliente: p.cliente,
        kind: 'APPROVAL',
        summary: `${pendingFiles.length} documento(s) aguardando aprovação`,
        urgency: 'MEDIUM',
      });
    }

    // 4. Demurrage expired
    if (!isClosed) {
      const dem = calculateDemurrageStatus(p, todayIso);
      if (dem.isExpired) {
        expiredDemurrageCount++;
        items.push({
          processId: p.id,
          cliente: p.cliente,
          kind: 'DEMURRAGE',
          summary: `Free Time vencido há ${dem.expiredDays}d (estimado ${dem.moeda} ${dem.estimatedCost.toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`,
          urgency: 'HIGH',
        });
      }
    }
  });

  items.sort((a, b) => (a.urgency === b.urgency ? 0 : a.urgency === 'HIGH' ? -1 : 1));

  return {
    todayIso,
    expiringDeadlinesCount,
    overdueProcessesCount,
    overdueInstallmentsCount,
    overdueInstallmentsTotalUSD: Math.round(overdueInstallmentsTotalUSD * 100) / 100,
    pendingApprovalFilesCount,
    expiredDemurrageCount,
    items,
  };
}

export function buildDigestMailtoUrl(
  digest: DailyOperationalDigest,
  recipientEmail: string = ''
): string {
  const subject = `[EXPORT_FLOW] Resumo Operacional Comex — ${formatOperationalDateBR(digest.todayIso)}`;
  const lines: string[] = [
    `RESUMO OPERACIONAL DIÁRIO — ${formatOperationalDateBR(digest.todayIso)}`,
    '------------------------------------------------------------',
    `• Deadlines nos próximos 2 dias: ${digest.expiringDeadlinesCount}`,
    `• Processos com prazo vencido: ${digest.overdueProcessesCount}`,
    `• Parcelas de câmbio vencidas: ${digest.overdueInstallmentsCount} ($ ${digest.overdueInstallmentsTotalUSD.toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`,
    `• Documentos aguardando aprovação: ${digest.pendingApprovalFilesCount}`,
    `• Containers com Free Time vencido: ${digest.expiredDemurrageCount}`,
    '',
    'ITENS PRIORITÁRIOS:',
  ];

  digest.items.slice(0, 20).forEach((item) => {
    lines.push(`- [${item.processId}] ${item.cliente}: ${item.summary}`);
  });

  return `mailto:${encodeURIComponent(recipientEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
}
