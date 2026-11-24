import { 
  ExportProcess, 
  KPIStats, 
  ProcessFilter, 
  SortOption, 
  ProcessStatus, 
  FormValidationResult,
  TransportModal
} from '../../types/exportProcess';

export function calculateCIF(fob: number, frete: number, seguro: number): number {
  const safeFob = Math.max(0, Number(fob) || 0);
  const safeFrete = Math.max(0, Number(frete) || 0);
  const safeSeguro = Math.max(0, Number(seguro) || 0);
  return safeFob + safeFrete + safeSeguro;
}

export function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface ProcessAlertInfo {
  hasAlert: boolean;
  isShipmentOverdue: boolean;
  shipmentDate: string;
  shipmentDaysOverdue: number;
  overdueTasksCount: number;
  overdueTaskIds: string[];
  reasons: string[];
}

export function getProcessAlertInfo(
  p: ExportProcess,
  todayStr: string = getLocalTodayIso()
): ProcessAlertInfo {
  const shipmentDate = p.embarque || p.previsao || '';
  const isClosed =
    p.status === ProcessStatus.FINALIZADO || p.status === ProcessStatus.CANCELADO;

  if (isClosed) {
    return {
      hasAlert: false,
      isShipmentOverdue: false,
      shipmentDate,
      shipmentDaysOverdue: 0,
      overdueTasksCount: 0,
      overdueTaskIds: [],
      reasons: [],
    };
  }

  const isShipmentOverdue = Boolean(shipmentDate && shipmentDate < todayStr);
  let shipmentDaysOverdue = 0;
  if (isShipmentOverdue) {
    const shipTs = new Date(`${shipmentDate}T00:00:00`).getTime();
    const todayTs = new Date(`${todayStr}T00:00:00`).getTime();
    shipmentDaysOverdue = Math.max(1, Math.round((todayTs - shipTs) / 86400000));
  }

  const overdueTasks = (p.checklist || []).filter(
    (t) => !t.completed && Boolean(t.prazo && t.prazo < todayStr)
  );
  const overdueTaskIds = overdueTasks.map((t) => t.id);

  const reasons: string[] = [];
  if (isShipmentOverdue) {
    reasons.push(
      shipmentDaysOverdue === 1
        ? 'Embarque previsto vencido há 1 dia'
        : `Embarque previsto vencido há ${shipmentDaysOverdue} dias`
    );
  }
  if (overdueTasks.length > 0) {
    reasons.push(
      overdueTasks.length === 1
        ? '1 tarefa de checklist vencida'
        : `${overdueTasks.length} tarefas de checklist vencidas`
    );
  }

  return {
    hasAlert: isShipmentOverdue || overdueTasks.length > 0,
    isShipmentOverdue,
    shipmentDate,
    shipmentDaysOverdue,
    overdueTasksCount: overdueTasks.length,
    overdueTaskIds,
    reasons,
  };
}

export function getDeadlineTimestamp(dateStr?: string, timeStr?: string): number {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return Number.POSITIVE_INFINITY;
  const normalizedTime = timeStr && /^\d{2}:\d{2}$/.test(timeStr) ? timeStr : '23:59';
  const ts = new Date(`${dateStr}T${normalizedTime}:00`).getTime();
  return Number.isNaN(ts) ? Number.POSITIVE_INFINITY : ts;
}

export function getEarliestDeadlineTimestamp(p: ExportProcess): number {
  const draftTs = getDeadlineTimestamp(p.embarque, p.horaEmbarque);
  const cargaTs = getDeadlineTimestamp(p.previsao, p.horaPrevisao);
  return Math.min(draftTs, cargaTs);
}

export function calculateKPIs(processes: ExportProcess[]): KPIStats {
  const totalProcessos = processes.length;
  const todayStr = new Date().toISOString().split('T')[0];

  let valorFOBTotal = 0;
  let valorCIFTotal = 0;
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
    // Totals
    if (p.status !== ProcessStatus.CANCELADO) {
      valorFOBTotal += p.valorFOB || 0;
      valorCIFTotal += p.valorCIF || 0;
    }

    // Counts by status
    if (p.status === ProcessStatus.FINALIZADO) {
      concluidos++;
      // Calculate lead time
      if (p.abertura && p.conclusao) {
        const start = new Date(p.abertura).getTime();
        const end = new Date(p.conclusao).getTime();
        const diffDays = Math.max(1, Math.round((end - start) / (1000 * 3600 * 24)));
        totalLeadTimeDays += diffDays;
        leadTimeCount++;
      }
    } else if (p.status === ProcessStatus.CANCELADO) {
      cancelados++;
    } else {
      // Check for delays: if estimated completion or shipment date is past today
      if (p.previsao && p.previsao < todayStr) {
        emAtraso++;
      }
    }

    // Clients & Countries
    if (p.cliente) {
      activeClientsSet.add(p.cliente.trim());
      const cName = p.cliente.trim();
      if (!clientFobMap[cName]) {
        clientFobMap[cName] = { totalFOB: 0, count: 0 };
      }
      clientFobMap[cName].totalFOB += p.valorFOB || 0;
      clientFobMap[cName].count += 1;
    }

    if (p.paisDestino) {
      activeCountriesSet.add(p.paisDestino.trim());
      const country = p.paisDestino.trim();
      if (!countryFobMap[country]) {
        countryFobMap[country] = { totalFOB: 0, count: 0 };
      }
      countryFobMap[country].totalFOB += p.valorFOB || 0;
      countryFobMap[country].count += 1;
    }

    // Modals
    if (p.modal && modalCountMap[p.modal] !== undefined) {
      modalCountMap[p.modal] += 1;
    }

    // Monthly Trends
    if (p.abertura) {
      const dateObj = new Date(p.abertura);
      if (!isNaN(dateObj.getTime())) {
        const monthKey = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}`;
        if (!monthMap[monthKey]) {
          monthMap[monthKey] = { valueFOB: 0, count: 0 };
        }
        monthMap[monthKey].valueFOB += p.valorFOB || 0;
        monthMap[monthKey].count += 1;
      }
    }
  });

  const processosAtivos = totalProcessos - concluidos - cancelados;
  const tempoMedioDias = leadTimeCount > 0 ? Math.round(totalLeadTimeDays / leadTimeCount) : 18;
  const ticketMedioFOB = totalProcessos > 0 ? Math.round(valorFOBTotal / Math.max(1, totalProcessos - cancelados)) : 0;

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
        valueFOB: data.valueFOB,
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
    valorFOBTotal,
    valorCIFTotal,
    tempoMedioDias,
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

  // 1. Text search
  if (filter.search.trim()) {
    const q = filter.search.toLowerCase().trim();
    result = result.filter(
      (p) =>
        p.id.toLowerCase().includes(q) ||
        p.cliente.toLowerCase().includes(q) ||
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
    result = result.filter((p) => p.paisDestino === filter.pais);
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

  // 8. Date Range
  if (filter.dateFrom) {
    result = result.filter((p) => p.abertura >= filter.dateFrom);
  }
  if (filter.dateTo) {
    result = result.filter((p) => p.abertura <= filter.dateTo);
  }

  // 9. Deadline Filter (Draft / Carga)
  if (filter.deadlineFilter && filter.deadlineFilter !== 'ALL') {
    const todayStr = new Date().toISOString().split('T')[0];
    const next7Date = new Date();
    next7Date.setDate(next7Date.getDate() + 7);
    const next7Str = next7Date.toISOString().split('T')[0];

    if (filter.deadlineFilter === 'COM_PRAZO') {
      result = result.filter((p) => Boolean(p.embarque || p.previsao));
    } else if (filter.deadlineFilter === 'SEM_PRAZO') {
      result = result.filter((p) => !p.embarque && !p.previsao);
    } else if (filter.deadlineFilter === 'ATRASADOS') {
      result = result.filter((p) => {
        if (p.status === ProcessStatus.FINALIZADO || p.status === ProcessStatus.CANCELADO) {
          return false;
        }
        return Boolean(
          (p.embarque && p.embarque < todayStr) || (p.previsao && p.previsao < todayStr)
        );
      });
    } else if (filter.deadlineFilter === 'PROXIMOS_7D') {
      result = result.filter((p) => {
        if (p.status === ProcessStatus.FINALIZADO || p.status === ProcessStatus.CANCELADO) {
          return false;
        }
        const draftIn7 = Boolean(p.embarque && p.embarque >= todayStr && p.embarque <= next7Str);
        const cargaIn7 = Boolean(p.previsao && p.previsao >= todayStr && p.previsao <= next7Str);
        return draftIn7 || cargaIn7;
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
        return new Date(b.abertura || 0).getTime() - new Date(a.abertura || 0).getTime();
      });
      break;
    case 'deadline_draft':
      result.sort((a, b) => {
        const diff =
          getDeadlineTimestamp(a.embarque, a.horaEmbarque) -
          getDeadlineTimestamp(b.embarque, b.horaEmbarque);
        if (diff !== 0) return diff;
        return new Date(b.abertura || 0).getTime() - new Date(a.abertura || 0).getTime();
      });
      break;
    case 'deadline_carga':
      result.sort((a, b) => {
        const diff =
          getDeadlineTimestamp(a.previsao, a.horaPrevisao) -
          getDeadlineTimestamp(b.previsao, b.horaPrevisao);
        if (diff !== 0) return diff;
        return new Date(b.abertura || 0).getTime() - new Date(a.abertura || 0).getTime();
      });
      break;
    case 'recente':
      result.sort((a, b) => new Date(b.abertura).getTime() - new Date(a.abertura).getTime());
      break;
    case 'antigo':
      result.sort((a, b) => new Date(a.abertura).getTime() - new Date(b.abertura).getTime());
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

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
