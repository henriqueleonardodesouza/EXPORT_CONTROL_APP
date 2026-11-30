import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  ExportProcess,
  KPIStats,
  ProcessStatus,
  Currency,
} from '../../types/exportProcess';
import {
  calculateKPIs,
  getLocalTodayIso,
  getProcessAlertInfo,
  getProcessInactivityInfo,
} from '../../domain/usecases/exportUseCases';
import { serverSyncService } from '../../data/sync/ServerSyncService';
import { ProTorkLogo } from '../common/ProTorkLogo';
import { diffOperationalCalendarDays, OPERATIONAL_TIMEZONE } from '../../utils/dateUtils';
import {
  AttentionTaskItem,
  CriticalMetrics,
  loadBooleanPref,
  loadInactivityThresholds,
  loadNumberPref,
  OverdueTaskItem,
  ShipmentBucketEntry,
  ShipmentBuckets,
  StalledProcessItem,
  TV_AUTO_REFRESH_KEY,
  TV_HIDE_FIN_KEY,
  TV_INTERVAL_KEY,
  TV_PANELS,
} from './presentation/tvPresentationTypes';
import { TvOverviewSlide } from './presentation/TvOverviewSlide';
import { TvPortfolioSlide } from './presentation/TvPortfolioSlide';
import { TvUpcomingShipmentsSlide } from './presentation/TvUpcomingShipmentsSlide';
import { TvCriticalPendenciesSlide } from './presentation/TvCriticalPendenciesSlide';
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
  Building2,
  Users,
} from 'lucide-react';

interface DashboardPresentationModeProps {
  processes: ExportProcess[];
  kpis: KPIStats;
  currency: Currency;
  onExit: () => void;
  onViewProcess: (id: string) => void;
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

  useEffect(() => {
    setLastUpdatedAt(new Date());
  }, [processes]);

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

  useEffect(() => {
    if (autoRefreshSeconds <= 0) return;
    const t = setInterval(() => {
      void triggerManualRefresh();
    }, autoRefreshSeconds * 1000);
    return () => clearInterval(t);
  }, [autoRefreshSeconds, triggerManualRefresh]);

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

  const uniqueUnits = useMemo(
    () => Array.from(new Set(processes.map((p) => p.empresa).filter(Boolean))).sort(),
    [processes]
  );

  const uniqueTeams = useMemo(
    () => Array.from(new Set(processes.map((p) => p.responsavel).filter(Boolean))).sort(),
    [processes]
  );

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

  const criticalMetrics = useMemo<CriticalMetrics>(() => {
    const overdueTasks: OverdueTaskItem[] = [];
    const attentionTasks: AttentionTaskItem[] = [];
    const stalledProcesses: StalledProcessItem[] = [];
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

  const shipmentBuckets = useMemo<ShipmentBuckets>(() => {
    const overdue: ShipmentBucketEntry[] = [];
    const days7: ShipmentBucketEntry[] = [];
    const days15: ShipmentBucketEntry[] = [];
    const days30: ShipmentBucketEntry[] = [];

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

    const sortByDate = (a: ShipmentBucketEntry, b: ShipmentBucketEntry) =>
      a.diffDays - b.diffDays;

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
      {/* Top Progress Bar */}
      <div className="h-1.5 w-full bg-zinc-900 shrink-0">
        <div
          className="h-full bg-yellow-400 transition-all duration-100 ease-linear"
          style={{ width: `${isPlaying ? progress : 100}%` }}
        />
      </div>

      {/* TV Command Header */}
      <header className="px-6 lg:px-8 py-3 bg-zinc-950 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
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

        <div className="flex flex-wrap items-center gap-2 text-xs">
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
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-zinc-800/80 pb-3 shrink-0">
          <div>
            <h1 className="text-2xl lg:text-3xl font-black text-white tracking-tight">
              {activePanel.title}
            </h1>
            <p className="text-sm lg:text-base text-zinc-400 mt-0.5">{activePanel.subtitle}</p>
          </div>
          <div className="flex items-center gap-4 text-xs lg:text-sm font-mono text-zinc-400 tabular-nums">
            <span>
              Unidade:{' '}
              <strong className="text-zinc-200">
                {unitFilter === 'ALL' ? 'Todas' : unitFilter}
              </strong>
            </span>
            <span>·</span>
            <span>
              Equipe:{' '}
              <strong className="text-zinc-200">
                {teamFilter === 'ALL' ? 'Todos' : teamFilter}
              </strong>
            </span>
            <span>·</span>
            <span className="text-yellow-400 font-bold">
              Painel {panelIndex + 1}/{TV_PANELS.length}
            </span>
          </div>
        </div>

        {activePanel.id === 'VISAO_GERAL' && (
          <TvOverviewSlide
            scopedKPIs={scopedKPIs}
            activeProcesses={activeProcesses}
            criticalMetrics={criticalMetrics}
            hideFinancials={hideFinancials}
            formatMoney={formatMoney}
          />
        )}

        {activePanel.id === 'CARTEIRA' && (
          <TvPortfolioSlide
            activeProcesses={activeProcesses}
            visibleRows={visibleCarteiraRows}
            criticalMetrics={criticalMetrics}
            carteiraPage={carteiraPage}
            carteiraTotalPages={carteiraTotalPages}
            onChangePage={setCarteiraPage}
            todayStr={todayStr}
            nowMs={nowMs}
            inactivityThresholds={inactivityThresholds}
            hideFinancials={hideFinancials}
            formatMoney={formatMoney}
            onOpenProcess={handleOpenProcess}
          />
        )}

        {activePanel.id === 'PROXIMOS_EMBARQUES' && (
          <TvUpcomingShipmentsSlide
            shipmentBuckets={shipmentBuckets}
            hideFinancials={hideFinancials}
            formatMoney={formatMoney}
            onOpenProcess={handleOpenProcess}
          />
        )}

        {activePanel.id === 'PENDENCIAS_CRITICAS' && (
          <TvCriticalPendenciesSlide
            criticalMetrics={criticalMetrics}
            onOpenProcess={handleOpenProcess}
          />
        )}
      </main>
    </div>
  );
};
