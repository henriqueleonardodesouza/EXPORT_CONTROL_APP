import React, { useState } from 'react';
import {
  Currency,
  ExportProcess,
  ProcessStatus,
  STATUS_CONFIGS,
} from '../../types/exportProcess';
import { getLocalTodayIso, getProcessAlertInfo } from '../../domain/usecases/exportUseCases';
import { formatIsoToBR } from '../common/DatePickerInput';
import {
  CheckSquare,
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
  ArrowUpRight,
  Package,
} from 'lucide-react';

interface KanbanBoardProps {
  processes: ExportProcess[];
  currency: Currency;
  onViewProcess: (id: string) => void;
  onMoveStatus: (processId: string, newStatus: ProcessStatus) => void;
  onToggleChecklistItem: (processId: string, itemId: string) => void;
  onQuickAddChecklistItem: (processId: string, title: string) => void;
  onNewProcess: () => void;
}

const KANBAN_STAGE_ORDER: ProcessStatus[] = [
  ProcessStatus.ABERTO,
  ProcessStatus.EM_ANALISE,
  ProcessStatus.DOCUMENTACAO,
  ProcessStatus.PRODUCAO,
  ProcessStatus.EMBARQUE,
  ProcessStatus.TRANSITO,
  ProcessStatus.DESEMBARACO,
  ProcessStatus.FINALIZADO,
  ProcessStatus.CANCELADO,
];

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  processes,
  currency,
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

  const todayStr = getLocalTodayIso();

  const formatMoney = (val: number) =>
    new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val || 0);

  const visibleStages = showClosedStages
    ? KANBAN_STAGE_ORDER
    : KANBAN_STAGE_ORDER.filter(
        (st) => st !== ProcessStatus.FINALIZADO && st !== ProcessStatus.CANCELADO
      );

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
      onMoveStatus(proc.id, targetStage);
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

  return (
    <div className="space-y-4">
      {/* Stage Summary Strip + Closed Columns Toggle */}
      <div className="bg-zinc-950 p-3.5 rounded-2xl border border-zinc-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          {KANBAN_STAGE_ORDER.map((stage) => {
            const cfg = STATUS_CONFIGS[stage];
            const count = processes.filter((p) => p.status === stage).length;
            return (
              <div
                key={stage}
                className="flex items-center gap-1.5 text-zinc-300"
              >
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

        <button
          type="button"
          onClick={() => setShowClosedStages((prev) => !prev)}
          className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer shrink-0 self-start lg:self-auto transition-colors whitespace-nowrap"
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

      {/* Horizontal Kanban Columns */}
      <div className="flex items-start gap-4 overflow-x-auto pb-4">
        {visibleStages.map((stage) => {
          const cfg = STATUS_CONFIGS[stage];
          const columnProcesses = processes.filter((p) => p.status === stage);
          const columnAlertsCount = columnProcesses.filter(
            (p) => getProcessAlertInfo(p, todayStr).hasAlert
          ).length;
          const stageFob = columnProcesses.reduce((sum, p) => sum + (p.valorFOB || 0), 0);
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
              className={`w-[328px] shrink-0 rounded-2xl border transition-all flex flex-col max-h-[calc(100vh-270px)] ${
                isDropTarget
                  ? 'bg-zinc-900 border-yellow-400 shadow-lg shadow-yellow-400/10'
                  : 'bg-zinc-950/90 border-zinc-800'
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
                    const progressPct =
                      totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

                    const shipmentDate = alertInfo.shipmentDate;
                    const isShipmentOverdue = alertInfo.isShipmentOverdue;

                    const productDisplay =
                      proc.produto || proc.cargas || proc.proforma?.name || 'Produto não informado';
                    const countryDisplay = proc.pais || proc.paisDestino || 'Não informado';
                    const filesCount = proc.arquivos?.length || 0;
                    const isDraggingThis = draggedId === proc.id;

                    return (
                      <div
                        key={proc.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, proc.id)}
                        onDragEnd={handleDragEnd}
                        className={`rounded-xl border p-3.5 space-y-3 transition-all select-none ${
                          isDraggingThis
                            ? 'opacity-60 rotate-1 scale-[0.98] border-yellow-400 bg-zinc-900 shadow-xl'
                            : alertInfo.hasAlert
                            ? 'bg-rose-950/25 border-rose-500/80 border-l-4 border-l-rose-500 hover:border-rose-400 shadow-lg shadow-rose-950/30'
                            : 'bg-zinc-900 border-zinc-800 hover:border-zinc-700'
                        }`}
                      >
                        {/* Automatic Visual Alert Strip */}
                        {alertInfo.hasAlert && (
                          <div className="px-2.5 py-1.5 rounded-lg bg-rose-950/80 border border-rose-500/40 flex items-start gap-2 text-[11px] text-rose-200">
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                            <div className="min-w-0 leading-snug">
                              <span className="block font-black text-rose-300 uppercase tracking-wider text-[10px]">
                                Alerta de Prazo
                              </span>
                              <span className="font-semibold text-rose-200">
                                {alertInfo.reasons.join(' · ')}
                              </span>
                            </div>
                          </div>
                        )}

                        {/* Top Row: Drag Handle + Process ID + Situation */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                              <GripVertical className="w-3.5 h-3.5 text-zinc-600 cursor-grab shrink-0" />
                              <span className="font-mono font-black text-yellow-400">
                                {proc.id}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-zinc-300 truncate">
                                {cfg.label}
                              </span>
                            </div>

                            <h4
                              onClick={() => onViewProcess(proc.id)}
                              className="text-sm font-extrabold text-white mt-1 truncate hover:text-yellow-400 cursor-pointer transition-colors"
                              title={proc.cliente}
                            >
                              {proc.cliente}
                            </h4>
                          </div>

                          <button
                            type="button"
                            onClick={() => onViewProcess(proc.id)}
                            title="Abrir processo"
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-yellow-400 hover:bg-zinc-800 cursor-pointer shrink-0 transition-colors"
                          >
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Metadata line: Country · Product */}
                        <div className="space-y-1.5 text-xs">
                          <div className="flex items-center gap-1.5 text-zinc-300">
                            <MapPin className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                            <span className="font-bold truncate">{countryDisplay}</span>
                            <span className="text-zinc-600">·</span>
                            <span className="text-[11px] text-zinc-400 font-semibold">
                              {proc.modal}
                            </span>
                          </div>
                          <div className="flex items-start gap-1.5 text-zinc-400">
                            <Package className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
                            <p className="text-[11px] text-zinc-300 line-clamp-2 leading-snug">
                              {productDisplay}
                            </p>
                          </div>
                        </div>

                        {/* Key Numbers: FOB + Embarque + Responsável */}
                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-800/80 text-[11px]">
                          <div>
                            <span className="block text-[10px] text-zinc-500 font-semibold">
                              Valor FOB
                            </span>
                            <span className="font-mono font-black text-yellow-400 tabular-nums">
                              {formatMoney(proc.valorFOB)}
                            </span>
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
                              <span>{shipmentDate ? formatIsoToBR(shipmentDate) : 'A definir'}</span>
                            </span>
                          </div>
                        </div>

                        {/* Inline Checklist & Pendency Indicator (Taskmanly style) */}
                        <div className="pt-2.5 border-t border-zinc-800/80 space-y-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold text-zinc-300 flex items-center gap-1.5">
                              <span>Pendências</span>
                              {alertInfo.overdueTasksCount > 0 && (
                                <span className="text-rose-400 inline-flex items-center gap-0.5 font-bold">
                                  <AlertTriangle className="w-3 h-3" />
                                  <span>{alertInfo.overdueTasksCount} vencida(s)</span>
                                </span>
                              )}
                            </span>
                            <span
                              className={`font-mono font-black tabular-nums ${
                                pendingTasks.length === 0 && totalTasks > 0
                                  ? 'text-emerald-400'
                                  : alertInfo.overdueTasksCount > 0
                                  ? 'text-rose-400'
                                  : 'text-yellow-400'
                              }`}
                            >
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
                              {pendingTasks.slice(0, 4).map((task) => {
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
                              {pendingTasks.length > 4 && (
                                <button
                                  type="button"
                                  onClick={() => onViewProcess(proc.id)}
                                  className="text-[10px] font-bold text-zinc-400 hover:text-yellow-400 cursor-pointer pl-5"
                                >
                                  + {pendingTasks.length - 4} outra(s) pendência(s)...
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

                        {/* Card Footer: Analyst · Files · Quick Move Stage */}
                        <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <UserCheck className="w-3 h-3 text-zinc-500 shrink-0" />
                            <span className="truncate">{proc.responsavel}</span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className="inline-flex items-center gap-1 text-zinc-400 tabular-nums"
                              title="Arquivos no processo"
                            >
                              <Paperclip className="w-3 h-3" />
                              <span>{filesCount}</span>
                            </span>

                            <select
                              value={proc.status}
                              onChange={(e) =>
                                onMoveStatus(proc.id, e.target.value as ProcessStatus)
                              }
                              title="Mover etapa manualmente"
                              className="bg-zinc-950 border border-zinc-800 rounded-md px-1.5 py-0.5 text-[10px] font-bold text-zinc-300 focus:outline-none cursor-pointer max-w-[105px]"
                            >
                              {KANBAN_STAGE_ORDER.map((st) => (
                                <option key={st} value={st}>
                                  {STATUS_CONFIGS[st].label}
                                </option>
                              ))}
                            </select>
                          </div>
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
    </div>
  );
};
