import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ExportProcess,
  KPIStats,
  ProcessStatus,
  STATUS_CONFIGS,
  Currency,
  SortOption,
  ProcessFilter,
} from '../../types/exportProcess';
import { filterAndSortProcesses } from '../../domain/usecases/exportUseCases';
import { StatusBadge, IncotermBadge, ModalBadge } from '../common/Badge';
import { ProTorkLogo } from '../common/ProTorkLogo';
import { formatIsoToBR } from '../common/DatePickerInput';
import {
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  X,
  Ship,
  CalendarClock,
  Package,
  Container,
  MapPin,
  DollarSign,
  UserCheck,
  AlertTriangle,
  CheckCircle2,
  FileDown,
} from 'lucide-react';
import { generateShipmentDetailsPdf } from '../../utils/shipmentPdfGenerator';

interface DashboardPresentationModeProps {
  processes: ExportProcess[];
  kpis: KPIStats;
  currency: Currency;
  onExit: () => void;
  onViewProcess: (id: string) => void;
}

const PIPELINE_STEPS: ProcessStatus[] = [
  ProcessStatus.ABERTO,
  ProcessStatus.EM_ANALISE,
  ProcessStatus.DOCUMENTACAO,
  ProcessStatus.PRODUCAO,
  ProcessStatus.EMBARQUE,
  ProcessStatus.TRANSITO,
  ProcessStatus.DESEMBARACO,
  ProcessStatus.FINALIZADO,
];

function getDeadlineUrgency(dateIso?: string): { label: string; badgeClass: string } {
  if (!dateIso) {
    return {
      label: 'A definir',
      badgeClass: 'bg-zinc-800 text-zinc-400 border-zinc-700',
    };
  }
  const todayStr = new Date().toISOString().split('T')[0];
  const diffMs = new Date(dateIso + 'T00:00:00').getTime() - new Date(todayStr + 'T00:00:00').getTime();
  const diffDays = Math.round(diffMs / 86400000);

  if (diffDays < 0) {
    return {
      label: `Atrasado (${Math.abs(diffDays)}d)`,
      badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/50',
    };
  }
  if (diffDays === 0) {
    return {
      label: 'Vence Hoje',
      badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/50',
    };
  }
  if (diffDays <= 5) {
    return {
      label: `Em ${diffDays} dia(s)`,
      badgeClass: 'bg-yellow-400/20 text-yellow-300 border-yellow-400/40',
    };
  }
  return {
    label: `Em ${diffDays} dias`,
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  };
}

type PresentationScope = 'ATIVOS' | 'COM_PRAZO' | 'ATRASADOS' | 'PROXIMOS_7D' | 'TODOS';

export const DashboardPresentationMode: React.FC<DashboardPresentationModeProps> = ({
  processes,
  kpis,
  currency,
  onExit,
  onViewProcess,
}) => {
  const [filterScope, setFilterScope] = useState<PresentationScope>('ATIVOS');
  const [sortOption, setSortOption] = useState<SortOption>('prazo_proximo');
  const [isPlaying, setIsPlaying] = useState(true);
  const [intervalSeconds, setIntervalSeconds] = useState<number>(10);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [nowClock, setNowClock] = useState(() => new Date());

  const containerRef = useRef<HTMLDivElement>(null);

  const slides = useMemo(() => {
    const baseList =
      filterScope === 'TODOS'
        ? processes
        : processes.filter(
            (p) => p.status !== ProcessStatus.FINALIZADO && p.status !== ProcessStatus.CANCELADO
          );

    const deadlineFilter: ProcessFilter['deadlineFilter'] =
      filterScope === 'COM_PRAZO'
        ? 'COM_PRAZO'
        : filterScope === 'ATRASADOS'
        ? 'ATRASADOS'
        : filterScope === 'PROXIMOS_7D'
        ? 'PROXIMOS_7D'
        : 'ALL';

    const baseFilter: ProcessFilter = {
      cliente: 'ALL',
      pais: 'ALL',
      status: 'ALL',
      incoterm: 'ALL',
      responsavel: 'ALL',
      modal: 'ALL',
      dateFrom: '',
      dateTo: '',
      search: '',
      deadlineFilter,
    };

    return filterAndSortProcesses(baseList, baseFilter, sortOption);
  }, [processes, filterScope, sortOption]);

  useEffect(() => {
    if (currentIndex >= slides.length) {
      setCurrentIndex(0);
    }
  }, [slides.length, currentIndex]);

  // Live clock for external TV display
  useEffect(() => {
    const t = setInterval(() => setNowClock(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Auto-advance timer & progress bar
  useEffect(() => {
    if (!isPlaying || slides.length <= 1) {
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
        setCurrentIndex((prev) => (prev + 1) % slides.length);
      } else {
        setProgress((elapsed / totalMs) * 100);
      }
    }, tickMs);

    return () => clearInterval(timer);
  }, [isPlaying, intervalSeconds, slides.length, currentIndex]);

  // Keyboard shortcuts (Escape / Left / Right / Space)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) {
        onExit();
      } else if (e.key === 'ArrowRight') {
        setCurrentIndex((prev) => (prev + 1) % Math.max(1, slides.length));
        setProgress(0);
      } else if (e.key === 'ArrowLeft') {
        setCurrentIndex((prev) => (prev - 1 + Math.max(1, slides.length)) % Math.max(1, slides.length));
        setProgress(0);
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [slides.length, onExit]);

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
      // In restricted iframes, fixed inset-0 already occupies 100% viewport gracefully
    }
  };

  const formatMoney = (val: number, customCurrency?: string) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: customCurrency || currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val || 0);
  };

  const currentProcess = slides[currentIndex];

  if (!currentProcess) {
    return (
      <div className="fixed inset-0 z-50 bg-zinc-950 text-white flex flex-col items-center justify-center p-8 space-y-4">
        <p className="text-lg font-black text-yellow-400">
          {processes.length === 0
            ? 'Nenhum processo cadastrado para apresentação.'
            : 'Nenhum processo encontrado neste filtro de prazo.'}
        </p>
        <div className="flex items-center space-x-3">
          {processes.length > 0 && filterScope !== 'TODOS' && (
            <button
              onClick={() => {
                setFilterScope('TODOS');
                setCurrentIndex(0);
              }}
              className="px-5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs uppercase cursor-pointer border border-zinc-700"
            >
              Exibir Todos os Processos
            </button>
          )}
          <button
            onClick={onExit}
            className="px-5 py-2.5 rounded-xl bg-yellow-400 text-black font-black text-xs uppercase cursor-pointer"
          >
            Voltar ao Dashboard Estático
          </button>
        </div>
      </div>
    );
  }

  const isMaritime = currentProcess.modal === 'MARITIMO';
  const equipmentStr =
    [
      currentProcess.equipamentoQtd ? `${currentProcess.equipamentoQtd}x` : '',
      currentProcess.equipamentoTamanho
        ? currentProcess.equipamentoTamanho === 'LCL'
          ? 'LCL'
          : `${currentProcess.equipamentoTamanho}'`
        : '',
      currentProcess.equipamentoTipo || '',
    ]
      .filter(Boolean)
      .join(' ') || 'A definir';

  const draftUrgency = getDeadlineUrgency(currentProcess.embarque);
  const cargaUrgency = getDeadlineUrgency(currentProcess.previsao);
  const currentStepIdx = PIPELINE_STEPS.indexOf(currentProcess.status);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 bg-black text-zinc-100 flex flex-col overflow-y-auto selection:bg-yellow-400 selection:text-black"
    >
      {/* Top Progress Bar */}
      <div className="h-1.5 w-full bg-zinc-900 shrink-0">
        <div
          className="h-full bg-yellow-400 transition-all duration-100 ease-linear"
          style={{ width: `${isPlaying ? progress : 100}%` }}
        />
      </div>

      {/* TV Header & Controls */}
      <header className="px-5 py-3.5 bg-zinc-950 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex items-center space-x-4">
          <ProTorkLogo size="sm" variant="full" />
          <div className="hidden md:flex items-center space-x-2 px-3 py-1 rounded-full bg-yellow-400/10 border border-yellow-400/30 text-yellow-400 text-[11px] font-black uppercase tracking-wider">
            <span className={`w-2 h-2 rounded-full ${isPlaying ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-500'}`} />
            <span>MODO APRESENTAÇÃO TV • COMEX AO VIVO</span>
          </div>
        </div>

        {/* Live Global KPIs Strip */}
        <div className="hidden xl:flex items-center space-x-6 px-4 py-1.5 rounded-2xl bg-black border border-zinc-800 text-xs">
          <div>
            <span className="text-[10px] text-zinc-500 uppercase font-bold block">Ativos</span>
            <span className="font-black text-yellow-400 text-sm">{kpis.processosAtivos}</span>
          </div>
          <div className="h-6 w-px bg-zinc-800" />
          <div>
            <span className="text-[10px] text-zinc-500 uppercase font-bold block">Volume FOB</span>
            <span className="font-black text-emerald-400 text-sm">{formatMoney(kpis.valorFOBTotal)}</span>
          </div>
          <div className="h-6 w-px bg-zinc-800" />
          <div>
            <span className="text-[10px] text-zinc-500 uppercase font-bold block">Em Atraso</span>
            <span className={`font-black text-sm ${kpis.emAtraso > 0 ? 'text-rose-400' : 'text-zinc-300'}`}>
              {kpis.emAtraso}
            </span>
          </div>
          <div className="h-6 w-px bg-zinc-800" />
          <div>
            <span className="text-[10px] text-zinc-500 uppercase font-bold block">Hora Local</span>
            <span className="font-mono font-bold text-white text-sm">
              {nowClock.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        </div>

        {/* Playback Controls */}
        <div className="flex items-center flex-wrap gap-2 text-xs">
          <select
            value={filterScope}
            onChange={(e) => {
              setFilterScope(e.target.value as PresentationScope);
              setCurrentIndex(0);
              setProgress(0);
            }}
            className="px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-yellow-400/40 text-yellow-400 font-bold cursor-pointer"
            title="Filtrar processos da apresentação"
          >
            <option value="ATIVOS">Filtro: Ativos</option>
            <option value="COM_PRAZO">Filtro: Com Deadline</option>
            <option value="ATRASADOS">Filtro: Atrasados</option>
            <option value="PROXIMOS_7D">Filtro: Próximos 7 dias</option>
            <option value="TODOS">Filtro: Todos</option>
          </select>

          <select
            value={sortOption}
            onChange={(e) => {
              setSortOption(e.target.value as SortOption);
              setCurrentIndex(0);
              setProgress(0);
            }}
            className="px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white font-bold cursor-pointer"
            title="Ordenar processos por Prazo"
          >
            <option value="prazo_proximo">Ordem: Prazo (Deadlines)</option>
            <option value="deadline_draft">Ordem: Deadline Draft</option>
            <option value="deadline_carga">Ordem: Deadline Carga</option>
            <option value="recente">Ordem: Mais Recentes</option>
            <option value="maior_valor">Ordem: Maior Valor FOB</option>
          </select>

          <select
            value={intervalSeconds}
            onChange={(e) => {
              setIntervalSeconds(Number(e.target.value));
              setProgress(0);
            }}
            className="px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white font-bold cursor-pointer"
            title="Tempo por processo"
          >
            <option value={5}>5s / tela</option>
            <option value={10}>10s / tela</option>
            <option value={15}>15s / tela</option>
            <option value={30}>30s / tela</option>
          </select>

          <div className="flex items-center bg-zinc-900 border border-zinc-700 rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => {
                setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
                setProgress(0);
              }}
              className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-300 hover:text-white cursor-pointer"
              title="Anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="p-1.5 rounded-lg bg-yellow-400 text-black hover:bg-yellow-300 cursor-pointer mx-0.5"
              title={isPlaying ? 'Pausar rotação' : 'Continuar rotação'}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setCurrentIndex((prev) => (prev + 1) % slides.length);
                setProgress(0);
              }}
              className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-300 hover:text-white cursor-pointer"
              title="Próximo"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-300 hover:text-yellow-400 cursor-pointer"
            title="Tela Cheia"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onExit}
            className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-rose-950 border border-zinc-700 hover:border-rose-700 text-zinc-200 hover:text-rose-200 font-black flex items-center space-x-1.5 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
            <span>Voltar ao Estático</span>
          </button>
        </div>
      </header>

      {/* Main TV Slide Stage */}
      <main className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto flex flex-col justify-between gap-6">
        {/* Process Identity Hero */}
        <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="px-3.5 py-1 rounded-xl bg-yellow-400 text-black font-black text-base tracking-wider">
                  {currentProcess.id}
                </span>
                <StatusBadge status={currentProcess.status} size="md" />
                <ModalBadge modal={currentProcess.modal} />
                <IncotermBadge incoterm={currentProcess.incoterm} />
                <span className="text-xs font-bold text-zinc-400 ml-1">
                  Embarque {currentIndex + 1} de {slides.length}
                </span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
                {currentProcess.cliente}
              </h1>
              <p className="text-sm text-zinc-400 flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>
                  Destino: <strong className="text-yellow-400">{currentProcess.pais || currentProcess.paisDestino}</strong>
                </span>
                {currentProcess.nomeContato && (
                  <span>
                    Contato: <strong className="text-zinc-200">{currentProcess.nomeContato}</strong>
                  </span>
                )}
                <span>
                  Exportadora: <strong className="text-zinc-200">{currentProcess.empresa}</strong>
                </span>
              </p>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-3 shrink-0">
              <div className="text-left lg:text-right">
                <span className="text-[11px] uppercase font-black tracking-widest text-zinc-400 block">
                  Valor FOB ({currentProcess.moeda})
                </span>
                <span className="text-3xl sm:text-4xl font-black text-yellow-400">
                  {formatMoney(currentProcess.valorFOB, currentProcess.moeda)}
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => generateShipmentDetailsPdf(currentProcess)}
                  className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-yellow-400 font-bold text-xs flex items-center space-x-1.5 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>PDF Embarque</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onExit();
                    onViewProcess(currentProcess.id);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-yellow-400/15 hover:bg-yellow-400 text-yellow-400 hover:text-black border border-yellow-400/30 font-black text-xs cursor-pointer transition-colors"
                >
                  Abrir Processo
                </button>
              </div>
            </div>
          </div>

          {/* Pipeline Progress Bar */}
          {currentProcess.status !== ProcessStatus.CANCELADO && (
            <div className="space-y-2">
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                {PIPELINE_STEPS.map((step, idx) => {
                  const isDone = currentStepIdx >= idx;
                  const isCurrent = currentProcess.status === step;
                  return (
                    <div
                      key={step}
                      className={`p-2 rounded-xl border text-center transition-all ${
                        isCurrent
                          ? 'bg-yellow-400 text-black border-yellow-400 font-black shadow-lg'
                          : isDone
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 font-bold'
                          : 'bg-zinc-900/60 border-zinc-800 text-zinc-500 font-medium'
                      }`}
                    >
                      <span className="text-[10px] leading-tight block truncate">
                        {STATUS_CONFIGS[step]?.label || step}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4 Large TV Info Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {/* Card 1: Rota & Porto */}
            <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
              <div className="flex items-center space-x-2 text-yellow-400 font-black text-xs uppercase tracking-wider">
                <MapPin className="w-4 h-4" />
                <span>Rota &amp; Portos</span>
              </div>
              <div className="space-y-2 text-xs">
                <div>
                  <span className="text-zinc-500 uppercase text-[10px] font-bold block">Origem</span>
                  <span className="text-white font-bold text-sm">{currentProcess.portoOrigem || 'Não informado'}</span>
                </div>
                <div>
                  <span className="text-zinc-500 uppercase text-[10px] font-bold block">Porto de Embarque</span>
                  <span className="text-yellow-400 font-bold text-sm">
                    {currentProcess.portoEmbarque || 'Não informado'}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 uppercase text-[10px] font-bold block">Destino</span>
                  <span className="text-white font-bold text-sm">{currentProcess.portoDestino || 'Não informado'}</span>
                </div>
              </div>
            </div>

            {/* Card 2: Modal, Booking & Equipamento (somente se Marítimo) */}
            <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
              <div className="flex items-center space-x-2 text-yellow-400 font-black text-xs uppercase tracking-wider">
                <Container className="w-4 h-4" />
                <span>{isMaritime ? 'Modal, Booking & Equipamento' : 'Modal & Booking'}</span>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-zinc-500 uppercase text-[10px] font-bold block">Modal</span>
                    <div className="mt-0.5">
                      <ModalBadge modal={currentProcess.modal} />
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-zinc-500 uppercase text-[10px] font-bold block">Booking</span>
                    <span className="text-white font-black text-sm">{currentProcess.booking || 'Aguardando'}</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {isMaritime && (
                    <div>
                      <span className="text-zinc-500 uppercase text-[10px] font-bold block">Equipamento(s)</span>
                      <span className="text-yellow-400 font-black text-sm">{equipmentStr}</span>
                    </div>
                  )}
                  <div>
                    <span className="text-zinc-500 uppercase text-[10px] font-bold block">Free Time</span>
                    <span className="text-white font-bold text-sm">{currentProcess.freeTime || 'N/I'}</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-zinc-500 uppercase text-[10px] font-bold block">Peso Bruto</span>
                    <span className="text-zinc-200 font-bold">
                      {(currentProcess.peso || 0).toLocaleString('pt-BR', {
                        minimumFractionDigits: 3,
                        maximumFractionDigits: 3,
                      })}{' '}
                      kg
                    </span>
                  </div>
                  <div>
                    <span className="text-zinc-500 uppercase text-[10px] font-bold block">Previsto M³</span>
                    <span className="text-zinc-200 font-bold">{currentProcess.totalPrevistoM3 || 'N/I'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Card 3: Deadlines */}
            <div className="p-5 rounded-2xl bg-zinc-900 border border-yellow-400/30 space-y-3">
              <div className="flex items-center space-x-2 text-yellow-400 font-black text-xs uppercase tracking-wider">
                <CalendarClock className="w-4 h-4" />
                <span>Deadlines Críticos</span>
              </div>
              <div className="space-y-2.5 text-xs">
                <div className="p-2.5 rounded-xl bg-black border border-zinc-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase text-zinc-400">Deadline Draft</span>
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-black ${draftUrgency.badgeClass}`}>
                      {draftUrgency.label}
                    </span>
                  </div>
                  <p className="text-sm font-black text-white">
                    {currentProcess.embarque ? (
                      <>
                        {formatIsoToBR(currentProcess.embarque)}
                        {currentProcess.horaEmbarque ? ` • ${currentProcess.horaEmbarque}` : ''}
                      </>
                    ) : (
                      <span className="text-zinc-500">A definir</span>
                    )}
                  </p>
                </div>

                <div className="p-2.5 rounded-xl bg-black border border-zinc-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase text-zinc-400">Deadline Carga</span>
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-black ${cargaUrgency.badgeClass}`}>
                      {cargaUrgency.label}
                    </span>
                  </div>
                  <p className="text-sm font-black text-white">
                    {currentProcess.previsao ? (
                      <>
                        {formatIsoToBR(currentProcess.previsao)}
                        {currentProcess.horaPrevisao ? ` • ${currentProcess.horaPrevisao}` : ''}
                      </>
                    ) : (
                      <span className="text-zinc-500">A definir</span>
                    )}
                  </p>
                </div>
              </div>
            </div>

            {/* Card 4: Carga(s) & Analistas */}
            <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
              <div className="flex items-center space-x-2 text-yellow-400 font-black text-xs uppercase tracking-wider">
                <Package className="w-4 h-4" />
                <span>Carga(s) &amp; Equipe</span>
              </div>
              <div className="space-y-2 text-xs">
                <div>
                  <span className="text-zinc-500 uppercase text-[10px] font-bold block">Carga(s)</span>
                  <p className="text-white font-semibold line-clamp-3 leading-relaxed">
                    {currentProcess.cargas || currentProcess.proforma?.name || currentProcess.produto || 'Não informado'}
                  </p>
                </div>
                <div className="pt-1 border-t border-zinc-800 flex items-center justify-between">
                  <div>
                    <span className="text-zinc-500 uppercase text-[10px] font-bold block">Criado por</span>
                    <span className="text-yellow-400 font-bold">
                      {currentProcess.criadoPor || currentProcess.responsavel}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-zinc-500 uppercase text-[10px] font-bold block">Última Alt.</span>
                    <span className="text-zinc-300 font-bold">{currentProcess.atualizadoPor || '—'}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Process Quick Jump Strip */}
        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-3 flex items-center gap-2 overflow-x-auto">
          {slides.map((p, idx) => {
            const active = idx === currentIndex;
            const nextDateLabel = p.embarque
              ? `Draft: ${formatIsoToBR(p.embarque)}`
              : p.previsao
              ? `Carga: ${formatIsoToBR(p.previsao)}`
              : 'Prazo: A definir';

            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setCurrentIndex(idx);
                  setProgress(0);
                }}
                className={`px-3.5 py-2 rounded-xl text-left transition-all cursor-pointer shrink-0 border ${
                  active
                    ? 'bg-yellow-400 text-black border-yellow-400 shadow-md'
                    : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-black">{p.id}</p>
                  <span className={`text-[9px] font-black uppercase ${active ? 'text-black/75' : 'text-yellow-400'}`}>
                    {nextDateLabel}
                  </span>
                </div>
                <p className={`text-[10px] truncate max-w-[160px] ${active ? 'text-black/80 font-bold' : 'text-zinc-400'}`}>
                  {p.cliente}
                </p>
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
};
