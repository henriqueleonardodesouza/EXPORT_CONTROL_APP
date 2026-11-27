import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  ExportProcess,
  KPIStats,
  ProcessStatus,
  STATUS_CONFIGS,
  Currency,
  TransportModal,
} from '../../types/exportProcess';
import {
  calculateKPIs,
  getLocalTodayIso,
  getProcessAlertInfo,
  getProcessInactivityInfo,
  DEFAULT_INACTIVITY_THRESHOLDS,
  InactivityThresholds,
  sanitizeInactivityThresholds,
} from '../../domain/usecases/exportUseCases';
import { serverSyncService } from '../../data/sync/ServerSyncService';
import { ProTorkLogo } from '../common/ProTorkLogo';
import { formatIsoToBR } from '../common/DatePickerInput';
import { diffOperationalCalendarDays, OPERATIONAL_TIMEZONE } from '../../utils/dateUtils';
import {
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  X,
  RefreshCw,
  Eye,
  EyeOff,
  AlertTriangle,
  CheckCircle2,
  Clock,
  CalendarClock,
  PauseCircle,
  LayoutDashboard,
  Table2,
  Ship,
  ShieldAlert,
  Building2,
  Users,
  Globe2,
  DollarSign,
  FolderKanban,
} from 'lucide-react';

interface DashboardPresentationModeProps {
  processes: ExportProcess[];
  kpis: KPIStats;
  currency: Currency;
  onExit: () => void;
  onViewProcess: (id: string) => void;
}

type TVPanelId =
  | 'VISAO_GERAL'
  | 'CARTEIRA'
  | 'PROXIMOS_EMBARQUES'
  | 'PENDENCIAS_CRITICAS';

interface PanelMeta {
  id: TVPanelId;
  shortTitle: string;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TV_PANELS: PanelMeta[] = [
  {
    id: 'VISAO_GERAL',
    shortTitle: '1. Visão Geral',
    title: 'Visão Geral da Operação',
    subtitle: 'Indicadores consolidados de processos ativos, atrasos, concluídos e volume FOB',
    icon: LayoutDashboard,
  },
  {
    id: 'CARTEIRA',
    shortTitle: '2. Carteira',
    title: 'Carteira de Exportações Ativas',
    subtitle: 'Acompanhamento completo de todos os processos ativos e suas etapas no fluxo',
    icon: Table2,
  },
  {
    id: 'PROXIMOS_EMBARQUES',
    shortTitle: '3. Embarques',
    title: 'Programação de Próximos Embarques',
    subtitle: 'Janelas operacionais de embarque para os próximos 7, 15 e 30 dias',
    icon: Ship,
  },
  {
    id: 'PENDENCIAS_CRITICAS',
    shortTitle: '4. Pendências Críticas',
    title: 'Pendências Críticas & Atenção Imediata',
    subtitle: 'Tarefas vencidas, processos parados sem atualização e prazos críticos',
    icon: ShieldAlert,
  },
];

const ACTIVE_PIPELINE_STAGES: ProcessStatus[] = [
  ProcessStatus.ABERTO,
  ProcessStatus.EM_ANALISE,
  ProcessStatus.DOCUMENTACAO,
  ProcessStatus.PRODUCAO,
  ProcessStatus.EMBARQUE,
  ProcessStatus.TRANSITO,
  ProcessStatus.DESEMBARACO,
];

const MODAL_LABELS: Record<TransportModal, string> = {
  MARITIMO: 'Marítimo',
  AERO: 'Aéreo',
  RODOVIARIO: 'Rodoviário',
  FERROVIARIO: 'Ferroviário',
  MULTIMODAL: 'Multimodal',
};

const TV_HIDE_FIN_KEY = 'EXPORT_FLOW_TV_HIDE_FINANCIALS';
const TV_INTERVAL_KEY = 'EXPORT_FLOW_TV_INTERVAL_SECONDS';
const TV_AUTO_REFRESH_KEY = 'EXPORT_FLOW_TV_AUTO_REFRESH_SECONDS';
const KANBAN_INACTIVITY_KEY = 'EXPORT_FLOW_KANBAN_INACTIVITY_CFG';

function loadBooleanPref(key: string, fallback: boolean): boolean {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return raw === 'true';
  } catch {
    return fallback;
  }
}

function loadNumberPref(key: string, fallback: number): number {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = Number(localStorage.getItem(key));
    return Number.isFinite(raw) && raw > 0 ? raw : fallback;
  } catch {
    return fallback;
  }
}

function loadInactivityThresholds(): InactivityThresholds {
  if (typeof window === 'undefined') return DEFAULT_INACTIVITY_THRESHOLDS;
  try {
    const raw = localStorage.getItem(KANBAN_INACTIVITY_KEY);
    if (!raw) return DEFAULT_INACTIVITY_THRESHOLDS;
    return sanitizeInactivityThresholds(JSON.parse(raw));
  } catch {
    return DEFAULT_INACTIVITY_THRESHOLDS;
  }
}

export const DashboardPresentationMode: React.FC<DashboardPresentationModeProps> = ({
  processes,
  currency,
  onExit,
  onViewProcess,
}) => {
  const [unitFilter, setUnitFilter] = useState<string>('ALL');
  const [teamFilter, setTeamFilter] = useState<string>('ALL');
  const [hideFinancials, setHideFinancials] = useState<boolean>(() =>
    loadBooleanPref(TV_HIDE_FIN_KEY, false)
  );
  const [isPlaying, setIsPlaying] = useState(true);
  const [intervalSeconds, setIntervalSeconds] = useState<number>(() =>
    loadNumberPref(TV_INTERVAL_KEY, 15)
  );
  const [autoRefreshSeconds, setAutoRefreshSeconds] = useState<number>(() =>
    loadNumberPref(TV_AUTO_REFRESH_KEY, 30)
  );
  const [panelIndex, setPanelIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [carteiraPage, setCarteiraPage] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [nowClock, setNowClock] = useState(() => new Date());
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date>(() => new Date());
  const [isRefreshing, setIsRefreshing] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const inactivityThresholds = useMemo(() => loadInactivityThresholds(), []);

  // Persist TV preferences
  useEffect(() => {
    try {
      localStorage.setItem(TV_HIDE_FIN_KEY, String(hideFinancials));
    } catch {
      // ignore
    }
  }, [hideFinancials]);

  useEffect(() => {
    try {
      localStorage.setItem(TV_INTERVAL_KEY, String(intervalSeconds));
    } catch {
      // ignore
    }
  }, [intervalSeconds]);

  useEffect(() => {
    try {
      localStorage.setItem(TV_AUTO_REFRESH_KEY, String(autoRefreshSeconds));
    } catch {
      // ignore
    }
  }, [autoRefreshSeconds]);

  // Update timestamp whenever live processes data changes (e.g., via SSE)
  useEffect(() => {
    setLastUpdatedAt(new Date());
  }, [processes]);

  // Live clock
  useEffect(() => {
    const t = setInterval(() => setNowClock(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const triggerManualRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await serverSyncService.refreshWorkspace();
      setLastUpdatedAt(new Date());
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  // Periodic automatic data refresh
  useEffect(() => {
    if (autoRefreshSeconds <= 0) return;
    const t = setInterval(() => {
      void triggerManualRefresh();
    }, autoRefreshSeconds * 1000);
    return () => clearInterval(t);
  }, [autoRefreshSeconds, triggerManualRefresh]);

  // Auto-advance panels
  useEffect(() => {
    if (!isPlaying) {
      setProgress(0);
      return;
    }

    const tickMs = 100;
    const totalMs = intervalSeconds * 1000;
    let elapsed = 0;

    const timer = setInterval(() => {
      elapsed += tickMs;
      if (elapsed >= totalMs) {
        elapsed = 0;
        setProgress(0);
        setPanelIndex((prev) => (prev + 1) % TV_PANELS.length);
      } else {
        setProgress((elapsed / totalMs) * 100);
      }
    }, tickMs);

    return () => clearInterval(timer);
  }, [isPlaying, intervalSeconds, panelIndex]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) {
        onExit();
      } else if (e.key === 'ArrowRight') {
        setPanelIndex((prev) => (prev + 1) % TV_PANELS.length);
        setProgress(0);
      } else if (e.key === 'ArrowLeft') {
        setPanelIndex((prev) => (prev - 1 + TV_PANELS.length) % TV_PANELS.length);
        setProgress(0);
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onExit]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current?.requestFullscreen) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // ignore restricted iframe fullscreen rejection
    }
  };

  // Distinct units (empresa) & team analysts (responsavel)
  const uniqueUnits = useMemo(
    () => Array.from(new Set(processes.map((p) => p.empresa).filter(Boolean))).sort(),
    [processes]
  );

  const uniqueTeams = useMemo(
    () => Array.from(new Set(processes.map((p) => p.responsavel).filter(Boolean))).sort(),
    [processes]
  );

  // Scope-filtered processes
  const scopedProcesses = useMemo(() => {
    return processes.filter((p) => {
      if (unitFilter !== 'ALL' && p.empresa !== unitFilter) return false;
      if (teamFilter !== 'ALL' && p.responsavel !== teamFilter) return false;
      return true;
    });
  }, [processes, unitFilter, teamFilter]);

  const scopedKPIs = useMemo(() => calculateKPIs(scopedProcesses), [scopedProcesses]);

  const todayStr = getLocalTodayIso();
  const nowMs = nowClock.getTime();

  const activeProcesses = useMemo(() => {
    return scopedProcesses
      .filter(
        (p) => p.status !== ProcessStatus.FINALIZADO && p.status !== ProcessStatus.CANCELADO
      )
      .slice()
      .sort((a, b) => {
        const alertA = getProcessAlertInfo(a, todayStr).hasAlert;
        const alertB = getProcessAlertInfo(b, todayStr).hasAlert;
        if (alertA !== alertB) return alertA ? -1 : 1;
        const da = a.embarque || a.previsao || '9999-12-31';
        const db = b.embarque || b.previsao || '9999-12-31';
        return da.localeCompare(db);
      });
  }, [scopedProcesses, todayStr]);

  // Pagination for Carteira table (10 rows per page so TV font stays large and clean)
  const CARTEIRA_PAGE_SIZE = 10;
  const carteiraTotalPages = Math.max(
    1,
    Math.ceil(activeProcesses.length / CARTEIRA_PAGE_SIZE)
  );

  useEffect(() => {
    if (carteiraPage >= carteiraTotalPages) {
      setCarteiraPage(0);
    }
  }, [carteiraPage, carteiraTotalPages]);

  const visibleCarteiraRows = useMemo(() => {
    const start = carteiraPage * CARTEIRA_PAGE_SIZE;
    return activeProcesses.slice(start, start + CARTEIRA_PAGE_SIZE);
  }, [activeProcesses, carteiraPage]);

  // Overdue / Alerts & Stalled processes + Critical Tasks
  const criticalMetrics = useMemo(() => {
    const overdueTasks: {
      process: ExportProcess;
      title: string;
      responsavel: string;
      prazo: string;
      daysOverdue: number;
    }[] = [];

    const attentionTasks: {
      process: ExportProcess;
      title: string;
      responsavel: string;
      prazo: string;
      daysUntil: number;
      reason: string;
    }[] = [];

    const stalledProcesses: {
      process: ExportProcess;
      daysWithoutUpdate: number;
      level: 'ATENCAO' | 'PARADO';
    }[] = [];

    let alertProcessCount = 0;

    activeProcesses.forEach((proc) => {
      const alertInfo = getProcessAlertInfo(proc, todayStr);
      if (alertInfo.hasAlert) alertProcessCount++;

      const inactivity = getProcessInactivityInfo(proc, inactivityThresholds, nowMs);
      if (inactivity.level === 'PARADO' || inactivity.level === 'ATENCAO') {
        stalledProcesses.push({
          process: proc,
          daysWithoutUpdate: inactivity.daysWithoutUpdate,
          level: inactivity.level,
        });
      }

      if (alertInfo.isShipmentOverdue) {
        attentionTasks.push({
          process: proc,
          title: 'Previsão de embarque vencida',
          responsavel: proc.responsavel,
          prazo: alertInfo.shipmentDate,
          daysUntil: -alertInfo.shipmentDaysOverdue,
          reason: `Embarque vencido há ${alertInfo.shipmentDaysOverdue}d`,
        });
      }

      (proc.checklist || []).forEach((task) => {
        if (task.completed) return;
        if (task.prazo) {
          const diffDays = diffOperationalCalendarDays(todayStr, task.prazo);
          if (diffDays < 0) {
            overdueTasks.push({
              process: proc,
              title: task.title,
              responsavel: task.responsavel || proc.responsavel,
              prazo: task.prazo,
              daysOverdue: Math.abs(diffDays),
            });
          } else if (diffDays <= 3) {
            attentionTasks.push({
              process: proc,
              title: task.title,
              responsavel: task.responsavel || proc.responsavel,
              prazo: task.prazo,
              daysUntil: diffDays,
              reason:
                diffDays === 0
                  ? 'Vence hoje'
                  : diffDays === 1
                  ? 'Vence amanhã'
                  : `Vence em ${diffDays}d`,
            });
          }
        } else if (!task.responsavel) {
          attentionTasks.push({
            process: proc,
            title: task.title,
            responsavel: 'Sem responsável',
            prazo: '',
            daysUntil: 99,
            reason: 'Sem prazo e sem responsável',
          });
        }
      });
    });

    overdueTasks.sort((a, b) => b.daysOverdue - a.daysOverdue);
    stalledProcesses.sort((a, b) => b.daysWithoutUpdate - a.daysWithoutUpdate);
    attentionTasks.sort((a, b) => a.daysUntil - b.daysUntil);

    return {
      overdueTasks,
      stalledProcesses,
      attentionTasks,
      alertProcessCount,
    };
  }, [activeProcesses, todayStr, inactivityThresholds, nowMs]);

  // Próximos Embarques: 7, 15 (8-15) and 30 (16-30) days buckets
  const shipmentBuckets = useMemo(() => {
    const overdue: { proc: ExportProcess; shipDate: string; diffDays: number }[] = [];
    const days7: { proc: ExportProcess; shipDate: string; diffDays: number }[] = [];
    const days15: { proc: ExportProcess; shipDate: string; diffDays: number }[] = [];
    const days30: { proc: ExportProcess; shipDate: string; diffDays: number }[] = [];

    activeProcesses.forEach((proc) => {
      const shipDate = proc.embarque || proc.previsao || '';
      if (!shipDate) return;
      const diffDays = diffOperationalCalendarDays(todayStr, shipDate);

      if (diffDays < 0) {
        overdue.push({ proc, shipDate, diffDays });
      } else if (diffDays <= 7) {
        days7.push({ proc, shipDate, diffDays });
      } else if (diffDays <= 15) {
        days15.push({ proc, shipDate, diffDays });
      } else if (diffDays <= 30) {
        days30.push({ proc, shipDate, diffDays });
      }
    });

    const sortByDate = (
      a: { shipDate: string; diffDays: number },
      b: { shipDate: string; diffDays: number }
    ) => a.diffDays - b.diffDays;

    overdue.sort(sortByDate);
    days7.sort(sortByDate);
    days15.sort(sortByDate);
    days30.sort(sortByDate);

    return { overdue, days7, days15, days30 };
  }, [activeProcesses, todayStr]);

  const formatMoney = (val: number, customCurrency?: string) => {
    if (hideFinancials) return '••••••••';
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: customCurrency || currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val || 0);
  };

  const activePanel = TV_PANELS[panelIndex] || TV_PANELS[0];

  const handleOpenProcess = (processId: string) => {
    onExit();
    onViewProcess(processId);
  };

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 bg-[#070A10] text-zinc-100 flex flex-col overflow-hidden selection:bg-yellow-400 selection:text-black"
    >
      {/* Top Progress Bar for Panel Auto-Rotation */}
      <div className="h-1.5 w-full bg-zinc-900 shrink-0">
        <div
          className="h-full bg-yellow-400 transition-all duration-100 ease-linear"
          style={{ width: `${isPlaying ? progress : 100}%` }}
        />
      </div>

      {/* TV Command Header */}
      <header className="px-6 lg:px-8 py-3 bg-zinc-950 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
        {/* Brand + Panel Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-4">
          <ProTorkLogo size="sm" variant="full" />

          <nav className="flex flex-wrap items-center gap-1.5 bg-zinc-900/80 p-1 rounded-xl border border-zinc-800">
            {TV_PANELS.map((panel, idx) => {
              const Icon = panel.icon;
              const isCurrent = idx === panelIndex;
              return (
                <button
                  key={panel.id}
                  type="button"
                  onClick={() => {
                    setPanelIndex(idx);
                    setProgress(0);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs lg:text-sm font-black inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    isCurrent
                      ? 'bg-yellow-400 text-black'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-800/70'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{panel.shortTitle}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right Controls: Unit/Team Filters, Hide Financials, Refresh, Clock, Playback */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Unit Filter */}
          <div className="inline-flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 rounded-xl px-2.5 py-1.5">
            <Building2 className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
            <select
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              title="Filtrar por unidade / empresa"
              className="bg-transparent text-xs font-bold text-zinc-100 focus:outline-none cursor-pointer max-w-[130px]"
            >
              <option value="ALL" className="bg-zinc-950">
                Unidade: Todas
              </option>
              {uniqueUnits.map((u) => (
                <option key={u} value={u} className="bg-zinc-950">
                  {u}
                </option>
              ))}
            </select>
          </div>

          {/* Team / Analyst Filter */}
          <div className="inline-flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 rounded-xl px-2.5 py-1.5">
            <Users className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
            <select
              value={teamFilter}
              onChange={(e) => setTeamFilter(e.target.value)}
              title="Filtrar por equipe / responsável"
              className="bg-transparent text-xs font-bold text-zinc-100 focus:outline-none cursor-pointer max-w-[140px]"
            >
              <option value="ALL" className="bg-zinc-950">
                Equipe: Todos
              </option>
              {uniqueTeams.map((t) => (
                <option key={t} value={t} className="bg-zinc-950">
                  {t}
                </option>
              ))}
            </select>
          </div>

          {/* Hide Financial Values Toggle */}
          <button
            type="button"
            onClick={() => setHideFinancials((prev) => !prev)}
            title="Ocultar ou exibir valores financeiros na TV"
            className={`px-3 py-1.5 rounded-xl border font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              hideFinancials
                ? 'bg-amber-950/60 border-amber-500/60 text-amber-300'
                : 'bg-zinc-900 border-zinc-700 text-zinc-200 hover:border-zinc-500'
            }`}
          >
            {hideFinancials ? (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                <span>Valores Ocultos</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5 text-emerald-400" />
                <span>Valores Visíveis</span>
              </>
            )}
          </button>

          {/* Auto-Refresh & Last Updated Timestamp */}
          <div className="inline-flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded-xl px-2.5 py-1.5">
            <button
              type="button"
              onClick={() => void triggerManualRefresh()}
              title="Atualizar dados agora"
              className="text-yellow-400 hover:text-yellow-300 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
            <div className="leading-tight">
              <span className="block text-[9px] uppercase tracking-wider text-zinc-500 font-bold">
                Atualizado às
              </span>
              <span className="font-mono font-bold text-zinc-200 tabular-nums">
                {lastUpdatedAt.toLocaleTimeString('pt-BR', {
                  timeZone: OPERATIONAL_TIMEZONE,
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </span>
            </div>
            <select
              value={autoRefreshSeconds}
              onChange={(e) => setAutoRefreshSeconds(Number(e.target.value))}
              title="Frequência de atualização automática dos dados"
              className="bg-zinc-950 border border-zinc-800 rounded-lg px-1.5 py-0.5 text-[11px] font-bold text-zinc-300 focus:outline-none cursor-pointer"
            >
              <option value={15}>Sync 15s</option>
              <option value={30}>Sync 30s</option>
              <option value={60}>Sync 60s</option>
              <option value={0}>Sync Manual</option>
            </select>
          </div>

          {/* Rotation Interval */}
          <select
            value={intervalSeconds}
            onChange={(e) => {
              setIntervalSeconds(Number(e.target.value));
              setProgress(0);
            }}
            title="Tempo de alternância entre painéis"
            className="px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white font-bold cursor-pointer"
          >
            <option value={10}>10s / painel</option>
            <option value={15}>15s / painel</option>
            <option value={20}>20s / painel</option>
            <option value={30}>30s / painel</option>
            <option value={45}>45s / painel</option>
            <option value={60}>60s / painel</option>
          </select>

          {/* Playback Controls */}
          <div className="flex items-center bg-zinc-900 border border-zinc-700 rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => {
                setPanelIndex((prev) => (prev - 1 + TV_PANELS.length) % TV_PANELS.length);
                setProgress(0);
              }}
              className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-300 hover:text-white cursor-pointer"
              title="Painel Anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="p-1.5 rounded-lg bg-yellow-400 text-black hover:bg-yellow-300 cursor-pointer mx-0.5"
              title={isPlaying ? 'Pausar alternância' : 'Retomar alternância'}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setPanelIndex((prev) => (prev + 1) % TV_PANELS.length);
                setProgress(0);
              }}
              className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-300 hover:text-white cursor-pointer"
              title="Próximo Painel"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Clock */}
          <div className="hidden 2xl:flex flex-col items-end px-2 font-mono tabular-nums">
            <span className="text-lg font-black text-white leading-none">
              {nowClock.toLocaleTimeString('pt-BR', {
                timeZone: OPERATIONAL_TIMEZONE,
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
            <span className="text-[10px] text-zinc-400">
              {nowClock.toLocaleDateString('pt-BR', { timeZone: OPERATIONAL_TIMEZONE })}
            </span>
          </div>

          {/* Fullscreen & Exit */}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-300 hover:text-yellow-400 cursor-pointer"
            title="Tela Cheia"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onExit}
            className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-rose-950 border border-zinc-700 hover:border-rose-600 text-zinc-200 hover:text-rose-200 font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <X className="w-4 h-4" />
            <span>Sair da TV</span>
          </button>
        </div>
      </header>

      {/* Main Widescreen Stage */}
      <main className="flex-1 w-full px-6 lg:px-10 py-5 overflow-y-auto flex flex-col gap-5">
        {/* Panel Title Strip */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-zinc-800/80 pb-3 shrink-0">
          <div>
            <h1 className="text-2xl lg:text-3xl font-black text-white tracking-tight">
              {activePanel.title}
            </h1>
            <p className="text-sm lg:text-base text-zinc-400 mt-0.5">{activePanel.subtitle}</p>
          </div>
          <div className="flex items-center gap-4 text-xs lg:text-sm font-mono text-zinc-400 tabular-nums">
            <span>
              Unidade: <strong className="text-zinc-200">{unitFilter === 'ALL' ? 'Todas' : unitFilter}</strong>
            </span>
            <span>·</span>
            <span>
              Equipe: <strong className="text-zinc-200">{teamFilter === 'ALL' ? 'Todos' : teamFilter}</strong>
            </span>
            <span>·</span>
            <span className="text-yellow-400 font-bold">
              Painel {panelIndex + 1}/{TV_PANELS.length}
            </span>
          </div>
        </div>

        {/* ======================================================
            PAINEL 1: VISÃO GERAL
           ====================================================== */}
        {activePanel.id === 'VISAO_GERAL' && (
          <div className="flex-1 flex flex-col gap-5">
            {/* 4 Giant KPI Tiles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
              <div className="p-6 rounded-2xl bg-zinc-950 border border-zinc-800 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-sm lg:text-base font-bold uppercase tracking-wider text-zinc-400">
                    Processos Ativos
                  </span>
                  <FolderKanban className="w-6 h-6 text-yellow-400" />
                </div>
                <p className="text-5xl lg:text-6xl font-black text-yellow-400 font-mono tabular-nums mt-3">
                  {scopedKPIs.processosAtivos}
                </p>
                <p className="text-sm text-zinc-400 mt-2 tabular-nums">
                  {scopedKPIs.totalProcessos} processos totais registrados
                </p>
              </div>

              <div
                className={`p-6 rounded-2xl border flex flex-col justify-between ${
                  criticalMetrics.alertProcessCount > 0 || scopedKPIs.emAtraso > 0
                    ? 'bg-rose-950/25 border-rose-500/60'
                    : 'bg-zinc-950 border-zinc-800'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm lg:text-base font-bold uppercase tracking-wider text-rose-300">
                    Processos em Atraso
                  </span>
                  <AlertTriangle
                    className={`w-6 h-6 ${
                      criticalMetrics.alertProcessCount > 0 ? 'text-rose-400' : 'text-zinc-500'
                    }`}
                  />
                </div>
                <p
                  className={`text-5xl lg:text-6xl font-black font-mono tabular-nums mt-3 ${
                    criticalMetrics.alertProcessCount > 0 ? 'text-rose-400' : 'text-zinc-200'
                  }`}
                >
                  {criticalMetrics.alertProcessCount}
                </p>
                <p className="text-sm text-rose-200/80 mt-2 tabular-nums">
                  {criticalMetrics.overdueTasks.length} tarefa(s) vencida(s) ·{' '}
                  {criticalMetrics.stalledProcesses.filter((s) => s.level === 'PARADO').length}{' '}
                  parado(s)
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-zinc-950 border border-zinc-800 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-sm lg:text-base font-bold uppercase tracking-wider text-emerald-300">
                    Finalizados
                  </span>
                  <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                </div>
                <p className="text-5xl lg:text-6xl font-black text-emerald-400 font-mono tabular-nums mt-3">
                  {scopedKPIs.concluidos}
                </p>
                <p className="text-sm text-zinc-400 mt-2 tabular-nums">
                  Lead time médio: {scopedKPIs.tempoMedioDias} dias
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-zinc-950 border border-zinc-800 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-sm lg:text-base font-bold uppercase tracking-wider text-zinc-400">
                    Volume FOB Total
                  </span>
                  <DollarSign className="w-6 h-6 text-emerald-400" />
                </div>
                <p className="text-3xl lg:text-4xl xl:text-5xl font-black text-white font-mono tabular-nums mt-3 truncate">
                  {formatMoney(scopedKPIs.valorFOBTotal)}
                </p>
                <p className="text-sm text-zinc-400 mt-2 tabular-nums">
                  {hideFinancials
                    ? 'Valores financeiros ocultados no modo TV'
                    : `CIF Vigente: ${formatMoney(scopedKPIs.valorCIFTotal)}`}
                </p>
              </div>
            </div>

            {/* Lower Grid: Pipeline Stages + Top Countries & Modals */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 flex-1">
              {/* Pipeline Distribution */}
              <div className="xl:col-span-7 bg-zinc-950 border border-zinc-800 rounded-2xl p-6 flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg lg:text-xl font-black text-white">
                    Distribuição por Etapa do Pipeline
                  </h2>
                  <span className="text-sm font-mono text-zinc-400 tabular-nums">
                    {activeProcesses.length} ativos
                  </span>
                </div>

                <div className="space-y-3.5">
                  {ACTIVE_PIPELINE_STAGES.map((stage) => {
                    const cfg = STATUS_CONFIGS[stage];
                    const stageProcs = activeProcesses.filter((p) => p.status === stage);
                    const pct =
                      activeProcesses.length > 0
                        ? Math.round((stageProcs.length / activeProcesses.length) * 100)
                        : 0;
                    const stageFob = stageProcs.reduce((s, p) => s + (p.valorFOB || 0), 0);

                    return (
                      <div key={stage} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm lg:text-base">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="w-3 h-3 rounded-xs shrink-0"
                              style={{ backgroundColor: cfg.color }}
                            />
                            <span className="font-bold text-zinc-100">{cfg.label}</span>
                          </div>
                          <div className="flex items-center gap-4 font-mono tabular-nums">
                            {!hideFinancials && (
                              <span className="text-zinc-400 text-sm">
                                {formatMoney(stageFob)}
                              </span>
                            )}
                            <span className="font-black text-white min-w-[36px] text-right">
                              {stageProcs.length}
                            </span>
                          </div>
                        </div>
                        <div className="h-2.5 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.max(stageProcs.length > 0 ? 4 : 0, pct)}%`,
                              backgroundColor: cfg.color,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Top Destinos & Modais */}
              <div className="xl:col-span-5 flex flex-col gap-5">
                <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6 flex-1 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg lg:text-xl font-black text-white flex items-center gap-2">
                      <Globe2 className="w-5 h-5 text-yellow-400" />
                      <span>Principais Destinos</span>
                    </h2>
                    <span className="text-sm font-mono text-zinc-400 tabular-nums">
                      {scopedKPIs.paisesAtendidos} países
                    </span>
                  </div>

                  {scopedKPIs.topPaises.length === 0 ? (
                    <p className="text-sm text-zinc-500">Sem destinos registrados.</p>
                  ) : (
                    <div className="space-y-3">
                      {scopedKPIs.topPaises.slice(0, 5).map((item, idx) => (
                        <div
                          key={item.pais}
                          className="flex items-center justify-between text-sm lg:text-base py-1.5 border-b border-zinc-800/70 last:border-0"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="font-mono text-zinc-500 font-bold w-5">
                              {idx + 1}.
                            </span>
                            <span className="font-bold text-white truncate">{item.pais}</span>
                          </div>
                          <div className="flex items-center gap-3 font-mono tabular-nums shrink-0">
                            {!hideFinancials && (
                              <span className="text-yellow-400 font-bold">
                                {formatMoney(item.totalFOB)}
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-200 font-bold text-xs">
                              {item.count} proc.
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6 space-y-3">
                  <h2 className="text-lg font-black text-white">Modalidades Ativas</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {(Object.keys(MODAL_LABELS) as TransportModal[]).map((mod) => {
                      const count = scopedKPIs.proporcaoModais[mod] || 0;
                      return (
                        <div
                          key={mod}
                          className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-between"
                        >
                          <span className="text-sm font-bold text-zinc-300">
                            {MODAL_LABELS[mod]}
                          </span>
                          <span className="font-mono text-lg font-black text-yellow-400 tabular-nums">
                            {count}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================
            PAINEL 2: CARTEIRA DE EXPORTAÇÕES
           ====================================================== */}
        {activePanel.id === 'CARTEIRA' && (
          <div className="flex-1 bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden flex flex-col">
            <div className="px-6 py-3.5 border-b border-zinc-800 flex items-center justify-between gap-4 bg-zinc-900/50">
              <div className="flex items-center gap-3 text-sm lg:text-base">
                <span className="font-black text-white">
                  Processos Ativos:{' '}
                  <span className="text-yellow-400 font-mono tabular-nums">
                    {activeProcesses.length}
                  </span>
                </span>
                <span className="text-zinc-600">·</span>
                <span className="text-zinc-300 font-semibold">
                  Em alerta:{' '}
                  <strong className="text-rose-400 font-mono tabular-nums">
                    {criticalMetrics.alertProcessCount}
                  </strong>
                </span>
              </div>

              {carteiraTotalPages > 1 && (
                <div className="flex items-center gap-2 text-xs lg:text-sm">
                  <button
                    type="button"
                    onClick={() =>
                      setCarteiraPage((p) => (p - 1 + carteiraTotalPages) % carteiraTotalPages)
                    }
                    className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-yellow-400 text-zinc-200 cursor-pointer"
                  >
                    Anterior
                  </button>
                  <span className="font-mono text-zinc-300 font-bold tabular-nums">
                    Página {carteiraPage + 1} de {carteiraTotalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCarteiraPage((p) => (p + 1) % carteiraTotalPages)}
                    className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-yellow-400 text-zinc-200 cursor-pointer"
                  >
                    Próxima
                  </button>
                </div>
              )}
            </div>

            {activeProcesses.length === 0 ? (
              <div className="flex-1 flex items-center justify-center p-12 text-zinc-400 text-lg font-bold">
                Nenhum processo ativo para os filtros selecionados.
              </div>
            ) : (
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-800 bg-zinc-900/70 text-xs lg:text-sm font-black uppercase tracking-wider text-zinc-400">
                      <th className="py-3.5 px-5">Processo</th>
                      <th className="py-3.5 px-4">Cliente</th>
                      <th className="py-3.5 px-4">Destino / Modal</th>
                      <th className="py-3.5 px-4">Etapa Atual</th>
                      <th className="py-3.5 px-4">Responsável</th>
                      <th className="py-3.5 px-4">Prev. Embarque</th>
                      <th className="py-3.5 px-4">Pendências</th>
                      {!hideFinancials && (
                        <th className="py-3.5 px-4 text-right">Valor FOB</th>
                      )}
                      <th className="py-3.5 px-5 text-right">Situação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/80 text-sm lg:text-base">
                    {visibleCarteiraRows.map((proc) => {
                      const cfg = STATUS_CONFIGS[proc.status];
                      const alertInfo = getProcessAlertInfo(proc, todayStr);
                      const inactivity = getProcessInactivityInfo(
                        proc,
                        inactivityThresholds,
                        nowMs
                      );
                      const pendingCount = (proc.checklist || []).filter(
                        (t) => !t.completed
                      ).length;
                      const shipDate = proc.embarque || proc.previsao || '';

                      return (
                        <tr
                          key={proc.id}
                          onClick={() => handleOpenProcess(proc.id)}
                          className={`cursor-pointer transition-colors ${
                            alertInfo.hasAlert
                              ? 'bg-rose-950/20 hover:bg-rose-950/35'
                              : inactivity.level === 'PARADO'
                              ? 'bg-orange-950/15 hover:bg-orange-950/30'
                              : 'hover:bg-zinc-900/70'
                          }`}
                        >
                          <td className="py-3.5 px-5 font-mono font-black text-yellow-400 whitespace-nowrap">
                            {proc.id}
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-bold text-white truncate max-w-[240px]">
                              {proc.cliente}
                            </p>
                            <p className="text-xs text-zinc-400 truncate max-w-[240px]">
                              {proc.produto || proc.cargas || proc.empresa}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="font-bold text-zinc-100">
                              {proc.pais || proc.paisDestino}
                            </span>
                            <span className="text-zinc-500 mx-1.5">·</span>
                            <span className="text-zinc-300 text-sm">
                              {MODAL_LABELS[proc.modal] || proc.modal}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="inline-flex items-center gap-2 font-bold text-zinc-100">
                              <span
                                className="w-2.5 h-2.5 rounded-xs shrink-0"
                                style={{ backgroundColor: cfg.color }}
                              />
                              <span>{cfg.label}</span>
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-zinc-200 font-semibold whitespace-nowrap">
                            {proc.responsavel}
                          </td>
                          <td
                            className={`py-3.5 px-4 font-mono font-bold tabular-nums whitespace-nowrap ${
                              alertInfo.isShipmentOverdue ? 'text-rose-400' : 'text-zinc-200'
                            }`}
                          >
                            {shipDate ? formatIsoToBR(shipDate) : 'A definir'}
                          </td>
                          <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap">
                            <span
                              className={
                                alertInfo.overdueTasksCount > 0
                                  ? 'text-rose-400 font-black'
                                  : pendingCount > 0
                                  ? 'text-yellow-400 font-bold'
                                  : 'text-emerald-400 font-bold'
                              }
                            >
                              {pendingCount} aberta(s)
                            </span>
                          </td>
                          {!hideFinancials && (
                            <td className="py-3.5 px-4 text-right font-mono font-black text-white tabular-nums whitespace-nowrap">
                              {formatMoney(proc.valorFOB, proc.moeda)}
                            </td>
                          )}
                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            {alertInfo.hasAlert ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-950/70 border border-rose-500/50 text-rose-300 text-xs font-black">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>Atrasado</span>
                              </span>
                            ) : inactivity.level === 'PARADO' ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-orange-950/70 border border-orange-500/50 text-orange-300 text-xs font-black">
                                <PauseCircle className="w-3.5 h-3.5" />
                                <span>Parado {inactivity.daysWithoutUpdate}d</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-950/50 border border-emerald-500/40 text-emerald-300 text-xs font-bold">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Em dia</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ======================================================
            PAINEL 3: PRÓXIMOS EMBARQUES (7, 15, 30 DIAS)
           ====================================================== */}
        {activePanel.id === 'PROXIMOS_EMBARQUES' && (
          <div className="flex-1 flex flex-col gap-5">
            {/* Overdue Alert Strip if any */}
            {shipmentBuckets.overdue.length > 0 && (
              <div className="px-5 py-3.5 rounded-2xl bg-rose-950/40 border border-rose-500/60 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <AlertTriangle className="w-6 h-6 text-rose-400 shrink-0" />
                  <p className="text-base lg:text-lg font-black text-rose-200">
                    {shipmentBuckets.overdue.length} processo(s) com previsão de embarque vencida
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {shipmentBuckets.overdue.slice(0, 5).map(({ proc, shipDate, diffDays }) => (
                    <button
                      key={proc.id}
                      type="button"
                      onClick={() => handleOpenProcess(proc.id)}
                      className="px-3 py-1 rounded-lg bg-rose-950 border border-rose-500/50 text-xs lg:text-sm font-bold text-rose-200 hover:bg-rose-900 cursor-pointer tabular-nums"
                    >
                      {proc.id} · {formatIsoToBR(shipDate)} ({Math.abs(diffDays)}d atrás)
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 3 Schedule Columns: 7, 15, 30 Days */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 flex-1">
              {[
                {
                  title: 'Próximos 7 Dias',
                  subtitle: 'Janela imediata (0 a 7 dias)',
                  items: shipmentBuckets.days7,
                  accentBorder: 'border-yellow-400/50',
                  accentText: 'text-yellow-400',
                },
                {
                  title: 'Próximos 15 Dias',
                  subtitle: 'Janela intermediária (8 a 15 dias)',
                  items: shipmentBuckets.days15,
                  accentBorder: 'border-sky-500/40',
                  accentText: 'text-sky-400',
                },
                {
                  title: 'Próximos 30 Dias',
                  subtitle: 'Planejamento mensal (16 a 30 dias)',
                  items: shipmentBuckets.days30,
                  accentBorder: 'border-emerald-500/40',
                  accentText: 'text-emerald-400',
                },
              ].map((bucket) => {
                const bucketFob = bucket.items.reduce(
                  (sum, it) => sum + (it.proc.valorFOB || 0),
                  0
                );
                return (
                  <div
                    key={bucket.title}
                    className={`bg-zinc-950 border ${bucket.accentBorder} rounded-2xl flex flex-col overflow-hidden`}
                  >
                    <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between gap-3 bg-zinc-900/50">
                      <div>
                        <h2 className={`text-xl font-black ${bucket.accentText}`}>
                          {bucket.title}
                        </h2>
                        <p className="text-xs lg:text-sm text-zinc-400">{bucket.subtitle}</p>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <span className="text-2xl lg:text-3xl font-black text-white block leading-none">
                          {bucket.items.length}
                        </span>
                        {!hideFinancials && (
                          <span className="text-xs text-zinc-400 mt-1 block">
                            {formatMoney(bucketFob)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-4 space-y-3 overflow-y-auto flex-1">
                      {bucket.items.length === 0 ? (
                        <div className="p-8 text-center text-zinc-500 text-sm lg:text-base border border-dashed border-zinc-800 rounded-xl">
                          Nenhum embarque programado nesta janela.
                        </div>
                      ) : (
                        bucket.items.map(({ proc, shipDate, diffDays }) => (
                          <div
                            key={proc.id}
                            onClick={() => handleOpenProcess(proc.id)}
                            className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-yellow-400/50 cursor-pointer transition-colors space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-base font-black text-yellow-400">
                                {proc.id}
                              </span>
                              <span
                                className={`font-mono text-sm font-black px-2.5 py-0.5 rounded tabular-nums ${
                                  diffDays === 0
                                    ? 'bg-amber-500 text-black'
                                    : 'bg-zinc-950 border border-zinc-700 text-zinc-100'
                                }`}
                              >
                                {formatIsoToBR(shipDate)} ·{' '}
                                {diffDays === 0 ? 'HOJE' : `Em ${diffDays}d`}
                              </span>
                            </div>

                            <h3 className="text-base lg:text-lg font-extrabold text-white truncate">
                              {proc.cliente}
                            </h3>

                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs lg:text-sm text-zinc-300 pt-1 border-t border-zinc-800/80">
                              <span>
                                <strong>{proc.pais || proc.paisDestino}</strong> ·{' '}
                                {MODAL_LABELS[proc.modal] || proc.modal}
                              </span>
                              <span className="text-zinc-400">
                                {STATUS_CONFIGS[proc.status].label} · {proc.responsavel}
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ======================================================
            PAINEL 4: PENDÊNCIAS CRÍTICAS
           ====================================================== */}
        {activePanel.id === 'PENDENCIAS_CRITICAS' && (
          <div className="flex-1 flex flex-col gap-5">
            {/* Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-rose-950/30 border border-rose-500/50 flex items-center justify-between">
                <div>
                  <span className="text-xs lg:text-sm font-bold uppercase tracking-wider text-rose-300">
                    Tarefas Vencidas
                  </span>
                  <p className="text-3xl lg:text-4xl font-black text-rose-400 font-mono tabular-nums mt-1">
                    {criticalMetrics.overdueTasks.length}
                  </p>
                </div>
                <AlertTriangle className="w-8 h-8 text-rose-400" />
              </div>

              <div className="p-4 rounded-2xl bg-orange-950/25 border border-orange-500/50 flex items-center justify-between">
                <div>
                  <span className="text-xs lg:text-sm font-bold uppercase tracking-wider text-orange-300">
                    Processos Parados / Atenção
                  </span>
                  <p className="text-3xl lg:text-4xl font-black text-orange-300 font-mono tabular-nums mt-1">
                    {criticalMetrics.stalledProcesses.length}
                  </p>
                </div>
                <PauseCircle className="w-8 h-8 text-orange-400" />
              </div>

              <div className="p-4 rounded-2xl bg-amber-950/20 border border-amber-500/45 flex items-center justify-between">
                <div>
                  <span className="text-xs lg:text-sm font-bold uppercase tracking-wider text-amber-300">
                    Atenção Imediata
                  </span>
                  <p className="text-3xl lg:text-4xl font-black text-amber-300 font-mono tabular-nums mt-1">
                    {criticalMetrics.attentionTasks.length}
                  </p>
                </div>
                <CalendarClock className="w-8 h-8 text-amber-400" />
              </div>
            </div>

            {/* 3 Critical Columns */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 flex-1">
              {/* Col 1: Tarefas Vencidas */}
              <div className="bg-zinc-950 border border-rose-500/40 rounded-2xl flex flex-col overflow-hidden">
                <div className="px-5 py-4 border-b border-zinc-800 bg-rose-950/25 flex items-center justify-between">
                  <h2 className="text-lg lg:text-xl font-black text-rose-300 flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-rose-400" />
                    <span>Tarefas Vencidas</span>
                  </h2>
                  <span className="font-mono text-xl font-black text-rose-400 tabular-nums">
                    {criticalMetrics.overdueTasks.length}
                  </span>
                </div>
                <div className="p-4 space-y-2.5 overflow-y-auto flex-1">
                  {criticalMetrics.overdueTasks.length === 0 ? (
                    <div className="p-8 text-center text-emerald-400 text-sm lg:text-base font-bold">
                      Nenhuma tarefa vencida no momento.
                    </div>
                  ) : (
                    criticalMetrics.overdueTasks.slice(0, 12).map((item, i) => (
                      <div
                        key={`${item.process.id}-${i}`}
                        onClick={() => handleOpenProcess(item.process.id)}
                        className="p-3.5 rounded-xl bg-zinc-900 border border-rose-500/35 hover:border-rose-400 cursor-pointer space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-sm font-black text-yellow-400">
                            {item.process.id}
                          </span>
                          <span className="font-mono text-xs font-black text-rose-300 bg-rose-950 px-2 py-0.5 rounded border border-rose-500/40 tabular-nums">
                            {formatIsoToBR(item.prazo)} · -{item.daysOverdue}d
                          </span>
                        </div>
                        <p className="text-sm lg:text-base font-bold text-white leading-snug">
                          {item.title}
                        </p>
                        <p className="text-xs text-zinc-400">
                          {item.process.cliente} · Resp.:{' '}
                          <strong className="text-zinc-200">{item.responsavel}</strong>
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Col 2: Processos Parados */}
              <div className="bg-zinc-950 border border-orange-500/40 rounded-2xl flex flex-col overflow-hidden">
                <div className="px-5 py-4 border-b border-zinc-800 bg-orange-950/20 flex items-center justify-between">
                  <h2 className="text-lg lg:text-xl font-black text-orange-300 flex items-center gap-2">
                    <PauseCircle className="w-5 h-5 text-orange-400" />
                    <span>Processos Parados</span>
                  </h2>
                  <span className="font-mono text-xl font-black text-orange-300 tabular-nums">
                    {criticalMetrics.stalledProcesses.length}
                  </span>
                </div>
                <div className="p-4 space-y-2.5 overflow-y-auto flex-1">
                  {criticalMetrics.stalledProcesses.length === 0 ? (
                    <div className="p-8 text-center text-emerald-400 text-sm lg:text-base font-bold">
                      Todos os processos estão recebendo atualizações recentes.
                    </div>
                  ) : (
                    criticalMetrics.stalledProcesses.slice(0, 12).map((item) => (
                      <div
                        key={item.process.id}
                        onClick={() => handleOpenProcess(item.process.id)}
                        className="p-3.5 rounded-xl bg-zinc-900 border border-orange-500/35 hover:border-orange-400 cursor-pointer space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-sm font-black text-yellow-400">
                            {item.process.id}
                          </span>
                          <span
                            className={`font-mono text-xs font-black px-2 py-0.5 rounded border tabular-nums ${
                              item.level === 'PARADO'
                                ? 'bg-orange-950 text-orange-300 border-orange-500/50'
                                : 'bg-amber-950 text-amber-300 border-amber-500/50'
                            }`}
                          >
                            {item.level === 'PARADO' ? 'PARADO' : 'ATENÇÃO'} ·{' '}
                            {item.daysWithoutUpdate}d
                          </span>
                        </div>
                        <p className="text-sm lg:text-base font-bold text-white truncate">
                          {item.process.cliente}
                        </p>
                        <p className="text-xs text-zinc-400">
                          Etapa: <strong className="text-zinc-200">{STATUS_CONFIGS[item.process.status].label}</strong> ·{' '}
                          Resp.: <strong className="text-zinc-200">{item.process.responsavel}</strong>
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Col 3: Atividades que Precisam de Atenção */}
              <div className="bg-zinc-950 border border-amber-500/40 rounded-2xl flex flex-col overflow-hidden">
                <div className="px-5 py-4 border-b border-zinc-800 bg-amber-950/20 flex items-center justify-between">
                  <h2 className="text-lg lg:text-xl font-black text-amber-300 flex items-center gap-2">
                    <Clock className="w-5 h-5 text-amber-400" />
                    <span>Precisam de Atenção</span>
                  </h2>
                  <span className="font-mono text-xl font-black text-amber-300 tabular-nums">
                    {criticalMetrics.attentionTasks.length}
                  </span>
                </div>
                <div className="p-4 space-y-2.5 overflow-y-auto flex-1">
                  {criticalMetrics.attentionTasks.length === 0 ? (
                    <div className="p-8 text-center text-emerald-400 text-sm lg:text-base font-bold">
                      Nenhuma atividade crítica próxima do vencimento.
                    </div>
                  ) : (
                    criticalMetrics.attentionTasks.slice(0, 12).map((item, i) => (
                      <div
                        key={`${item.process.id}-att-${i}`}
                        onClick={() => handleOpenProcess(item.process.id)}
                        className="p-3.5 rounded-xl bg-zinc-900 border border-amber-500/35 hover:border-amber-400 cursor-pointer space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-sm font-black text-yellow-400">
                            {item.process.id}
                          </span>
                          <span className="font-mono text-xs font-black text-amber-200 bg-amber-950 px-2 py-0.5 rounded border border-amber-500/40 tabular-nums">
                            {item.reason}
                          </span>
                        </div>
                        <p className="text-sm lg:text-base font-bold text-white leading-snug">
                          {item.title}
                        </p>
                        <p className="text-xs text-zinc-400">
                          {item.process.cliente} · Resp.:{' '}
                          <strong className="text-zinc-200">{item.responsavel}</strong>
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
