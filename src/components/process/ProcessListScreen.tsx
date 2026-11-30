import React, { useState, useMemo } from 'react';
import {
  ExportProcess,
  FxRatesSnapshot,
  PIPELINE_STAGE_ORDER,
  ProcessFilter,
  SortOption,
  ProcessStatus,
  Currency,
  STATUS_CONFIGS,
  ChecklistItem,
} from '../../types/exportProcess';
import {
  filterAndSortProcesses,
  getLocalTodayIso,
  getProcessAlertInfo,
} from '../../domain/usecases/exportUseCases';
import { convertCurrency, DEFAULT_FX_RATES } from '../../domain/usecases/ptaxUseCases';
import { exportFilteredProcessesExcel } from '../../utils/excelReportExporter';
import { ProcessCard } from './ProcessCard';
import { KanbanBoard } from './KanbanBoard';
import { ChecklistTemplatesModal } from './ChecklistManager';
import { SearchBar } from '../common/SearchBar';
import { EmptyState } from '../common/EmptyState';
import { PrimaryButton, OutlinedButton } from '../common/Buttons';
import { formatIsoToBR } from '../common/DatePickerInput';
import {
  SlidersHorizontal,
  Plus,
  ArrowUpDown,
  RotateCcw,
  Kanban,
  LayoutGrid,
  ListChecks,
  Settings2,
  Square,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  FileSpreadsheet,
} from 'lucide-react';

interface ProcessListScreenProps {
  processes: ExportProcess[];
  currency: Currency;
  fxRates?: FxRatesSnapshot;
  initialSearchText?: string;
  onViewProcess: (id: string) => void;
  onEditProcess: (id: string) => void;
  onDuplicateProcess: (id: string) => void;
  onDeleteProcess: (id: string) => void;
  canDeleteProcess?: boolean;
  onNewProcess: () => void;
  onMoveStatus: (processId: string, newStatus: ProcessStatus, note?: string) => void;
  onToggleChecklistItem: (processId: string, itemId: string) => void;
  onQuickAddChecklistItem: (processId: string, title: string) => void;
}

type ViewMode = 'kanban' | 'grid' | 'pendencias';

export const ProcessListScreen: React.FC<ProcessListScreenProps> = ({
  processes,
  currency,
  fxRates = DEFAULT_FX_RATES,
  initialSearchText = '',
  onViewProcess,
  onEditProcess,
  onDuplicateProcess,
  onDeleteProcess,
  canDeleteProcess = true,
  onNewProcess,
  onMoveStatus,
  onToggleChecklistItem,
  onQuickAddChecklistItem,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('kanban');
  const [isTemplatesModalOpen, setIsTemplatesModalOpen] = useState(false);

  const [filter, setFilter] = useState<ProcessFilter>({
    cliente: 'ALL',
    pais: 'ALL',
    status: 'ALL',
    incoterm: 'ALL',
    responsavel: 'ALL',
    modal: 'ALL',
    dateFrom: '',
    dateTo: '',
    embarqueFrom: '',
    embarqueTo: '',
    search: initialSearchText,
    deadlineFilter: 'ALL',
    pendencyFilter: 'ALL',
    onlyAlerts: false,
  });

  const [sortOption, setSortOption] = useState<SortOption>('prazo_proximo');
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);

  const uniqueClients = useMemo(
    () => Array.from(new Set(processes.map((p) => p.cliente).filter(Boolean))).sort(),
    [processes]
  );
  const uniqueCountries = useMemo(
    () =>
      Array.from(
        new Set(processes.map((p) => p.pais || p.paisDestino).filter(Boolean))
      ).sort(),
    [processes]
  );
  const uniqueResponsibles = useMemo(
    () => Array.from(new Set(processes.map((p) => p.responsavel).filter(Boolean))).sort(),
    [processes]
  );

  const filteredProcesses = useMemo(() => {
    return filterAndSortProcesses(processes, filter, sortOption);
  }, [processes, filter, sortOption]);

  const totalFilteredFOB = useMemo(() => {
    return filteredProcesses.reduce(
      (acc, curr) => acc + convertCurrency(curr.valorFOB || 0, curr.moeda || 'USD', currency, fxRates),
      0
    );
  }, [filteredProcesses, currency, fxRates]);

  const alertSummary = useMemo(() => {
    const todayStr = getLocalTodayIso();
    let totalAlertProcesses = 0;
    let shipmentOverdueCount = 0;
    let checklistOverdueCount = 0;

    processes.forEach((p) => {
      const info = getProcessAlertInfo(p, todayStr);
      if (info.hasAlert) {
        totalAlertProcesses++;
        if (info.isShipmentOverdue) shipmentOverdueCount++;
        if (info.overdueTasksCount > 0) checklistOverdueCount++;
      }
    });

    return {
      totalAlertProcesses,
      shipmentOverdueCount,
      checklistOverdueCount,
    };
  }, [processes]);

  const openPendencies = useMemo(() => {
    const todayStr = getLocalTodayIso();
    const rows: {
      process: ExportProcess;
      task: ChecklistItem;
      isOverdue: boolean;
      isShipmentOverdue: boolean;
    }[] = [];

    filteredProcesses.forEach((proc) => {
      if (proc.status === ProcessStatus.FINALIZADO || proc.status === ProcessStatus.CANCELADO) {
        return;
      }
      const alertInfo = getProcessAlertInfo(proc, todayStr);
      (proc.checklist || []).forEach((task) => {
        if (task.completed) return;
        const isOverdue = Boolean(task.prazo && task.prazo < todayStr);
        rows.push({
          process: proc,
          task,
          isOverdue,
          isShipmentOverdue: alertInfo.isShipmentOverdue,
        });
      });
    });

    return rows.sort((a, b) => {
      if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
      if (a.isShipmentOverdue !== b.isShipmentOverdue) return a.isShipmentOverdue ? -1 : 1;
      const pa = a.task.prazo || '9999-12-31';
      const pb = b.task.prazo || '9999-12-31';
      return pa.localeCompare(pb);
    });
  }, [filteredProcesses]);

  const hasActiveFilters =
    filter.status !== 'ALL' ||
    filter.pais !== 'ALL' ||
    filter.incoterm !== 'ALL' ||
    filter.modal !== 'ALL' ||
    filter.cliente !== 'ALL' ||
    filter.responsavel !== 'ALL' ||
    (filter.deadlineFilter && filter.deadlineFilter !== 'ALL') ||
    (filter.pendencyFilter && filter.pendencyFilter !== 'ALL') ||
    Boolean(filter.onlyAlerts) ||
    Boolean(filter.embarqueFrom) ||
    Boolean(filter.embarqueTo) ||
    Boolean(filter.dateFrom) ||
    Boolean(filter.dateTo) ||
    Boolean(filter.search);

  const resetFilters = () => {
    setFilter({
      cliente: 'ALL',
      pais: 'ALL',
      status: 'ALL',
      incoterm: 'ALL',
      responsavel: 'ALL',
      modal: 'ALL',
      dateFrom: '',
      dateTo: '',
      embarqueFrom: '',
      embarqueTo: '',
      search: '',
      deadlineFilter: 'ALL',
      pendencyFilter: 'ALL',
      onlyAlerts: false,
    });
    setSortOption('prazo_proximo');
  };

  const formatMoney = (val: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val);
  };

  return (
    <div className="space-y-5 animate-fadeIn pb-12 selection:bg-yellow-400 selection:text-black">
      {/* Top Action, View Mode Switcher & Search Bar */}
      <div className="bg-zinc-950 p-4 sm:p-5 rounded-2xl border border-zinc-800 shadow-md space-y-4">
        <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
          {/* Segmented View Switcher: Kanban | Lista | Pendências */}
          <div className="flex items-center gap-1 p-1 bg-zinc-900 rounded-xl border border-zinc-800 self-start shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`px-3.5 py-2 rounded-lg text-xs font-black inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'kanban'
                  ? 'bg-yellow-400 text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Kanban className="w-3.5 h-3.5" />
              <span>Kanban</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`px-3.5 py-2 rounded-lg text-xs font-black inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'grid'
                  ? 'bg-yellow-400 text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Cards</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('pendencias')}
              className={`px-3.5 py-2 rounded-lg text-xs font-black inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'pendencias'
                  ? 'bg-yellow-400 text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" />
              <span>Pendências</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  viewMode === 'pendencias' ? 'text-black/80' : 'text-yellow-400'
                }`}
              >
                ({openPendencies.length})
              </span>
            </button>
          </div>

          <SearchBar
            value={filter.search}
            onChange={(val) => setFilter((prev) => ({ ...prev, search: val }))}
            className="flex-1"
          />

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <OutlinedButton
              icon={<FileSpreadsheet className="w-4 h-4 text-emerald-400" />}
              onClick={() => void exportFilteredProcessesExcel(filteredProcesses, currency, fxRates)}
              className="!border-emerald-700/60 !bg-zinc-900 !text-emerald-300 hover:!border-emerald-500 font-bold"
            >
              Exportar Excel
            </OutlinedButton>

            <OutlinedButton
              icon={<Settings2 className="w-4 h-4" />}
              onClick={() => setIsTemplatesModalOpen(true)}
              className="!border-zinc-700 !bg-zinc-900 !text-zinc-200 hover:!border-yellow-500 font-bold"
            >
              Modelos Checklist
            </OutlinedButton>

            <OutlinedButton
              icon={<SlidersHorizontal className="w-4 h-4" />}
              onClick={() => setIsFilterPanelOpen(!isFilterPanelOpen)}
              className={
                hasActiveFilters
                  ? '!border-yellow-400 !text-yellow-400 !bg-yellow-400/10 font-bold'
                  : '!border-zinc-700 !bg-zinc-900 !text-zinc-200 hover:!border-yellow-500 font-bold'
              }
            >
              Filtros {hasActiveFilters && '•'}
            </OutlinedButton>

            {/* Sort Dropdown */}
            <div className="relative inline-flex items-center">
              <ArrowUpDown className="absolute left-3 w-3.5 h-3.5 text-yellow-400 pointer-events-none" />
              <select
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value as SortOption)}
                className="pl-8 pr-6 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-bold text-zinc-200 hover:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-yellow-400 cursor-pointer appearance-none shadow-xs"
              >
                <option value="prazo_proximo">Prazo (Deadlines)</option>
                <option value="deadline_draft">Deadline Draft</option>
                <option value="deadline_carga">Deadline Carga</option>
                <option value="recente">Mais Recente</option>
                <option value="antigo">Mais Antigo</option>
                <option value="maior_valor">Maior Valor FOB</option>
                <option value="menor_valor">Menor Valor FOB</option>
                <option value="cliente_az">Cliente (A-Z)</option>
                <option value="cliente_za">Cliente (Z-A)</option>
                <option value="status">Status</option>
              </select>
            </div>

            <PrimaryButton icon={<Plus className="w-4 h-4" />} onClick={onNewProcess}>
              Novo
            </PrimaryButton>
          </div>
        </div>

        {/* Expandable Advanced Filter Panel */}
        {isFilterPanelOpen && (
          <div className="pt-4 border-t border-zinc-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs animate-fadeIn">
            <div>
              <label className="block font-black text-yellow-400 uppercase text-[10px] tracking-wider mb-1">
                Pendências do Checklist
              </label>
              <select
                value={filter.pendencyFilter || 'ALL'}
                onChange={(e) =>
                  setFilter((prev) => ({
                    ...prev,
                    pendencyFilter: e.target.value as ProcessFilter['pendencyFilter'],
                  }))
                }
                className="w-full p-2 bg-zinc-900 border border-zinc-800 rounded-xl focus:bg-black focus:ring-2 focus:ring-yellow-400 text-xs text-white"
              >
                <option value="ALL">Todas</option>
                <option value="COM_PENDENCIAS">Com Pendências</option>
                <option value="TAREFAS_ATRASADAS">Com Tarefas Atrasadas</option>
                <option value="SEM_PENDENCIAS">100% Concluídas</option>
              </select>
            </div>

            <div>
              <label className="block font-black text-yellow-400 uppercase text-[10px] tracking-wider mb-1">
                Prazo (Draft / Carga)
              </label>
              <select
                value={filter.deadlineFilter || 'ALL'}
                onChange={(e) =>
                  setFilter((prev) => ({
                    ...prev,
                    deadlineFilter: e.target.value as ProcessFilter['deadlineFilter'],
                  }))
                }
                className="w-full p-2 bg-zinc-900 border border-zinc-800 rounded-xl focus:bg-black focus:ring-2 focus:ring-yellow-400 text-xs text-white"
              >
                <option value="ALL">Todos os Prazos</option>
                <option value="HOJE">Embarque Hoje</option>
                <option value="PROXIMOS_7D">Vencendo nos Próximos 7 Dias</option>
                <option value="PROXIMOS_30D">Vencendo nos Próximos 30 Dias</option>
                <option value="ATRASADOS">Atrasados (Draft ou Carga)</option>
                <option value="COM_PRAZO">Com Deadline Definido</option>
                <option value="SEM_PRAZO">Sem Deadline (A definir)</option>
              </select>
            </div>

            <div>
              <label className="block font-black text-zinc-300 uppercase text-[10px] tracking-wider mb-1">
                Status
              </label>
              <select
                value={filter.status}
                onChange={(e) => setFilter((prev) => ({ ...prev, status: e.target.value }))}
                className="w-full p-2 bg-zinc-900 border border-zinc-800 rounded-xl focus:bg-black focus:ring-2 focus:ring-yellow-400 text-xs text-white"
              >
                <option value="ALL">Todos os Status</option>
                {PIPELINE_STAGE_ORDER.map((st) => (
                  <option key={st} value={st}>
                    {STATUS_CONFIGS[st].label}
                  </option>
                ))}
                {[ProcessStatus.EM_ANALISE, ProcessStatus.DESEMBARACO]
                  .filter((st) => processes.some((p) => p.status === st))
                  .map((st) => (
                    <option key={st} value={st}>
                      {STATUS_CONFIGS[st].label}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block font-black text-zinc-300 uppercase text-[10px] tracking-wider mb-1">
                País de Destino
              </label>
              <select
                value={filter.pais}
                onChange={(e) => setFilter((prev) => ({ ...prev, pais: e.target.value }))}
                className="w-full p-2 bg-zinc-900 border border-zinc-800 rounded-xl focus:bg-black focus:ring-2 focus:ring-yellow-400 text-xs text-white"
              >
                <option value="ALL">Todos os Países</option>
                {uniqueCountries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-black text-zinc-300 uppercase text-[10px] tracking-wider mb-1">
                Incoterm
              </label>
              <select
                value={filter.incoterm}
                onChange={(e) => setFilter((prev) => ({ ...prev, incoterm: e.target.value }))}
                className="w-full p-2 bg-zinc-900 border border-zinc-800 rounded-xl focus:bg-black focus:ring-2 focus:ring-yellow-400 text-xs text-white"
              >
                <option value="ALL">Todos os Incoterms</option>
                {['EXW', 'FCA', 'CPT', 'CIP', 'DAP', 'DPU', 'DDP', 'FAS', 'FOB', 'CFR', 'CIF'].map(
                  (inc) => (
                    <option key={inc} value={inc}>
                      {inc}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label className="block font-black text-zinc-300 uppercase text-[10px] tracking-wider mb-1">
                Modal de Transporte
              </label>
              <select
                value={filter.modal}
                onChange={(e) => setFilter((prev) => ({ ...prev, modal: e.target.value }))}
                className="w-full p-2 bg-zinc-900 border border-zinc-800 rounded-xl focus:bg-black focus:ring-2 focus:ring-yellow-400 text-xs text-white"
              >
                <option value="ALL">Todos os Modais</option>
                <option value="MARITIMO">Marítimo</option>
                <option value="AERO">Aéreo</option>
                <option value="RODOVIARIO">Rodoviário</option>
                <option value="FERROVIARIO">Ferroviário</option>
                <option value="MULTIMODAL">Multimodal</option>
              </select>
            </div>

            <div>
              <label className="block font-black text-zinc-300 uppercase text-[10px] tracking-wider mb-1">
                Cliente Importador
              </label>
              <select
                value={filter.cliente}
                onChange={(e) => setFilter((prev) => ({ ...prev, cliente: e.target.value }))}
                className="w-full p-2 bg-zinc-900 border border-zinc-800 rounded-xl focus:bg-black focus:ring-2 focus:ring-yellow-400 text-xs text-white"
              >
                <option value="ALL">Todos os Clientes</option>
                {uniqueClients.map((cl) => (
                  <option key={cl} value={cl}>
                    {cl}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-black text-zinc-300 uppercase text-[10px] tracking-wider mb-1">
                Analista Responsável
              </label>
              <select
                value={filter.responsavel}
                onChange={(e) => setFilter((prev) => ({ ...prev, responsavel: e.target.value }))}
                className="w-full p-2 bg-zinc-900 border border-zinc-800 rounded-xl focus:bg-black focus:ring-2 focus:ring-yellow-400 text-xs text-white"
              >
                <option value="ALL">Todos os Responsáveis</option>
                {uniqueResponsibles.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            {hasActiveFilters && (
              <div className="col-span-full flex justify-end pt-2">
                <button
                  onClick={resetFilters}
                  className="text-xs font-bold text-red-400 hover:text-red-300 flex items-center space-x-1 cursor-pointer uppercase tracking-wider"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Limpar Todos os Filtros</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Active Summary */}
        <div className="flex flex-wrap items-center justify-between text-xs text-zinc-400 pt-2 border-t border-zinc-800 gap-2">
          <div className="flex flex-wrap items-center gap-2 tabular-nums">
            <span className="font-extrabold text-white">
              {filteredProcesses.length} de {processes.length} processo(s)
            </span>
            <span>·</span>
            <span className="text-zinc-400">
              Total FOB do Filtro:{' '}
              <strong className="text-yellow-400 font-black">{formatMoney(totalFilteredFOB)}</strong>
            </span>
            <span>·</span>
            <span className="text-zinc-400">
              Pendências abertas:{' '}
              <strong className="text-white font-black">{openPendencies.length}</strong>
            </span>
          </div>

          {hasActiveFilters && (
            <button
              onClick={resetFilters}
              className="text-xs text-zinc-400 hover:text-white underline cursor-pointer"
            >
              Resetar filtros
            </button>
          )}
        </div>
      </div>

      {/* Automatic Red Alert Banner */}
      {alertSummary.totalAlertProcesses > 0 && (
        <div className="bg-rose-950/35 border border-rose-500/50 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="p-2 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-400 shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="text-xs">
              <p className="font-black text-rose-200">
                {alertSummary.totalAlertProcesses} processo(s) em alerta automático de prazo
              </p>
              <p className="text-rose-300/80 mt-0.5 tabular-nums">
                {alertSummary.shipmentOverdueCount} com data prevista de embarque excedida ·{' '}
                {alertSummary.checklistOverdueCount} com tarefas de checklist vencidas
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              setFilter((prev) => ({ ...prev, onlyAlerts: !prev.onlyAlerts }))
            }
            className={`px-3.5 py-2 rounded-xl text-xs font-black transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
              filter.onlyAlerts
                ? 'bg-rose-500 text-white hover:bg-rose-400'
                : 'bg-rose-950/80 hover:bg-rose-900 text-rose-200 border border-rose-500/50'
            }`}
          >
            {filter.onlyAlerts ? 'Mostrando Somente Alertas ×' : 'Filtrar Processos em Alerta'}
          </button>
        </div>
      )}

      {/* Main Content By View Mode */}
      {viewMode === 'kanban' ? (
        <KanbanBoard
          processes={filteredProcesses}
          totalProcessesCount={processes.length}
          currency={currency}
          fxRates={fxRates}
          filter={filter}
          onFilterChange={setFilter}
          onResetFilters={resetFilters}
          hasActiveFilters={hasActiveFilters}
          uniqueResponsibles={uniqueResponsibles}
          uniqueClients={uniqueClients}
          uniqueCountries={uniqueCountries}
          onViewProcess={onViewProcess}
          onMoveStatus={onMoveStatus}
          onToggleChecklistItem={onToggleChecklistItem}
          onQuickAddChecklistItem={onQuickAddChecklistItem}
          onNewProcess={onNewProcess}
        />
      ) : filteredProcesses.length === 0 ? (
        <EmptyState
          title="Nenhum processo encontrado"
          description="Tente ajustar a palavra-chave da pesquisa ou os filtros de país, status, pendências e datas."
          actionLabel="Criar Novo Processo"
          onAction={onNewProcess}
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredProcesses.map((p) => (
            <ProcessCard
              key={p.id}
              process={p}
              currency={currency}
              fxRates={fxRates}
              onView={onViewProcess}
              onEdit={onEditProcess}
              onDuplicate={onDuplicateProcess}
              onDelete={onDeleteProcess}
              canDelete={canDeleteProcess}
              onToggleChecklistItem={onToggleChecklistItem}
            />
          ))}
        </div>
      ) : (
        /* Cross-Process Pendências Center */
        <div className="bg-zinc-950 rounded-2xl border border-zinc-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-black text-white">
                Painel Consolidado de Pendências ({openPendencies.length})
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Conclua atividades de qualquer processo ativo sem precisar abrir um por um.
              </p>
            </div>
          </div>

          {openPendencies.length === 0 ? (
            <div className="p-10 text-center space-y-2 text-xs text-zinc-400">
              <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
              <p className="font-bold text-white">Nenhuma pendência em aberto nos processos filtrados.</p>
            </div>
          ) : (
            <div className="divide-y divide-zinc-800">
              {openPendencies.map(({ process, task, isOverdue, isShipmentOverdue }) => {
                const stageLabel = STATUS_CONFIGS[process.status]?.label || process.status;
                const rowHasAlert = isOverdue || isShipmentOverdue;
                return (
                  <div
                    key={`${process.id}-${task.id}`}
                    className={`px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors text-xs ${
                      rowHasAlert
                        ? 'bg-rose-950/25 border-l-4 border-l-rose-500 hover:bg-rose-950/40'
                        : 'hover:bg-zinc-900/60'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onToggleChecklistItem(process.id, task.id)}
                        className="mt-0.5 text-zinc-400 hover:text-yellow-400 cursor-pointer shrink-0"
                        title="Marcar como concluída"
                      >
                        <Square className="w-4 h-4" />
                      </button>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`font-bold ${isOverdue ? 'text-rose-200' : 'text-white'}`}>
                            {task.title}
                          </span>
                          {task.categoria && (
                            <span className="text-zinc-500">· {task.categoria}</span>
                          )}
                          {isOverdue && (
                            <span className="inline-flex items-center gap-1 text-rose-400 font-black">
                              <AlertTriangle className="w-3 h-3" />
                              <span>Tarefa vencida</span>
                            </span>
                          )}
                          {isShipmentOverdue && (
                            <span className="inline-flex items-center gap-1 text-rose-300 font-bold">
                              <span>· Embarque excedido</span>
                            </span>
                          )}
                        </div>

                        <p className="text-[11px] text-zinc-400 mt-0.5">
                          <span
                            className={`font-mono font-bold ${
                              rowHasAlert ? 'text-rose-400' : 'text-yellow-400'
                            }`}
                          >
                            {process.id}
                          </span>{' '}
                          · {process.cliente} ({process.pais || process.paisDestino}) · {stageLabel}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0 pl-7 sm:pl-0">
                      <span className="text-zinc-400">
                        Resp.: <strong className="text-zinc-200">{task.responsavel || process.responsavel}</strong>
                      </span>
                      <span
                        className={`font-mono tabular-nums ${
                          isOverdue ? 'text-rose-400 font-bold' : 'text-zinc-400'
                        }`}
                      >
                        {task.prazo ? formatIsoToBR(task.prazo) : 'Sem prazo'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onViewProcess(process.id)}
                        className="text-yellow-400 hover:text-yellow-300 font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>Abrir</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <ChecklistTemplatesModal
        isOpen={isTemplatesModalOpen}
        onClose={() => setIsTemplatesModalOpen(false)}
      />
    </div>
  );
};
