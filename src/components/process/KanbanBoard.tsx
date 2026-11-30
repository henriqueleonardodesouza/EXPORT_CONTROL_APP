import React, { useState, useEffect, useMemo } from 'react';
import {
  Currency,
  ExportProcess,
  FxRatesSnapshot,
  PIPELINE_STAGE_ORDER,
  ProcessFilter,
  ProcessStatus,
  STATUS_CONFIGS,
  TransportModal,
} from '../../types/exportProcess';
import {
  DEFAULT_INACTIVITY_THRESHOLDS,
  getLocalTodayIso,
  getProcessAlertInfo,
  getProcessInactivityInfo,
  InactivityLevel,
  InactivityThresholds,
  sanitizeInactivityThresholds,
} from '../../domain/usecases/exportUseCases';
import { convertCurrency, DEFAULT_FX_RATES } from '../../domain/usecases/ptaxUseCases';
import { validateStageTransition } from '../../domain/usecases/operationalRulesUseCases';
import { formatIsoToBR } from '../common/DatePickerInput';
import {
  Square,
  Plus,
  MapPin,
  CalendarClock,
  UserCheck,
  GripVertical,
  Paperclip,
  AlertTriangle,
  Eye,
  EyeOff,
  Package,
  Clock,
  Sliders,
  ShieldCheck,
  ArrowRight,
  X,
  RotateCcw,
  Filter,
  ListTodo,
  PauseCircle,
} from 'lucide-react';

interface KanbanBoardProps {
  processes: ExportProcess[];
  totalProcessesCount: number;
  currency: Currency;
  fxRates?: FxRatesSnapshot;
  filter: ProcessFilter;
  onFilterChange: React.Dispatch<React.SetStateAction<ProcessFilter>>;
  onResetFilters: () => void;
  hasActiveFilters: boolean;
  uniqueResponsibles: string[];
  uniqueClients: string[];
  uniqueCountries: string[];
  onViewProcess: (id: string) => void;
  onMoveStatus: (processId: string, newStatus: ProcessStatus, note?: string) => void;
  onToggleChecklistItem: (processId: string, itemId: string) => void;
  onQuickAddChecklistItem: (processId: string, title: string) => void;
  onNewProcess: () => void;
}

const ACTIVE_PIPELINE_STAGES: ProcessStatus[] = [
  ProcessStatus.ABERTO,
  ProcessStatus.PRODUCAO,
  ProcessStatus.DOCUMENTACAO,
  ProcessStatus.DESEMBARACO_EXPORTACAO,
  ProcessStatus.EMBARQUE,
  ProcessStatus.TRANSITO,
  ProcessStatus.ENTREGUE,
  ProcessStatus.AGUARDANDO_RECEBIMENTO,
];

const MODAL_LABELS: Record<TransportModal, string> = {
  MARITIMO: 'Marítimo',
  AERO: 'Aéreo',
  RODOVIARIO: 'Rodoviário',
  FERROVIARIO: 'Ferroviário',
  MULTIMODAL: 'Multimodal',
};

const INACTIVITY_STORAGE_KEY = 'EXPORT_FLOW_KANBAN_INACTIVITY_CFG';
const CONFIRM_MOVE_STORAGE_KEY = 'EXPORT_FLOW_KANBAN_CONFIRM_MOVE';

type InactivityFilterValue = 'ALL' | 'ATENCAO' | 'PARADO';

function loadInactivityThresholds(): InactivityThresholds {
  if (typeof window === 'undefined') return DEFAULT_INACTIVITY_THRESHOLDS;
  try {
    const raw = localStorage.getItem(INACTIVITY_STORAGE_KEY);
    if (!raw) return DEFAULT_INACTIVITY_THRESHOLDS;
    return sanitizeInactivityThresholds(JSON.parse(raw));
  } catch {
    return DEFAULT_INACTIVITY_THRESHOLDS;
  }
}

function loadConfirmMovePreference(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = localStorage.getItem(CONFIRM_MOVE_STORAGE_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  processes,
  totalProcessesCount,
  currency,
  fxRates = DEFAULT_FX_RATES,
  filter,
  onFilterChange,
  onResetFilters,
  hasActiveFilters,
  uniqueResponsibles,
  uniqueClients,
  uniqueCountries,
  onViewProcess,
  onMoveStatus,
  onToggleChecklistItem,
  onQuickAddChecklistItem,
  onNewProcess,
}) => {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<ProcessStatus | null>(null);
  const [showClosedStages, setShowClosedStages] = useState<boolean>(false);
  const [addingTaskProcessId, setAddingTaskProcessId] = useState<string | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');

  // Inactivity thresholds & filter
  const [inactivityThresholds, setInactivityThresholds] = useState<InactivityThresholds>(
    loadInactivityThresholds
  );
  const [inactivityFilter, setInactivityFilter] = useState<InactivityFilterValue>('ALL');
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [draftNormalDays, setDraftNormalDays] = useState<number>(
    inactivityThresholds.normalMaxDays
  );
  const [draftAttentionDays, setDraftAttentionDays] = useState<number>(
    inactivityThresholds.attentionMaxDays
  );

  // Move confirmation & reason modal
  const [confirmMoveEnabled, setConfirmMoveEnabled] = useState<boolean>(
    loadConfirmMovePreference
  );
  const [pendingMove, setPendingMove] = useState<{
    process: ExportProcess;
    targetStage: ProcessStatus;
  } | null>(null);
  const [moveReason, setMoveReason] = useState('');

  const todayStr = getLocalTodayIso();
  const nowMs = Date.now();

  useEffect(() => {
    try {
      localStorage.setItem(CONFIRM_MOVE_STORAGE_KEY, String(confirmMoveEnabled));
    } catch {
      // ignore storage quota errors
    }
  }, [confirmMoveEnabled]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pendingMove) setPendingMove(null);
        if (isConfigModalOpen) setIsConfigModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pendingMove, isConfigModalOpen]);

  const formatMoney = (val: number) =>
    new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val || 0);

  // Inactivity stats across current filtered processes
  const inactivityStats = useMemo(() => {
    let normal = 0;
    let atencao = 0;
    let parado = 0;

    processes.forEach((proc) => {
      const info = getProcessInactivityInfo(proc, inactivityThresholds, nowMs);
      if (info.isClosed) return;
      if (info.level === 'PARADO') parado++;
      else if (info.level === 'ATENCAO') atencao++;
      else normal++;
    });

    return { normal, atencao, parado };
  }, [processes, inactivityThresholds, nowMs]);

  const boardProcesses = useMemo(() => {
    if (inactivityFilter === 'ALL') return processes;
    return processes.filter((proc) => {
      const info = getProcessInactivityInfo(proc, inactivityThresholds, nowMs);
      if (info.isClosed) return false;
      return info.level === inactivityFilter;
    });
  }, [processes, inactivityFilter, inactivityThresholds, nowMs]);

  const kanbanStageOrder = useMemo(() => {
    const order = [...PIPELINE_STAGE_ORDER];
    [ProcessStatus.EM_ANALISE, ProcessStatus.DESEMBARACO].forEach((legacy) => {
      if (processes.some((p) => p.status === legacy) && !order.includes(legacy)) {
        const insertBefore = legacy === ProcessStatus.EM_ANALISE ? ProcessStatus.PRODUCAO : ProcessStatus.ENTREGUE;
        const idx = order.indexOf(insertBefore);
        order.splice(idx >= 0 ? idx : 1, 0, legacy);
      }
    });
    return order;
  }, [processes]);

  const visibleStages = showClosedStages
    ? kanbanStageOrder
    : kanbanStageOrder.filter(
        (st) => st !== ProcessStatus.FINALIZADO && st !== ProcessStatus.CANCELADO
      );

  const requestStageMove = (proc: ExportProcess, targetStage: ProcessStatus) => {
    if (proc.status === targetStage) return;
    if (confirmMoveEnabled) {
      setMoveReason('');
      setPendingMove({ process: proc, targetStage });
    } else {
      onMoveStatus(proc.id, targetStage);
    }
  };

  const handleConfirmMoveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingMove) return;
    onMoveStatus(pendingMove.process.id, pendingMove.targetStage, moveReason.trim() || undefined);
    setPendingMove(null);
    setMoveReason('');
  };

  const handleDragStart = (e: React.DragEvent, processId: string) => {
    setDraggedId(processId);
    e.dataTransfer.setData('text/plain', processId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnd = () => {
    setDraggedId(null);
    setDragOverStage(null);
  };

  const handleDropOnStage = (e: React.DragEvent, targetStage: ProcessStatus) => {
    e.preventDefault();
    const idFromTransfer = e.dataTransfer.getData('text/plain');
    const targetId = idFromTransfer || draggedId;
    setDragOverStage(null);
    setDraggedId(null);

    if (!targetId) return;
    const proc = processes.find((p) => p.id === targetId);
    if (proc && proc.status !== targetStage) {
      requestStageMove(proc, targetStage);
    }
  };

  const handleInlineAddSubmit = (e: React.FormEvent, processId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (!newTaskTitle.trim()) return;
    onQuickAddChecklistItem(processId, newTaskTitle.trim());
    setNewTaskTitle('');
    setAddingTaskProcessId(null);
  };

  const openConfigModal = () => {
    setDraftNormalDays(inactivityThresholds.normalMaxDays);
    setDraftAttentionDays(inactivityThresholds.attentionMaxDays);
    setIsConfigModalOpen(true);
  };

  const saveInactivityConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const sanitized = sanitizeInactivityThresholds({
      normalMaxDays: draftNormalDays,
      attentionMaxDays: draftAttentionDays,
    });
    setInactivityThresholds(sanitized);
    try {
      localStorage.setItem(INACTIVITY_STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // ignore storage errors
    }
    setIsConfigModalOpen(false);
  };

  const handleClearAllBoardFilters = () => {
    setInactivityFilter('ALL');
    onResetFilters();
  };

  const anyFilterActive = hasActiveFilters || inactivityFilter !== 'ALL';

  const getInactivityBadgeStyle = (level: InactivityLevel, isClosed: boolean) => {
    if (isClosed) {
      return 'text-zinc-400 border-zinc-700 bg-zinc-950/70';
    }
    if (level === 'PARADO') {
      return 'text-orange-300 border-orange-500/50 bg-orange-950/60';
    }
    if (level === 'ATENCAO') {
      return 'text-amber-300 border-amber-500/50 bg-amber-950/60';
    }
    return 'text-emerald-400 border-emerald-500/30 bg-emerald-950/30';
  };

  return (
    <div className="space-y-4">
      {/* Dedicated Kanban Filters Bar */}
      <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-black text-zinc-200">
            <Filter className="w-3.5 h-3.5 text-yellow-400" />
            <span>Filtros do Kanban</span>
            <span className="font-mono text-zinc-400 font-bold tabular-nums">
              ({boardProcesses.length} de {totalProcessesCount})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Somente atrasados */}
            <button
              type="button"
              onClick={() =>
                onFilterChange((prev) => ({ ...prev, onlyAlerts: !prev.onlyAlerts }))
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
                filter.onlyAlerts
                  ? 'bg-rose-500 text-white border-rose-400'
                  : 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-rose-500/60 hover:text-rose-200'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Somente atrasados</span>
            </button>

            {/* Somente com pendências */}
            <button
              type="button"
              onClick={() =>
                onFilterChange((prev) => ({
                  ...prev,
                  pendencyFilter:
                    prev.pendencyFilter === 'COM_PENDENCIAS' ? 'ALL' : 'COM_PENDENCIAS',
                }))
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
                filter.pendencyFilter === 'COM_PENDENCIAS'
                  ? 'bg-yellow-400 text-black border-yellow-300'
                  : 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-yellow-500/60 hover:text-yellow-300'
              }`}
            >
              <ListTodo className="w-3.5 h-3.5" />
              <span>Com pendências</span>
            </button>

            {/* Processos parados quick filter */}
            <button
              type="button"
              onClick={() =>
                setInactivityFilter((prev) => (prev === 'PARADO' ? 'ALL' : 'PARADO'))
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
                inactivityFilter === 'PARADO'
                  ? 'bg-orange-500 text-black border-orange-400'
                  : 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-orange-500/60 hover:text-orange-200'
              }`}
            >
              <PauseCircle className="w-3.5 h-3.5" />
              <span>
                Parados (&gt;{inactivityThresholds.attentionMaxDays}d){' '}
                <span className="font-mono tabular-nums">({inactivityStats.parado})</span>
              </span>
            </button>

            {anyFilterActive && (
              <button
                type="button"
                onClick={handleClearAllBoardFilters}
                className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-rose-300 hover:text-rose-200 hover:bg-rose-950/40 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Limpar filtros</span>
              </button>
            )}
          </div>
        </div>

        {/* Select Filters Grid: Responsável, Cliente, País, Modalidade, Previsão Embarque + Período */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
              Responsável
            </label>
            <select
              value={filter.responsavel}
              onChange={(e) =>
                onFilterChange((prev) => ({ ...prev, responsavel: e.target.value }))
              }
              className="w-full px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white focus:outline-none focus:ring-1 focus:ring-yellow-400"
            >
              <option value="ALL">Todos</option>
              {uniqueResponsibles.map((resp) => (
                <option key={resp} value={resp}>
                  {resp}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
              Cliente
            </label>
            <select
              value={filter.cliente}
              onChange={(e) =>
                onFilterChange((prev) => ({ ...prev, cliente: e.target.value }))
              }
              className="w-full px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white focus:outline-none focus:ring-1 focus:ring-yellow-400"
            >
              <option value="ALL">Todos</option>
              {uniqueClients.map((cl) => (
                <option key={cl} value={cl}>
                  {cl}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
              País de Destino
            </label>
            <select
              value={filter.pais}
              onChange={(e) =>
                onFilterChange((prev) => ({ ...prev, pais: e.target.value }))
              }
              className="w-full px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white focus:outline-none focus:ring-1 focus:ring-yellow-400"
            >
              <option value="ALL">Todos</option>
              {uniqueCountries.map((country) => (
                <option key={country} value={country}>
                  {country}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
              Modalidade
            </label>
            <select
              value={filter.modal}
              onChange={(e) =>
                onFilterChange((prev) => ({ ...prev, modal: e.target.value }))
              }
              className="w-full px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white focus:outline-none focus:ring-1 focus:ring-yellow-400"
            >
              <option value="ALL">Todas</option>
              {(Object.keys(MODAL_LABELS) as TransportModal[]).map((mod) => (
                <option key={mod} value={mod}>
                  {MODAL_LABELS[mod]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
              Prev. Embarque
            </label>
            <select
              value={filter.deadlineFilter || 'ALL'}
              onChange={(e) =>
                onFilterChange((prev) => ({
                  ...prev,
                  deadlineFilter: e.target.value as ProcessFilter['deadlineFilter'],
                }))
              }
              className="w-full px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white focus:outline-none focus:ring-1 focus:ring-yellow-400"
            >
              <option value="ALL">Todas</option>
              <option value="HOJE">Hoje</option>
              <option value="PROXIMOS_7D">Próximos 7 dias</option>
              <option value="PROXIMOS_30D">Próximos 30 dias</option>
              <option value="ATRASADOS">Embarque atrasado</option>
              <option value="COM_PRAZO">Com data definida</option>
              <option value="SEM_PRAZO">Sem data definida</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
              Período Embarque
            </label>
            <div className="flex items-center gap-1">
              <input
                type="date"
                value={filter.embarqueFrom || ''}
                onChange={(e) =>
                  onFilterChange((prev) => ({ ...prev, embarqueFrom: e.target.value }))
                }
                title="Embarque a partir de"
                className="w-1/2 px-1.5 py-1 bg-zinc-900 border border-zinc-800 rounded-lg text-[11px] text-white font-mono focus:outline-none focus:ring-1 focus:ring-yellow-400"
              />
              <input
                type="date"
                value={filter.embarqueTo || ''}
                onChange={(e) =>
                  onFilterChange((prev) => ({ ...prev, embarqueTo: e.target.value }))
                }
                title="Embarque até"
                className="w-1/2 px-1.5 py-1 bg-zinc-900 border border-zinc-800 rounded-lg text-[11px] text-white font-mono focus:outline-none focus:ring-1 focus:ring-yellow-400"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Board Controls: Stage Counts + Inactivity Health + Move Confirmation Toggle + Config */}
      <div className="bg-zinc-950 p-3.5 rounded-2xl border border-zinc-800 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
            {kanbanStageOrder.map((stage) => {
              const cfg = STATUS_CONFIGS[stage];
              const count = boardProcesses.filter((p) => p.status === stage).length;
              return (
                <div key={stage} className="flex items-center gap-1.5 text-zinc-300">
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{ backgroundColor: cfg.color }}
                  />
                  <span className="font-semibold text-zinc-400">{cfg.label}</span>
                  <span className="font-mono font-black text-white tabular-nums">{count}</span>
                </div>
              );
            })}
          </div>

          {/* Inactivity Legend & Interactive Filter Pills */}
          <div className="flex flex-wrap items-center gap-2 text-[11px] pt-1 border-t border-zinc-800/70">
            <span className="text-zinc-500 font-semibold flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>Inatividade:</span>
            </span>
            <button
              type="button"
              onClick={() => setInactivityFilter('ALL')}
              className={`px-2 py-0.5 rounded font-semibold cursor-pointer transition-colors ${
                inactivityFilter === 'ALL'
                  ? 'bg-zinc-800 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Normal ≤{inactivityThresholds.normalMaxDays}d (
              <span className="font-mono tabular-nums">{inactivityStats.normal}</span>)
            </button>
            <button
              type="button"
              onClick={() =>
                setInactivityFilter((prev) => (prev === 'ATENCAO' ? 'ALL' : 'ATENCAO'))
              }
              className={`px-2 py-0.5 rounded font-semibold cursor-pointer transition-colors inline-flex items-center gap-1 ${
                inactivityFilter === 'ATENCAO'
                  ? 'bg-amber-500 text-black'
                  : 'text-amber-300 bg-amber-950/40 border border-amber-500/30 hover:border-amber-400'
              }`}
            >
              <span>
                Atenção {inactivityThresholds.normalMaxDays + 1}–
                {inactivityThresholds.attentionMaxDays}d
              </span>
              <span className="font-mono font-black tabular-nums">
                ({inactivityStats.atencao})
              </span>
            </button>
            <button
              type="button"
              onClick={() =>
                setInactivityFilter((prev) => (prev === 'PARADO' ? 'ALL' : 'PARADO'))
              }
              className={`px-2 py-0.5 rounded font-semibold cursor-pointer transition-colors inline-flex items-center gap-1 ${
                inactivityFilter === 'PARADO'
                  ? 'bg-orange-500 text-black'
                  : 'text-orange-300 bg-orange-950/40 border border-orange-500/35 hover:border-orange-400'
              }`}
            >
              <span>Parado &gt;{inactivityThresholds.attentionMaxDays}d</span>
              <span className="font-mono font-black tabular-nums">
                ({inactivityStats.parado})
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Optional Move Confirmation Switch */}
          <button
            type="button"
            onClick={() => setConfirmMoveEnabled((prev) => !prev)}
            title="Quando ativado, solicita confirmação e motivo opcional ao mover cartões entre etapas"
            className={`px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              confirmMoveEnabled
                ? 'bg-yellow-400/10 border-yellow-400/50 text-yellow-300 hover:bg-yellow-400/20'
                : 'bg-zinc-900 border-zinc-700 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>
              Confirmar movimentação: {confirmMoveEnabled ? 'Ativo' : 'Desativado'}
            </span>
          </button>

          {/* Inactivity Thresholds Config */}
          <button
            type="button"
            onClick={openConfigModal}
            className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Sliders className="w-3.5 h-3.5 text-yellow-400" />
            <span>Config. Inatividade</span>
          </button>

          {/* Show/Hide Closed Stages */}
          <button
            type="button"
            onClick={() => setShowClosedStages((prev) => !prev)}
            className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            {showClosedStages ? (
              <>
                <EyeOff className="w-3.5 h-3.5 text-yellow-400" />
                <span>Ocultar Finalizados/Cancelados</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5 text-yellow-400" />
                <span>Exibir Finalizados/Cancelados</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Empty state if filters hide all processes */}
      {boardProcesses.length === 0 ? (
        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm font-bold text-white">
            Nenhum processo encontrado para os filtros aplicados no Kanban.
          </p>
          <p className="text-xs text-zinc-400">
            Ajuste os filtros acima ou crie um novo processo de exportação.
          </p>
          <div className="flex items-center justify-center gap-3 pt-1">
            {anyFilterActive && (
              <button
                type="button"
                onClick={handleClearAllBoardFilters}
                className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-200 cursor-pointer"
              >
                Limpar Filtros
              </button>
            )}
            <button
              type="button"
              onClick={onNewProcess}
              className="px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-xs font-black text-black cursor-pointer"
            >
              + Novo Processo
            </button>
          </div>
        </div>
      ) : (
        /* Horizontal Kanban Columns */
        <div className="flex items-start gap-4 overflow-x-auto pb-4">
          {visibleStages.map((stage) => {
            const cfg = STATUS_CONFIGS[stage];
            const columnProcesses = boardProcesses.filter((p) => p.status === stage);
            const columnAlertsCount = columnProcesses.filter(
              (p) => getProcessAlertInfo(p, todayStr).hasAlert
            ).length;
            const columnStalledCount = columnProcesses.filter(
              (p) =>
                getProcessInactivityInfo(p, inactivityThresholds, nowMs).level === 'PARADO'
            ).length;
            const stageFob = columnProcesses.reduce(
              (sum, p) => sum + convertCurrency(p.valorFOB || 0, p.moeda || 'USD', currency, fxRates),
              0
            );
            const isDropTarget = dragOverStage === stage;

            return (
              <div
                key={stage}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverStage !== stage) setDragOverStage(stage);
                }}
                onDragLeave={() => {
                  if (dragOverStage === stage) setDragOverStage(null);
                }}
                onDrop={(e) => handleDropOnStage(e, stage)}
                className={`w-[342px] shrink-0 rounded-2xl border transition-all flex flex-col max-h-[calc(100vh-230px)] ${
                  isDropTarget
                    ? 'bg-zinc-900 border-yellow-400 shadow-lg shadow-yellow-400/10'
                    : 'bg-zinc-950/95 border-zinc-800'
                }`}
              >
                {/* Column Header */}
                <div className="px-4 py-3.5 border-b border-zinc-800 flex items-center justify-between gap-2 shrink-0">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: cfg.color }}
                      />
                      <h3 className="text-sm font-black text-white truncate">{cfg.label}</h3>
                      <span className="text-xs font-mono font-black text-zinc-400 tabular-nums">
                        {columnProcesses.length}
                      </span>
                      {columnAlertsCount > 0 && (
                        <span
                          className="inline-flex items-center gap-1 text-[10px] font-black text-rose-400 bg-rose-950/60 border border-rose-500/40 px-1.5 py-0.5 rounded tabular-nums"
                          title={`${columnAlertsCount} processo(s) com atraso nesta etapa`}
                        >
                          <AlertTriangle className="w-2.5 h-2.5" />
                          <span>{columnAlertsCount}</span>
                        </span>
                      )}
                      {columnStalledCount > 0 && (
                        <span
                          className="inline-flex items-center gap-1 text-[10px] font-black text-orange-300 bg-orange-950/60 border border-orange-500/40 px-1.5 py-0.5 rounded tabular-nums"
                          title={`${columnStalledCount} processo(s) parado(s) nesta etapa`}
                        >
                          <PauseCircle className="w-2.5 h-2.5" />
                          <span>{columnStalledCount}</span>
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-mono text-zinc-500 mt-0.5 tabular-nums">
                      {formatMoney(stageFob)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={onNewProcess}
                    title="Novo processo"
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-yellow-400 hover:bg-zinc-900 cursor-pointer transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {/* Cards Stack */}
                <div className="p-3 space-y-3 overflow-y-auto flex-1">
                  {columnProcesses.length === 0 ? (
                    <div className="p-6 rounded-xl border border-dashed border-zinc-800 text-center text-[11px] text-zinc-500">
                      Arraste um processo para esta etapa
                    </div>
                  ) : (
                    columnProcesses.map((proc) => {
                      const checklist = proc.checklist || [];
                      const totalTasks = checklist.length;
                      const doneTasks = checklist.filter((t) => t.completed).length;
                      const pendingTasks = checklist.filter((t) => !t.completed);
                      const alertInfo = getProcessAlertInfo(proc, todayStr);
                      const inactivity = getProcessInactivityInfo(
                        proc,
                        inactivityThresholds,
                        nowMs
                      );
                      const progressPct =
                        totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

                      const stageIdx = ACTIVE_PIPELINE_STAGES.indexOf(proc.status);
                      const stageStepsDone =
                        proc.status === ProcessStatus.FINALIZADO
                          ? ACTIVE_PIPELINE_STAGES.length
                          : stageIdx >= 0
                          ? stageIdx + 1
                          : 0;

                      const shipmentDate = alertInfo.shipmentDate;
                      const isShipmentOverdue = alertInfo.isShipmentOverdue;

                      const productDisplay =
                        proc.produto ||
                        proc.cargas ||
                        proc.proforma?.name ||
                        'Produto não informado';
                      const countryDisplay = proc.pais || proc.paisDestino || 'Não informado';
                      const filesCount = proc.arquivos?.length || 0;
                      const isDraggingThis = draggedId === proc.id;

                      const cardSurfaceClass = isDraggingThis
                        ? 'opacity-60 rotate-1 scale-[0.98] border-yellow-400 bg-zinc-900 shadow-xl'
                        : alertInfo.hasAlert
                        ? 'bg-rose-950/20 border-rose-500/75 hover:border-rose-400 shadow-md shadow-rose-950/20'
                        : inactivity.level === 'PARADO'
                        ? 'bg-orange-950/20 border-orange-500/80 hover:border-orange-400 shadow-md shadow-orange-950/20'
                        : inactivity.level === 'ATENCAO'
                        ? 'bg-amber-950/15 border-amber-500/60 hover:border-amber-400'
                        : 'bg-zinc-900 border-zinc-800 hover:border-zinc-700';

                      return (
                        <div
                          key={proc.id}
                          draggable
                          onDragStart={(e) => handleDragStart(e, proc.id)}
                          onDragEnd={handleDragEnd}
                          className={`rounded-xl border p-3.5 space-y-2.5 transition-all select-none ${cardSurfaceClass}`}
                        >
                          {/* Top Row: Drag Handle + Process ID + Inactivity Status + Quick Eye View */}
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <GripVertical className="w-3.5 h-3.5 text-zinc-600 cursor-grab shrink-0" />
                              <span className="font-mono font-black text-xs text-yellow-400 truncate">
                                {proc.id}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <span
                                title={`Última atualização: ${inactivity.formattedUpdatedAt} (${inactivity.relativeLabel})`}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold tabular-nums ${getInactivityBadgeStyle(
                                  inactivity.level,
                                  inactivity.isClosed
                                )}`}
                              >
                                {inactivity.level === 'PARADO' ? (
                                  <PauseCircle className="w-3 h-3 shrink-0" />
                                ) : (
                                  <Clock className="w-3 h-3 shrink-0" />
                                )}
                                <span>{inactivity.shortLabel}</span>
                              </span>

                              <button
                                type="button"
                                onClick={() => onViewProcess(proc.id)}
                                title="Visualizar processo"
                                className="p-1.5 rounded-lg bg-zinc-950/80 border border-zinc-800 text-zinc-300 hover:text-yellow-400 hover:border-yellow-500/50 cursor-pointer transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Visual Pipeline Milestone Strip (inspired by Fleet Ops dark board) */}
                          {proc.status !== ProcessStatus.CANCELADO && (
                            <div
                              className="flex items-center gap-1"
                              title={`Etapa ${stageStepsDone} de ${ACTIVE_PIPELINE_STAGES.length}: ${cfg.label}`}
                            >
                              {ACTIVE_PIPELINE_STAGES.map((st, idx) => {
                                const reached = idx < stageStepsDone;
                                const isCurrent = idx === stageStepsDone - 1;
                                return (
                                  <span
                                    key={st}
                                    className={`h-1 flex-1 rounded-full transition-colors ${
                                      isCurrent
                                        ? 'bg-yellow-400'
                                        : reached
                                        ? 'bg-emerald-500/80'
                                        : 'bg-zinc-800'
                                    }`}
                                  />
                                );
                              })}
                            </div>
                          )}

                          {/* Alert Banners: Deadline Overdue and/or Stalled Process */}
                          {alertInfo.hasAlert && (
                            <div className="px-2.5 py-1.5 rounded-lg bg-rose-950/75 border border-rose-500/40 flex items-start gap-2 text-[11px] text-rose-200">
                              <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                              <div className="min-w-0 leading-snug">
                                <span className="font-black text-rose-300 uppercase tracking-wider text-[10px] mr-1.5">
                                  Atraso:
                                </span>
                                <span className="font-semibold text-rose-200">
                                  {alertInfo.reasons.join(' · ')}
                                </span>
                              </div>
                            </div>
                          )}

                          {inactivity.level === 'PARADO' && (
                            <div className="px-2.5 py-1.5 rounded-lg bg-orange-950/70 border border-orange-500/45 flex items-center gap-2 text-[11px] text-orange-200">
                              <PauseCircle className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                              <span className="font-bold leading-snug">
                                Processo parado há {inactivity.daysWithoutUpdate} dias sem
                                atualização
                              </span>
                            </div>
                          )}

                          {/* Client, Country, Modal, Product */}
                          <div>
                            <h4
                              onClick={() => onViewProcess(proc.id)}
                              className="text-sm font-extrabold text-white truncate hover:text-yellow-400 cursor-pointer transition-colors"
                              title={proc.cliente}
                            >
                              {proc.cliente}
                            </h4>

                            <div className="mt-1.5 space-y-1 text-xs">
                              <div className="flex items-center gap-1.5 text-zinc-300">
                                <MapPin className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                                <span className="font-bold truncate">{countryDisplay}</span>
                                <span className="text-zinc-600">·</span>
                                <span className="text-[11px] text-zinc-400 font-semibold">
                                  {MODAL_LABELS[proc.modal] || proc.modal}
                                </span>
                              </div>
                              <div className="flex items-start gap-1.5 text-zinc-400">
                                <Package className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
                                <p
                                  className="text-[11px] text-zinc-300 line-clamp-2 leading-snug"
                                  title={productDisplay}
                                >
                                  {productDisplay}
                                </p>
                              </div>
                            </div>
                          </div>

                          {/* Structured 2x2 Key Indicators Grid: FOB, Prev. Embarque, Responsável, Última Atualização */}
                          <div className="grid grid-cols-2 gap-x-2 gap-y-2 pt-2 border-t border-zinc-800/80 text-[11px]">
                            <div>
                              <span className="block text-[10px] text-zinc-500 font-semibold">
                                Valor FOB ({currency})
                              </span>
                              <span className="font-mono font-black text-yellow-400 tabular-nums">
                                {formatMoney(
                                  convertCurrency(proc.valorFOB || 0, proc.moeda || 'USD', currency, fxRates)
                                )}
                              </span>
                              {proc.moeda && proc.moeda !== currency && (
                                <span className="block text-[10px] font-mono text-zinc-500">
                                  ({proc.moeda} {(proc.valorFOB || 0).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })})
                                </span>
                              )}
                            </div>

                            <div className="text-right">
                              <span className="block text-[10px] text-zinc-500 font-semibold">
                                Prev. Embarque
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 font-mono font-bold tabular-nums ${
                                  isShipmentOverdue
                                    ? 'text-rose-300 bg-rose-950/70 border border-rose-500/40 px-1.5 py-0.5 rounded'
                                    : 'text-zinc-200'
                                }`}
                              >
                                <CalendarClock className="w-3 h-3 shrink-0" />
                                <span>
                                  {shipmentDate ? formatIsoToBR(shipmentDate) : 'A definir'}
                                </span>
                              </span>
                            </div>

                            <div className="min-w-0">
                              <span className="block text-[10px] text-zinc-500 font-semibold">
                                Responsável
                              </span>
                              <span className="inline-flex items-center gap-1 text-zinc-200 font-semibold max-w-full">
                                <UserCheck className="w-3 h-3 text-zinc-500 shrink-0" />
                                <span className="truncate">{proc.responsavel}</span>
                              </span>
                            </div>

                            <div className="text-right min-w-0">
                              <span className="block text-[10px] text-zinc-500 font-semibold">
                                Última atualização
                              </span>
                              <span
                                className={`font-mono font-semibold tabular-nums truncate block ${
                                  inactivity.level === 'PARADO'
                                    ? 'text-orange-300'
                                    : inactivity.level === 'ATENCAO'
                                    ? 'text-amber-300'
                                    : 'text-zinc-300'
                                }`}
                                title={inactivity.formattedUpdatedAt}
                              >
                                {inactivity.relativeLabel} · {inactivity.formattedUpdatedAt}
                              </span>
                            </div>
                          </div>

                          {/* Explicit Task Counters (Pendentes + Atrasadas) + Inline Checklist */}
                          <div className="pt-2 border-t border-zinc-800/80 space-y-2">
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <div className="flex items-center gap-2.5 tabular-nums">
                                <span className="text-zinc-300 font-semibold">
                                  Pendentes:{' '}
                                  <strong
                                    className={`font-mono ${
                                      pendingTasks.length === 0
                                        ? 'text-emerald-400'
                                        : 'text-yellow-400'
                                    }`}
                                  >
                                    {pendingTasks.length}
                                  </strong>
                                </span>
                                <span className="text-zinc-600">·</span>
                                <span className="text-zinc-300 font-semibold">
                                  Atrasadas:{' '}
                                  <strong
                                    className={`font-mono ${
                                      alertInfo.overdueTasksCount > 0
                                        ? 'text-rose-400'
                                        : 'text-zinc-400'
                                    }`}
                                  >
                                    {alertInfo.overdueTasksCount}
                                  </strong>
                                </span>
                              </div>

                              <span className="font-mono text-[10px] font-bold text-zinc-400 tabular-nums">
                                {doneTasks}/{totalTasks}
                              </span>
                            </div>

                            {/* Slim Progress Bar */}
                            <div className="h-1 bg-zinc-800 rounded-full overflow-hidden">
                              <div
                                className={`h-full transition-all duration-200 ${
                                  pendingTasks.length === 0 && totalTasks > 0
                                    ? 'bg-emerald-500'
                                    : alertInfo.overdueTasksCount > 0
                                    ? 'bg-rose-500'
                                    : 'bg-yellow-400'
                                }`}
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>

                            {/* Open Pending Tasks directly clickable */}
                            {pendingTasks.length > 0 ? (
                              <div className="space-y-1 pt-0.5">
                                {pendingTasks.slice(0, 3).map((task) => {
                                  const taskOverdue = Boolean(task.prazo && task.prazo < todayStr);
                                  return (
                                    <button
                                      key={task.id}
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onToggleChecklistItem(proc.id, task.id);
                                      }}
                                      className={`w-full flex items-center justify-between gap-2 text-left text-[11px] cursor-pointer group ${
                                        taskOverdue
                                          ? 'bg-rose-950/60 border border-rose-500/35 rounded-md px-1.5 py-1 text-rose-200 hover:bg-rose-950/90'
                                          : 'py-0.5 text-zinc-300 hover:text-white'
                                      }`}
                                    >
                                      <span className="flex items-start gap-2 min-w-0 flex-1">
                                        <Square
                                          className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                                            taskOverdue
                                              ? 'text-rose-400 group-hover:text-rose-300'
                                              : 'text-zinc-500 group-hover:text-yellow-400'
                                          }`}
                                        />
                                        <span
                                          className={`truncate ${
                                            taskOverdue ? 'text-rose-200 font-bold' : ''
                                          }`}
                                        >
                                          {task.title}
                                        </span>
                                      </span>
                                      {taskOverdue && task.prazo && (
                                        <span className="font-mono text-[10px] font-bold text-rose-400 shrink-0 tabular-nums">
                                          {formatIsoToBR(task.prazo)}
                                        </span>
                                      )}
                                    </button>
                                  );
                                })}
                                {pendingTasks.length > 3 && (
                                  <button
                                    type="button"
                                    onClick={() => onViewProcess(proc.id)}
                                    className="text-[10px] font-bold text-zinc-400 hover:text-yellow-400 cursor-pointer pl-5"
                                  >
                                    + {pendingTasks.length - 3} outra(s) pendência(s)...
                                  </button>
                                )}
                              </div>
                            ) : (
                              <p className="text-[11px] text-emerald-400 font-semibold">
                                Todas as atividades concluídas
                              </p>
                            )}

                            {/* Quick Inline Add Task */}
                            {addingTaskProcessId === proc.id ? (
                              <form
                                onSubmit={(e) => handleInlineAddSubmit(e, proc.id)}
                                className="flex items-center gap-1.5 pt-1"
                              >
                                <input
                                  type="text"
                                  autoFocus
                                  value={newTaskTitle}
                                  onChange={(e) => setNewTaskTitle(e.target.value)}
                                  placeholder="Nome da atividade..."
                                  className="flex-1 px-2 py-1 bg-zinc-950 border border-zinc-700 rounded-md text-[11px] text-white placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-yellow-400"
                                />
                                <button
                                  type="submit"
                                  className="px-2 py-1 rounded-md bg-yellow-400 text-black font-black text-[10px] cursor-pointer"
                                >
                                  OK
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAddingTaskProcessId(null);
                                    setNewTaskTitle('');
                                  }}
                                  className="px-1.5 py-1 text-zinc-400 hover:text-white text-[10px] cursor-pointer"
                                >
                                  ×
                                </button>
                              </form>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setAddingTaskProcessId(proc.id);
                                  setNewTaskTitle('');
                                }}
                                className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-yellow-400 cursor-pointer pt-0.5 transition-colors"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Adicionar tarefa</span>
                              </button>
                            )}
                          </div>

                          {/* Card Footer: Files + Stage Selector (routed via optional confirmation) */}
                          <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                            <span
                              className="inline-flex items-center gap-1 text-zinc-400 tabular-nums"
                              title="Arquivos no processo"
                            >
                              <Paperclip className="w-3 h-3" />
                              <span>{filesCount} arquivo(s)</span>
                            </span>

                            <select
                              value={proc.status}
                              onChange={(e) =>
                                requestStageMove(proc, e.target.value as ProcessStatus)
                              }
                              title="Mover etapa manualmente"
                              className="bg-zinc-950 border border-zinc-800 rounded-md px-2 py-1 text-[10px] font-bold text-zinc-200 focus:outline-none focus:ring-1 focus:ring-yellow-400 cursor-pointer max-w-[130px]"
                            >
                              {kanbanStageOrder.map((st) => (
                                <option key={st} value={st}>
                                  {STATUS_CONFIGS[st].label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Move Stage Confirmation Modal with Reason */}
      {pendingMove && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          onClick={() => setPendingMove(null)}
        >
          <div
            className="w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-zinc-800 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-white">
                  Confirmar Movimentação de Etapa
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  <span className="font-mono font-bold text-yellow-400">
                    {pendingMove.process.id}
                  </span>{' '}
                  · {pendingMove.process.cliente}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingMove(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmMoveSubmit} className="p-5 space-y-4">
              <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <span className="block text-[10px] uppercase tracking-wider text-zinc-500 font-bold">
                    Etapa Atual
                  </span>
                  <span className="font-bold text-zinc-200 flex items-center gap-1.5 mt-0.5">
                    <span
                      className="w-2 h-2 rounded-xs shrink-0"
                      style={{
                        backgroundColor: STATUS_CONFIGS[pendingMove.process.status].color,
                      }}
                    />
                    <span>{STATUS_CONFIGS[pendingMove.process.status].label}</span>
                  </span>
                </div>

                <ArrowRight className="w-4 h-4 text-yellow-400 shrink-0" />

                <div className="min-w-0 text-right">
                  <span className="block text-[10px] uppercase tracking-wider text-zinc-500 font-bold">
                    Nova Etapa
                  </span>
                  <span className="font-black text-yellow-400 inline-flex items-center gap-1.5 mt-0.5">
                    <span
                      className="w-2 h-2 rounded-xs shrink-0"
                      style={{
                        backgroundColor: STATUS_CONFIGS[pendingMove.targetStage].color,
                      }}
                    />
                    <span>{STATUS_CONFIGS[pendingMove.targetStage].label}</span>
                  </span>
                </div>
              </div>

              {(() => {
                const gate = validateStageTransition(pendingMove.process, pendingMove.targetStage);
                if (gate.warnings.length === 0) return null;
                return (
                  <div className="p-3 rounded-xl bg-amber-950/50 border border-amber-500/50 text-amber-200 text-xs space-y-1">
                    <p className="font-black text-amber-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Alertas de etapa ({STATUS_CONFIGS[pendingMove.targetStage].label}):</span>
                    </p>
                    <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-amber-100/90">
                      {gate.warnings.map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  </div>
                );
              })()}

              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1.5">
                  Motivo da movimentação{' '}
                  <span className="text-zinc-500 font-normal">(opcional)</span>
                </label>
                <textarea
                  rows={3}
                  autoFocus
                  value={moveReason}
                  onChange={(e) => setMoveReason(e.target.value)}
                  placeholder="Ex: Booking confirmado, documentação conferida pelo despachante, embarque autorizado..."
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-yellow-400"
                />
                <p className="text-[11px] text-zinc-500 mt-1">
                  O motivo será registrado no histórico (linha do tempo) do processo.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setPendingMove(null)}
                  className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-xs font-black text-black cursor-pointer"
                >
                  Confirmar Movimentação
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inactivity Thresholds Configuration Modal */}
      {isConfigModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          onClick={() => setIsConfigModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-zinc-800 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-white">
                  Configurar Indicador de Inatividade
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Defina os limites de dias sem atualização para destacar processos parados.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsConfigModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={saveInactivityConfig} className="p-5 space-y-4 text-xs">
              <div className="space-y-3">
                <div>
                  <label className="block font-bold text-emerald-400 mb-1">
                    Normal — até quantos dias sem atualização?
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={90}
                    value={draftNormalDays}
                    onChange={(e) => {
                      const nextNormal = Math.max(0, Number(e.target.value) || 0);
                      setDraftNormalDays(nextNormal);
                      if (draftAttentionDays <= nextNormal) {
                        setDraftAttentionDays(nextNormal + 1);
                      }
                    }}
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-white font-mono focus:outline-none focus:ring-2 focus:ring-yellow-400"
                  />
                </div>

                <div>
                  <label className="block font-bold text-amber-300 mb-1">
                    Atenção — de {draftNormalDays + 1} até quantos dias sem atualização?
                  </label>
                  <input
                    type="number"
                    min={draftNormalDays + 1}
                    max={180}
                    value={draftAttentionDays}
                    onChange={(e) =>
                      setDraftAttentionDays(
                        Math.max(draftNormalDays + 1, Number(e.target.value) || draftNormalDays + 1)
                      )
                    }
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-white font-mono focus:outline-none focus:ring-2 focus:ring-yellow-400"
                  />
                </div>

                <div className="p-3 rounded-xl bg-orange-950/35 border border-orange-500/40 text-orange-200">
                  <span className="font-black text-orange-300 block">
                    Processo parado:
                  </span>
                  <span className="font-mono">
                    Acima de {Math.max(draftNormalDays + 1, draftAttentionDays)} dias sem
                    atualização
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    setDraftNormalDays(DEFAULT_INACTIVITY_THRESHOLDS.normalMaxDays);
                    setDraftAttentionDays(DEFAULT_INACTIVITY_THRESHOLDS.attentionMaxDays);
                  }}
                  className="text-xs font-bold text-zinc-400 hover:text-white cursor-pointer"
                >
                  Restaurar padrão (3 / 7 dias)
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsConfigModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 font-bold text-zinc-300 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 font-black text-black cursor-pointer"
                  >
                    Salvar Limites
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
