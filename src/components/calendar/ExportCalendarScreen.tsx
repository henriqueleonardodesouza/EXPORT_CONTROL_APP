import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  CalendarDays,
  CalendarRange,
  Clock,
  ChevronLeft,
  ChevronRight,
  Search,
  Filter,
  Ship,
  Plane,
  Truck,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Layers,
  Archive,
  ArrowUpRight,
  User as UserIcon,
  MapPin,
  X,
} from 'lucide-react';
import { ExportProcess, ProcessStatus, STATUS_CONFIGS } from '../../types/exportProcess';
import { getLocalTodayIso } from '../../domain/usecases/exportUseCases';
import { addDaysToOperationalIso, diffOperationalCalendarDays } from '../../utils/dateUtils';

export type CalendarViewMode = 'month' | 'week' | 'day';

export type CalendarColorCategory =
  | 'PREVISAO_EMBARQUE'
  | 'EMBARQUE_CONFIRMADO'
  | 'PRAZO_PROXIMO'
  | 'PRAZO_VENCIDO'
  | 'ATIVIDADE_INTERNA'
  | 'PROCESSO_FINALIZADO';

export type CalendarEventGroupFilter =
  | 'ALL'
  | 'EMBARQUES'
  | 'DEADLINES'
  | 'INTERNAS'
  | 'CHECKLIST';

export interface CalendarEventItem {
  id: string;
  processId: string;
  process: ExportProcess;
  date: string; // YYYY-MM-DD
  time?: string;
  eventGroup: Exclude<CalendarEventGroupFilter, 'ALL'>;
  eventTypeLabel: string;
  detailLabel: string;
  category: CalendarColorCategory;
  isForecastWithConfirmed?: boolean;
}

interface ExportCalendarScreenProps {
  processes: ExportProcess[];
  onViewProcess: (processId: string) => void;
}

interface CategoryStyleMeta {
  key: CalendarColorCategory;
  label: string;
  shortLabel: string;
  description: string;
  dotClass: string;
  cardClass: string;
  badgeClass: string;
  ringClass: string;
}

const CATEGORY_META: Record<CalendarColorCategory, CategoryStyleMeta> = {
  PREVISAO_EMBARQUE: {
    key: 'PREVISAO_EMBARQUE',
    label: 'Previsão de embarque',
    shortLabel: 'Prev. Embarque',
    description: 'Data planejada para embarque (preservada mesmo após confirmação efetiva)',
    dotClass: 'bg-sky-400',
    cardClass:
      'bg-sky-950/60 border-sky-500/45 text-sky-100 hover:border-sky-400 hover:bg-sky-950/90',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    ringClass: 'ring-sky-400/50',
  },
  EMBARQUE_CONFIRMADO: {
    key: 'EMBARQUE_CONFIRMADO',
    label: 'Embarque confirmado',
    shortLabel: 'Confirmado',
    description: 'Data efetiva realizada do embarque da carga',
    dotClass: 'bg-emerald-400',
    cardClass:
      'bg-emerald-950/60 border-emerald-500/50 text-emerald-100 hover:border-emerald-400 hover:bg-emerald-950/90',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    ringClass: 'ring-emerald-400/50',
  },
  PRAZO_PROXIMO: {
    key: 'PRAZO_PROXIMO',
    label: 'Prazo próximo',
    shortLabel: 'Prazo Próximo',
    description: 'Vencimento hoje ou nos próximos 5 dias',
    dotClass: 'bg-amber-400',
    cardClass:
      'bg-amber-950/60 border-amber-500/50 text-amber-100 hover:border-amber-400 hover:bg-amber-950/90',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    ringClass: 'ring-amber-400/50',
  },
  PRAZO_VENCIDO: {
    key: 'PRAZO_VENCIDO',
    label: 'Prazo vencido',
    shortLabel: 'Vencido',
    description: 'Prazo ultrapassado sem conclusão ou confirmação',
    dotClass: 'bg-rose-500',
    cardClass:
      'bg-rose-950/65 border-rose-500/60 text-rose-100 hover:border-rose-400 hover:bg-rose-950/95',
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/50',
    ringClass: 'ring-rose-500/50',
  },
  ATIVIDADE_INTERNA: {
    key: 'ATIVIDADE_INTERNA',
    label: 'Atividade interna',
    shortLabel: 'Atividade Interna',
    description: 'Abertura, produção, aprovação, instrução ou tarefa interna do checklist',
    dotClass: 'bg-purple-400',
    cardClass:
      'bg-purple-950/60 border-purple-500/45 text-purple-100 hover:border-purple-400 hover:bg-purple-950/90',
    badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    ringClass: 'ring-purple-400/50',
  },
  PROCESSO_FINALIZADO: {
    key: 'PROCESSO_FINALIZADO',
    label: 'Processo finalizado',
    shortLabel: 'Finalizado',
    description: 'Marcos e registros de processos concluídos ou cancelados',
    dotClass: 'bg-zinc-400',
    cardClass:
      'bg-zinc-900/90 border-zinc-700 text-zinc-300 hover:border-zinc-500 hover:bg-zinc-800/90',
    badgeClass: 'bg-zinc-800 text-zinc-300 border-zinc-600',
    ringClass: 'ring-zinc-500/50',
  },
};

const LEGEND_ORDER: CalendarColorCategory[] = [
  'PREVISAO_EMBARQUE',
  'EMBARQUE_CONFIRMADO',
  'PRAZO_PROXIMO',
  'PRAZO_VENCIDO',
  'ATIVIDADE_INTERNA',
  'PROCESSO_FINALIZADO',
];

const CATEGORY_PRIORITY: Record<CalendarColorCategory, number> = {
  PRAZO_VENCIDO: 0,
  EMBARQUE_CONFIRMADO: 1,
  PRAZO_PROXIMO: 2,
  PREVISAO_EMBARQUE: 3,
  ATIVIDADE_INTERNA: 4,
  PROCESSO_FINALIZADO: 5,
};

const WEEKDAY_SHORT = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];

const MONTHS_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const WEEKDAYS_LONG_PT = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

function toIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseIsoDateLocal(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

function formatIsoToBR(iso?: string): string {
  if (!iso) return '—';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function diffDaysIso(targetIso: string, baseIso: string): number {
  return diffOperationalCalendarDays(baseIso, targetIso);
}

function addDaysIso(iso: string, delta: number): string {
  return addDaysToOperationalIso(iso, delta);
}

function getWeekStartIso(iso: string): string {
  const d = parseIsoDateLocal(iso);
  const day = d.getUTCDay(); // 0 = Sunday
  return addDaysToOperationalIso(iso, -day);
}

function isValidIsoDate(val?: string): val is string {
  return Boolean(val && /^\d{4}-\d{2}-\d{2}$/.test(val));
}

function classifyDeadline(
  date: string,
  todayStr: string,
  isDoneOrFulfilled: boolean,
  defaultFutureCategory: CalendarColorCategory
): CalendarColorCategory {
  if (isDoneOrFulfilled) {
    return defaultFutureCategory;
  }
  const diff = diffDaysIso(date, todayStr);
  if (diff < 0) return 'PRAZO_VENCIDO';
  if (diff <= 5) return 'PRAZO_PROXIMO';
  return defaultFutureCategory;
}

function buildCalendarEvents(
  processes: ExportProcess[],
  todayStr: string
): CalendarEventItem[] {
  const events: CalendarEventItem[] = [];

  for (const proc of processes) {
    const isClosed =
      proc.status === ProcessStatus.FINALIZADO || proc.status === ProcessStatus.CANCELADO;
    const hasConfirmedShipment = isValidIsoDate(proc.dataEmbarqueEfetiva);

    // 1. Abertura
    if (isValidIsoDate(proc.abertura)) {
      events.push({
        id: `${proc.id}::abertura::${proc.abertura}`,
        processId: proc.id,
        process: proc,
        date: proc.abertura,
        time: proc.horaAbertura,
        eventGroup: 'INTERNAS',
        eventTypeLabel: 'Abertura',
        detailLabel: `Abertura do processo ${proc.id}`,
        category: isClosed ? 'PROCESSO_FINALIZADO' : 'ATIVIDADE_INTERNA',
      });
    }

    // 2. Produção
    if (isValidIsoDate(proc.dataProducao)) {
      events.push({
        id: `${proc.id}::producao::${proc.dataProducao}`,
        processId: proc.id,
        process: proc,
        date: proc.dataProducao,
        eventGroup: 'INTERNAS',
        eventTypeLabel: 'Produção',
        detailLabel: `Previsão / Marco de Produção`,
        category: isClosed ? 'PROCESSO_FINALIZADO' : 'ATIVIDADE_INTERNA',
      });
    }

    // 3. Aprovação
    if (isValidIsoDate(proc.dataAprovacao)) {
      events.push({
        id: `${proc.id}::aprovacao::${proc.dataAprovacao}`,
        processId: proc.id,
        process: proc,
        date: proc.dataAprovacao,
        eventGroup: 'INTERNAS',
        eventTypeLabel: 'Aprovação',
        detailLabel: `Data de Aprovação`,
        category: isClosed ? 'PROCESSO_FINALIZADO' : 'ATIVIDADE_INTERNA',
      });
    }

    // 4. Instrução
    if (isValidIsoDate(proc.dataInstrucao)) {
      events.push({
        id: `${proc.id}::instrucao::${proc.dataInstrucao}`,
        processId: proc.id,
        process: proc,
        date: proc.dataInstrucao,
        eventGroup: 'INTERNAS',
        eventTypeLabel: 'Instrução',
        detailLabel: `Data da Instrução de Embarque`,
        category: isClosed ? 'PROCESSO_FINALIZADO' : 'ATIVIDADE_INTERNA',
      });
    }

    // 5. Deadline de Draft
    const draftDate = proc.deadlineDraft || proc.embarque;
    if (isValidIsoDate(draftDate)) {
      const fulfilledByStage =
        isClosed ||
        hasConfirmedShipment ||
        proc.status === ProcessStatus.TRANSITO ||
        proc.status === ProcessStatus.DESEMBARACO;
      events.push({
        id: `${proc.id}::draft::${draftDate}`,
        processId: proc.id,
        process: proc,
        date: draftDate,
        time: proc.horaEmbarque,
        eventGroup: 'DEADLINES',
        eventTypeLabel: 'Deadline Draft',
        detailLabel: `Prazo limite envio do Draft`,
        category: isClosed
          ? 'PROCESSO_FINALIZADO'
          : classifyDeadline(draftDate, todayStr, fulfilledByStage, 'PREVISAO_EMBARQUE'),
      });
    }

    // 6. Deadline de Carga
    const cargaDate = proc.deadlineCarga || proc.previsao;
    if (isValidIsoDate(cargaDate)) {
      const fulfilledByStage =
        isClosed ||
        hasConfirmedShipment ||
        proc.status === ProcessStatus.TRANSITO ||
        proc.status === ProcessStatus.DESEMBARACO;
      events.push({
        id: `${proc.id}::carga::${cargaDate}`,
        processId: proc.id,
        process: proc,
        date: cargaDate,
        time: proc.horaPrevisao,
        eventGroup: 'DEADLINES',
        eventTypeLabel: 'Deadline Carga',
        detailLabel: `Prazo limite entrega da carga / gate`,
        category: isClosed
          ? 'PROCESSO_FINALIZADO'
          : classifyDeadline(cargaDate, todayStr, fulfilledByStage, 'PREVISAO_EMBARQUE'),
      });
    }

    // 7. Previsão de Embarque (preservada separadamente mesmo após confirmação efetiva)
    if (isValidIsoDate(proc.previsaoEmbarque)) {
      events.push({
        id: `${proc.id}::prev_embarque::${proc.previsaoEmbarque}`,
        processId: proc.id,
        process: proc,
        date: proc.previsaoEmbarque,
        eventGroup: 'EMBARQUES',
        eventTypeLabel: hasConfirmedShipment
          ? 'Prev. Embarque (Original)'
          : 'Previsão de Embarque',
        detailLabel: hasConfirmedShipment
          ? `Previsão planejada preservada (efetivo em ${formatIsoToBR(proc.dataEmbarqueEfetiva)})`
          : `Embarque previsto • ${proc.portoOrigem || 'Origem'} → ${proc.portoDestino || proc.paisDestino}`,
        category: isClosed
          ? 'PROCESSO_FINALIZADO'
          : classifyDeadline(proc.previsaoEmbarque, todayStr, hasConfirmedShipment, 'PREVISAO_EMBARQUE'),
        isForecastWithConfirmed: hasConfirmedShipment,
      });
    }

    // 8. Embarque Confirmado (Data Efetiva) — independente da previsão
    if (hasConfirmedShipment && proc.dataEmbarqueEfetiva) {
      events.push({
        id: `${proc.id}::embarque_efetivo::${proc.dataEmbarqueEfetiva}`,
        processId: proc.id,
        process: proc,
        date: proc.dataEmbarqueEfetiva,
        time: proc.horaEmbarqueEfetiva,
        eventGroup: 'EMBARQUES',
        eventTypeLabel: 'Embarque Confirmado',
        detailLabel: isValidIsoDate(proc.previsaoEmbarque)
          ? `Embarque efetivo realizado (previsão original: ${formatIsoToBR(proc.previsaoEmbarque)})`
          : `Embarque efetivo confirmado • ${proc.portoOrigem || 'Origem'}`,
        category: isClosed ? 'PROCESSO_FINALIZADO' : 'EMBARQUE_CONFIRMADO',
      });
    }

    // 9. Conclusão (quando finalizado)
    if (isValidIsoDate(proc.conclusao)) {
      events.push({
        id: `${proc.id}::conclusao::${proc.conclusao}`,
        processId: proc.id,
        process: proc,
        date: proc.conclusao,
        eventGroup: 'INTERNAS',
        eventTypeLabel: 'Conclusão',
        detailLabel: `Processo encerrado`,
        category: 'PROCESSO_FINALIZADO',
      });
    }

    // 10. Checklist items com prazo definido
    for (const item of proc.checklist || []) {
      if (!isValidIsoDate(item.prazo)) continue;
      const category: CalendarColorCategory = isClosed
        ? 'PROCESSO_FINALIZADO'
        : item.completed
        ? 'ATIVIDADE_INTERNA'
        : classifyDeadline(item.prazo, todayStr, false, 'ATIVIDADE_INTERNA');

      events.push({
        id: `${proc.id}::task::${item.id}`,
        processId: proc.id,
        process: proc,
        date: item.prazo,
        eventGroup: 'CHECKLIST',
        eventTypeLabel: item.completed ? `Tarefa Concluída` : `Tarefa Checklist`,
        detailLabel: `${item.title}${item.responsavel ? ` • ${item.responsavel}` : ''}`,
        category,
      });
    }
  }

  events.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    const pDiff = CATEGORY_PRIORITY[a.category] - CATEGORY_PRIORITY[b.category];
    if (pDiff !== 0) return pDiff;
    return a.processId.localeCompare(b.processId);
  });

  return events;
}

export const ExportCalendarScreen: React.FC<ExportCalendarScreenProps> = ({
  processes,
  onViewProcess,
}) => {
  const todayStr = useMemo(() => getLocalTodayIso(), []);
  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [cursorDate, setCursorDate] = useState<string>(todayStr);

  // Filters
  const [searchText, setSearchText] = useState('');
  const [responsibleFilter, setResponsibleFilter] = useState<string>('ALL');
  const [groupFilter, setGroupFilter] = useState<CalendarEventGroupFilter>('ALL');
  const [activeCategoryFilter, setActiveCategoryFilter] =
    useState<CalendarColorCategory | 'ALL'>('ALL');

  const allEvents = useMemo(() => buildCalendarEvents(processes, todayStr), [processes, todayStr]);

  const responsibleOptions = useMemo(() => {
    const set = new Set<string>();
    processes.forEach((p) => {
      if (p.responsavel) set.add(p.responsavel);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [processes]);

  // Base filtered events (before legend category filter so legend counters stay accurate)
  const baseFilteredEvents = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return allEvents.filter((ev) => {
      if (responsibleFilter !== 'ALL' && ev.process.responsavel !== responsibleFilter) {
        return false;
      }
      if (groupFilter !== 'ALL' && ev.eventGroup !== groupFilter) {
        return false;
      }
      if (q) {
        const hay = [
          ev.processId,
          ev.process.cliente,
          ev.process.paisDestino,
          ev.process.produto,
          ev.process.responsavel,
          ev.eventTypeLabel,
          ev.detailLabel,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allEvents, searchText, responsibleFilter, groupFilter]);

  const categoryCounts = useMemo(() => {
    const counts: Record<CalendarColorCategory, number> = {
      PREVISAO_EMBARQUE: 0,
      EMBARQUE_CONFIRMADO: 0,
      PRAZO_PROXIMO: 0,
      PRAZO_VENCIDO: 0,
      ATIVIDADE_INTERNA: 0,
      PROCESSO_FINALIZADO: 0,
    };
    baseFilteredEvents.forEach((ev) => {
      counts[ev.category] += 1;
    });
    return counts;
  }, [baseFilteredEvents]);

  const visibleEvents = useMemo(() => {
    if (activeCategoryFilter === 'ALL') return baseFilteredEvents;
    return baseFilteredEvents.filter((ev) => ev.category === activeCategoryFilter);
  }, [baseFilteredEvents, activeCategoryFilter]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>();
    for (const ev of visibleEvents) {
      const arr = map.get(ev.date);
      if (arr) {
        arr.push(ev);
      } else {
        map.set(ev.date, [ev]);
      }
    }
    return map;
  }, [visibleEvents]);

  // Month grid cells (42 cells = 6 weeks x 7 days)
  const monthGridDays = useMemo(() => {
    const ref = parseIsoDateLocal(cursorDate);
    const year = ref.getUTCFullYear();
    const month = ref.getUTCMonth();
    const firstOfMonth = new Date(Date.UTC(year, month, 1));
    const startOffset = firstOfMonth.getUTCDay(); // 0 = Sun
    const gridStart = new Date(Date.UTC(year, month, 1 - startOffset));

    const cells: Array<{ iso: string; day: number; isCurrentMonth: boolean }> = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(Date.UTC(gridStart.getUTCFullYear(), gridStart.getUTCMonth(), gridStart.getUTCDate() + i));
      cells.push({
        iso: toIsoDate(d),
        day: d.getUTCDate(),
        isCurrentMonth: d.getUTCMonth() === month && d.getUTCFullYear() === year,
      });
    }
    return cells;
  }, [cursorDate]);

  // Week grid days (7 days starting Sunday)
  const weekDays = useMemo(() => {
    const startIso = getWeekStartIso(cursorDate);
    return Array.from({ length: 7 }, (_, i) => {
      const iso = addDaysIso(startIso, i);
      const d = parseIsoDateLocal(iso);
      return {
        iso,
        day: d.getUTCDate(),
        monthShort: MONTHS_PT[d.getUTCMonth()].slice(0, 3),
        weekday: WEEKDAY_SHORT[d.getUTCDay()],
        weekdayLong: WEEKDAYS_LONG_PT[d.getUTCDay()],
      };
    });
  }, [cursorDate]);

  // Day agenda events
  const selectedDayEvents = useMemo(
    () => eventsByDate.get(cursorDate) || [],
    [eventsByDate, cursorDate]
  );

  // Quick upcoming & overdue spotlight list for Daily view sidebar
  const upcomingSpotlight = useMemo(() => {
    const next14 = addDaysIso(todayStr, 14);
    return visibleEvents
      .filter((ev) => ev.category === 'PRAZO_VENCIDO' || (ev.date >= todayStr && ev.date <= next14))
      .slice(0, 12);
  }, [visibleEvents, todayStr]);

  const handleNavigatePrev = () => {
    const d = parseIsoDateLocal(cursorDate);
    if (viewMode === 'month') {
      d.setMonth(d.getMonth() - 1);
      d.setDate(1);
      setCursorDate(toIsoDate(d));
    } else if (viewMode === 'week') {
      setCursorDate(addDaysIso(cursorDate, -7));
    } else {
      setCursorDate(addDaysIso(cursorDate, -1));
    }
  };

  const handleNavigateNext = () => {
    const d = parseIsoDateLocal(cursorDate);
    if (viewMode === 'month') {
      d.setMonth(d.getMonth() + 1);
      d.setDate(1);
      setCursorDate(toIsoDate(d));
    } else if (viewMode === 'week') {
      setCursorDate(addDaysIso(cursorDate, 7));
    } else {
      setCursorDate(addDaysIso(cursorDate, 1));
    }
  };

  const handleJumpToday = () => {
    setCursorDate(todayStr);
  };

  const openDayAgenda = (iso: string) => {
    setCursorDate(iso);
    setViewMode('day');
  };

  const periodHeading = useMemo(() => {
    const d = parseIsoDateLocal(cursorDate);
    if (viewMode === 'month') {
      return `${MONTHS_PT[d.getMonth()]} ${d.getFullYear()}`;
    }
    if (viewMode === 'week') {
      const first = weekDays[0];
      const last = weekDays[6];
      return `${String(first.day).padStart(2, '0')} ${first.monthShort} – ${String(last.day).padStart(
        2,
        '0'
      )} ${last.monthShort} ${parseIsoDateLocal(last.iso).getFullYear()}`;
    }
    return `${WEEKDAYS_LONG_PT[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')} de ${
      MONTHS_PT[d.getMonth()]
    } de ${d.getFullYear()}`;
  }, [cursorDate, viewMode, weekDays]);

  const getModalIcon = (modal: string) => {
    if (modal === 'AERO') return <Plane className="w-3.5 h-3.5 shrink-0" />;
    if (modal === 'RODOVIARIO') return <Truck className="w-3.5 h-3.5 shrink-0" />;
    return <Ship className="w-3.5 h-3.5 shrink-0" />;
  };

  const hasActiveFilters =
    Boolean(searchText.trim()) ||
    responsibleFilter !== 'ALL' ||
    groupFilter !== 'ALL' ||
    activeCategoryFilter !== 'ALL';

  const clearAllFilters = () => {
    setSearchText('');
    setResponsibleFilter('ALL');
    setGroupFilter('ALL');
    setActiveCategoryFilter('ALL');
  };

  return (
    <div className="space-y-5 animate-fadeIn pb-10">
      {/* Top Toolbar & Calendar Controls */}
      <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 sm:p-5 shadow-md space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          {/* Date Navigator */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center space-x-1.5">
              <button
                type="button"
                onClick={handleNavigatePrev}
                className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-yellow-400 hover:border-zinc-700 transition-colors cursor-pointer"
                title="Período anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNavigateNext}
                className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-yellow-400 hover:border-zinc-700 transition-colors cursor-pointer"
                title="Próximo período"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <h2 className="text-lg sm:text-xl font-black text-white tracking-tight min-w-[200px]">
              {periodHeading}
            </h2>

            <button
              type="button"
              onClick={handleJumpToday}
              className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center space-x-1.5 transition-colors cursor-pointer ${
                cursorDate === todayStr
                  ? 'bg-yellow-400/15 border-yellow-400/50 text-yellow-300'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-200 hover:border-yellow-400/60 hover:text-yellow-300'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>Hoje</span>
            </button>

            <input
              type="date"
              value={cursorDate}
              onChange={(e) => {
                if (e.target.value) setCursorDate(e.target.value);
              }}
              aria-label="Ir para data"
              className="px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-200 focus:outline-none focus:border-yellow-400 cursor-pointer"
            />
          </div>

          {/* 3-View Switcher (Mensal / Semanal / Agenda Diária) */}
          <div className="flex items-center bg-zinc-900 p-1 rounded-xl border border-zinc-800 self-start xl:self-auto">
            {(
              [
                { id: 'month', label: 'Calendário Mensal', icon: CalendarDays },
                { id: 'week', label: 'Calendário Semanal', icon: CalendarRange },
                { id: 'day', label: 'Agenda Diária', icon: Clock },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = viewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewMode(tab.id)}
                  className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-yellow-400 text-black font-black shadow-xs'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Filters Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 pt-2 border-t border-zinc-800/80">
          <div className="lg:col-span-5 relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Buscar processo, cliente, país, produto ou atividade..."
              className="w-full pl-9 pr-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-yellow-400"
            />
          </div>

          <div className="lg:col-span-3">
            <select
              value={responsibleFilter}
              onChange={(e) => setResponsibleFilter(e.target.value)}
              className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-bold text-zinc-200 focus:outline-none focus:border-yellow-400 cursor-pointer"
            >
              <option value="ALL">Todos os Responsáveis</option>
              {responsibleOptions.map((resp) => (
                <option key={resp} value={resp}>
                  Resp.: {resp}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value as CalendarEventGroupFilter)}
              className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-bold text-zinc-200 focus:outline-none focus:border-yellow-400 cursor-pointer"
            >
              <option value="ALL">Todos os Marcos & Datas</option>
              <option value="EMBARQUES">Embarques (Previsto / Confirmado)</option>
              <option value="DEADLINES">Deadlines (Draft / Carga)</option>
              <option value="INTERNAS">Marcos (Abertura / Prod. / Aprov. / Instr.)</option>
              <option value="CHECKLIST">Prazos do Checklist</option>
            </select>
          </div>

          <div className="lg:col-span-1 flex items-center justify-end">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearAllFilters}
                className="w-full px-2.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-bold text-zinc-300 hover:text-white hover:border-zinc-500 flex items-center justify-center space-x-1 cursor-pointer"
                title="Limpar filtros"
              >
                <X className="w-3.5 h-3.5" />
                <span>Limpar</span>
              </button>
            ) : (
              <div className="text-[11px] font-bold text-zinc-500 tabular-nums px-1">
                {visibleEvents.length} itens
              </div>
            )}
          </div>
        </div>

        {/* Visual Legend (Interactive Filter Pills) */}
        <div className="pt-2 border-t border-zinc-800/80 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mr-1 flex items-center space-x-1">
            <Filter className="w-3 h-3" />
            <span>Legenda:</span>
          </span>
          {LEGEND_ORDER.map((catKey) => {
            const meta = CATEGORY_META[catKey];
            const count = categoryCounts[catKey];
            const isSelected = activeCategoryFilter === catKey;
            return (
              <button
                key={catKey}
                type="button"
                onClick={() =>
                  setActiveCategoryFilter((prev) => (prev === catKey ? 'ALL' : catKey))
                }
                title={meta.description}
                className={`inline-flex items-center space-x-2 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                  isSelected
                    ? `${meta.badgeClass} ring-2 ${meta.ringClass}`
                    : activeCategoryFilter === 'ALL'
                    ? 'bg-zinc-900/90 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    : 'bg-zinc-950 border-zinc-800/70 text-zinc-500 opacity-60 hover:opacity-100'
                }`}
              >
                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${meta.dotClass}`} />
                <span>{meta.label}</span>
                <span className="text-[10px] font-black tabular-nums opacity-80">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* VIEW 1: CALENDÁRIO MENSAL */}
      {viewMode === 'month' && (
        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden shadow-lg">
          {/* Weekday Headers */}
          <div className="grid grid-cols-7 bg-black border-b border-zinc-800">
            {WEEKDAY_SHORT.map((dayName) => (
              <div
                key={dayName}
                className="py-2.5 px-2 text-center text-[11px] font-black uppercase tracking-widest text-zinc-400 border-r last:border-r-0 border-zinc-800/80"
              >
                {dayName}
              </div>
            ))}
          </div>

          {/* 6x7 Month Grid */}
          <div className="grid grid-cols-7 divide-x divide-y divide-zinc-800/90">
            {monthGridDays.map((cell) => {
              const dayEvents = eventsByDate.get(cell.iso) || [];
              const isToday = cell.iso === todayStr;
              const maxShow = 3;
              const visibleSlice = dayEvents.slice(0, maxShow);
              const overflowCount = Math.max(0, dayEvents.length - maxShow);

              return (
                <div
                  key={cell.iso}
                  className={`min-h-[126px] sm:min-h-[144px] p-1.5 sm:p-2 flex flex-col justify-between transition-colors ${
                    isToday
                      ? 'bg-yellow-400/[0.06] ring-1 ring-inset ring-yellow-400/70'
                      : cell.isCurrentMonth
                      ? 'bg-zinc-950 hover:bg-zinc-900/50'
                      : 'bg-black/60 opacity-55'
                  }`}
                >
                  {/* Day Header */}
                  <div className="flex items-center justify-between mb-1.5">
                    <button
                      type="button"
                      onClick={() => openDayAgenda(cell.iso)}
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black tabular-nums transition-colors cursor-pointer ${
                        isToday
                          ? 'bg-yellow-400 text-black shadow-sm'
                          : cell.isCurrentMonth
                          ? 'text-zinc-200 hover:bg-zinc-800'
                          : 'text-zinc-500 hover:bg-zinc-900'
                      }`}
                      title={`Ver agenda do dia ${formatIsoToBR(cell.iso)}`}
                    >
                      {cell.day}
                    </button>

                    {dayEvents.length > 0 && (
                      <button
                        type="button"
                        onClick={() => openDayAgenda(cell.iso)}
                        className="text-[10px] font-bold text-zinc-400 hover:text-yellow-400 tabular-nums px-1 cursor-pointer"
                      >
                        {dayEvents.length} {dayEvents.length === 1 ? 'evento' : 'eventos'}
                      </button>
                    )}
                  </div>

                  {/* Event Chips */}
                  <div className="space-y-1 flex-1">
                    {visibleSlice.map((ev) => {
                      const meta = CATEGORY_META[ev.category];
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => onViewProcess(ev.processId)}
                          title={`${ev.processId} • ${ev.eventTypeLabel}: ${ev.detailLabel} (${ev.process.cliente})`}
                          className={`w-full text-left px-2 py-1 rounded-lg border text-[11px] leading-tight transition-all cursor-pointer ${meta.cardClass}`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-black tracking-tight truncate">
                              {ev.processId}
                            </span>
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${meta.dotClass}`}
                            />
                          </div>
                          <div className="text-[10px] font-bold opacity-95 truncate">
                            {ev.eventTypeLabel}
                          </div>
                          <div className="text-[9px] opacity-75 truncate">
                            {ev.eventGroup === 'CHECKLIST'
                              ? ev.detailLabel
                              : ev.process.cliente}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {overflowCount > 0 && (
                    <button
                      type="button"
                      onClick={() => openDayAgenda(cell.iso)}
                      className="mt-1 w-full py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-black text-yellow-400 transition-colors cursor-pointer"
                    >
                      + {overflowCount} mais na agenda
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW 2: CALENDÁRIO SEMANAL */}
      {viewMode === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDays.map((dayObj) => {
            const dayEvents = eventsByDate.get(dayObj.iso) || [];
            const isToday = dayObj.iso === todayStr;

            return (
              <div
                key={dayObj.iso}
                className={`rounded-2xl border flex flex-col min-h-[440px] overflow-hidden ${
                  isToday
                    ? 'bg-zinc-950 border-yellow-400/70 shadow-md'
                    : 'bg-zinc-950 border-zinc-800'
                }`}
              >
                {/* Column Header */}
                <button
                  type="button"
                  onClick={() => openDayAgenda(dayObj.iso)}
                  className={`p-3 border-b text-left flex items-center justify-between transition-colors cursor-pointer ${
                    isToday
                      ? 'bg-yellow-400/10 border-yellow-400/30'
                      : 'bg-black border-zinc-800 hover:bg-zinc-900'
                  }`}
                >
                  <div>
                    <div
                      className={`text-[10px] font-black uppercase tracking-widest ${
                        isToday ? 'text-yellow-400' : 'text-zinc-500'
                      }`}
                    >
                      {dayObj.weekday}
                    </div>
                    <div className="text-sm font-black text-white tabular-nums">
                      {String(dayObj.day).padStart(2, '0')} {dayObj.monthShort}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-black tabular-nums ${
                      dayEvents.length > 0
                        ? isToday
                          ? 'bg-yellow-400 text-black'
                          : 'bg-zinc-800 text-zinc-200'
                        : 'bg-zinc-900 text-zinc-600'
                    }`}
                  >
                    {dayEvents.length}
                  </span>
                </button>

                {/* Column Events */}
                <div className="p-2 space-y-2 flex-1 overflow-y-auto">
                  {dayEvents.length === 0 ? (
                    <div className="h-full flex items-center justify-center py-8 text-center">
                      <span className="text-[11px] font-medium text-zinc-600">
                        Sem compromissos
                      </span>
                    </div>
                  ) : (
                    dayEvents.map((ev) => {
                      const meta = CATEGORY_META[ev.category];
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => onViewProcess(ev.processId)}
                          className={`w-full text-left p-2.5 rounded-xl border space-y-1.5 transition-all cursor-pointer ${meta.cardClass}`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className={`inline-flex items-center space-x-1 px-1.5 py-0.5 rounded border text-[9px] font-black uppercase tracking-wider ${meta.badgeClass}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                              <span>{meta.shortLabel}</span>
                            </span>
                            {ev.time && (
                              <span className="text-[10px] font-bold opacity-80 tabular-nums">
                                {ev.time}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-black tracking-tight">
                              {ev.processId}
                            </span>
                            {getModalIcon(ev.process.modal)}
                          </div>

                          <div className="text-[11px] font-bold leading-snug">
                            {ev.eventTypeLabel}
                          </div>

                          <p className="text-[10px] opacity-85 line-clamp-2 leading-snug">
                            {ev.eventGroup === 'CHECKLIST'
                              ? ev.detailLabel
                              : `${ev.process.cliente} • ${ev.process.paisDestino}`}
                          </p>

                          <div className="pt-1 border-t border-white/10 flex items-center justify-between text-[10px] opacity-75">
                            <span className="truncate">{ev.process.responsavel}</span>
                            <ArrowUpRight className="w-3 h-3 shrink-0" />
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 3: AGENDA DIÁRIA */}
      {viewMode === 'day' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Selected Day Detailed Schedule */}
          <div className="lg:col-span-8 bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4 shadow-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-800">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-yellow-400">
                  Agenda Diária de Exportação
                </span>
                <h3 className="text-lg font-black text-white mt-0.5">
                  {periodHeading}
                </h3>
              </div>
              <div className="flex items-center gap-2 text-xs font-bold tabular-nums">
                <span className="px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-200">
                  {selectedDayEvents.length}{' '}
                  {selectedDayEvents.length === 1 ? 'compromisso' : 'compromissos'}
                </span>
              </div>
            </div>

            {selectedDayEvents.length === 0 ? (
              <div className="py-16 text-center space-y-2 border border-dashed border-zinc-800 rounded-2xl bg-black/30">
                <CalendarDays className="w-10 h-10 text-zinc-600 mx-auto" />
                <p className="text-sm font-bold text-zinc-300">
                  Nenhuma atividade, embarque ou prazo vence em {formatIsoToBR(cursorDate)}.
                </p>
                <p className="text-xs text-zinc-500">
                  Use os botões de navegação acima ou selecione um destaque ao lado.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {selectedDayEvents.map((ev) => {
                  const meta = CATEGORY_META[ev.category];
                  const statusCfg = STATUS_CONFIGS[ev.process.status];

                  return (
                    <div
                      key={ev.id}
                      onClick={() => onViewProcess(ev.processId)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onViewProcess(ev.processId);
                        }
                      }}
                      className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${meta.cardClass}`}
                    >
                      <div className="space-y-2 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-lg border text-[10px] font-black uppercase tracking-wider ${meta.badgeClass}`}
                          >
                            <span className={`w-2 h-2 rounded-full ${meta.dotClass}`} />
                            <span>{meta.label}</span>
                          </span>

                          <span className="px-2 py-0.5 rounded-lg bg-black/50 border border-white/10 text-xs font-black text-white">
                            {ev.processId}
                          </span>

                          <span className="px-2 py-0.5 rounded-lg bg-black/40 border border-white/10 text-[10px] font-bold text-zinc-200">
                            {statusCfg?.label || ev.process.status}
                          </span>

                          {ev.time && (
                            <span className="inline-flex items-center space-x-1 text-[11px] font-bold text-zinc-200 tabular-nums">
                              <Clock className="w-3 h-3" />
                              <span>{ev.time}</span>
                            </span>
                          )}
                        </div>

                        <div>
                          <div className="text-base font-black text-white">
                            {ev.eventTypeLabel}
                          </div>
                          <p className="text-xs opacity-90 mt-0.5">{ev.detailLabel}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs opacity-85 pt-1">
                          <span className="inline-flex items-center space-x-1.5 font-semibold">
                            {getModalIcon(ev.process.modal)}
                            <span>{ev.process.cliente}</span>
                          </span>
                          <span className="inline-flex items-center space-x-1">
                            <MapPin className="w-3.5 h-3.5 shrink-0" />
                            <span>{ev.process.paisDestino}</span>
                          </span>
                          <span className="inline-flex items-center space-x-1">
                            <UserIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>{ev.process.responsavel}</span>
                          </span>
                        </div>

                        {(isValidIsoDate(ev.process.previsaoEmbarque) ||
                          isValidIsoDate(ev.process.dataEmbarqueEfetiva)) && (
                          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-bold tabular-nums">
                            {isValidIsoDate(ev.process.previsaoEmbarque) && (
                              <span className="px-2 py-0.5 rounded-md bg-sky-950/80 border border-sky-500/40 text-sky-200">
                                Previsão Embarque: {formatIsoToBR(ev.process.previsaoEmbarque)}
                              </span>
                            )}
                            {isValidIsoDate(ev.process.dataEmbarqueEfetiva) && (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-950/80 border border-emerald-500/40 text-emerald-200">
                                Embarque Confirmado: {formatIsoToBR(ev.process.dataEmbarqueEfetiva)}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="shrink-0 flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-xs font-black text-yellow-400 self-start sm:self-center">
                        <span>Abrir Processo</span>
                        <ArrowUpRight className="w-4 h-4" />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Panel: Prazos Críticos & Próximos 14 Dias */}
          <div className="lg:col-span-4 bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4 h-fit">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-yellow-400">
                  Atenção & Próximos 14 Dias
                </h4>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Clique para navegar para a data na agenda
                </p>
              </div>
              <Layers className="w-4 h-4 text-zinc-500" />
            </div>

            {upcomingSpotlight.length === 0 ? (
              <div className="py-8 text-center text-xs text-zinc-500 space-y-1.5">
                <CheckCircle2 className="w-7 h-7 text-emerald-500/70 mx-auto" />
                <p>Nenhum prazo vencido ou próximo nos próximos 14 dias.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                {upcomingSpotlight.map((ev) => {
                  const meta = CATEGORY_META[ev.category];
                  const isCurrentDay = ev.date === cursorDate;
                  return (
                    <button
                      key={`spot-${ev.id}`}
                      type="button"
                      onClick={() => setCursorDate(ev.date)}
                      className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                        isCurrentDay
                          ? 'bg-yellow-400/10 border-yellow-400/60'
                          : 'bg-zinc-900/80 border-zinc-800 hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center space-x-1.5 text-[10px] font-black uppercase">
                          <span className={`w-2 h-2 rounded-full ${meta.dotClass}`} />
                          <span className="text-zinc-200">{ev.processId}</span>
                        </span>
                        <span className="text-[11px] font-black text-zinc-300 tabular-nums">
                          {formatIsoToBR(ev.date)}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-white mt-1 truncate">
                        {ev.eventTypeLabel}
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        {ev.eventGroup === 'CHECKLIST' ? ev.detailLabel : ev.process.cliente}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Quick Summary Footer */}
            <div className="pt-3 border-t border-zinc-800 grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <div>
                  <div className="text-[10px] text-zinc-400 font-bold uppercase">Vencidos</div>
                  <div className="font-black text-white tabular-nums">
                    {categoryCounts.PRAZO_VENCIDO}
                  </div>
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center space-x-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                <div>
                  <div className="text-[10px] text-zinc-400 font-bold uppercase">Próximos</div>
                  <div className="font-black text-white tabular-nums">
                    {categoryCounts.PRAZO_PROXIMO}
                  </div>
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center space-x-2">
                <Ship className="w-4 h-4 text-sky-400 shrink-0" />
                <div>
                  <div className="text-[10px] text-zinc-400 font-bold uppercase">Previstos</div>
                  <div className="font-black text-white tabular-nums">
                    {categoryCounts.PREVISAO_EMBARQUE}
                  </div>
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center space-x-2">
                <Archive className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <div className="text-[10px] text-zinc-400 font-bold uppercase">Confirmados</div>
                  <div className="font-black text-white tabular-nums">
                    {categoryCounts.EMBARQUE_CONFIRMADO}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
