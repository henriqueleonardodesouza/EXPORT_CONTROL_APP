import React from 'react';
import { ExportProcess, Currency, FxRatesSnapshot } from '../../types/exportProcess';
import { getLocalTodayIso, getProcessAlertInfo } from '../../domain/usecases/exportUseCases';
import { convertCurrency, DEFAULT_FX_RATES } from '../../domain/usecases/ptaxUseCases';
import { StatusBadge, IncotermBadge, ModalBadge } from '../common/Badge';
import { formatIsoToBR } from '../common/DatePickerInput';
import { diffOperationalCalendarDays } from '../../utils/dateUtils';
import {
  MapPin,
  CalendarClock,
  UserCheck,
  Copy,
  Edit3,
  Trash2,
  Eye,
  Package,
  Container,
  Square,
  Paperclip,
  AlertTriangle,
} from 'lucide-react';

interface ProcessCardProps {
  process: ExportProcess;
  currency: Currency;
  fxRates?: FxRatesSnapshot;
  onView: (id: string) => void;
  onEdit: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  canDelete?: boolean;
  onToggleChecklistItem?: (processId: string, itemId: string) => void;
}

function getDeadlineStatus(dateStr: string | undefined, status: string) {
  if (!dateStr) {
    return {
      text: 'A definir',
      isOverdue: false,
      isSoon: false,
      isEmpty: true,
    };
  }
  const isFinished = status === 'FINALIZADO' || status === 'CANCELADO';
  const todayStr = getLocalTodayIso();
  const diffDays = diffOperationalCalendarDays(todayStr, dateStr);
  return {
    text: formatIsoToBR(dateStr),
    isOverdue: !isFinished && diffDays < 0,
    isSoon: !isFinished && diffDays >= 0 && diffDays <= 5,
    isEmpty: false,
  };
}

export const ProcessCard: React.FC<ProcessCardProps> = ({
  process,
  currency,
  fxRates = DEFAULT_FX_RATES,
  onView,
  onEdit,
  onDuplicate,
  onDelete,
  canDelete = true,
  onToggleChecklistItem,
}) => {
  const formatMoney = (val: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val);
  };

  const convertedFob = convertCurrency(
    process.valorFOB || 0,
    process.moeda || 'USD',
    currency,
    fxRates
  );

  const isMaritime = process.modal === 'MARITIMO';
  const equipmentStr = [
    process.equipamentoQtd ? `${process.equipamentoQtd}x` : '',
    process.equipamentoTamanho
      ? process.equipamentoTamanho === 'LCL'
        ? 'LCL'
        : `${process.equipamentoTamanho}'`
      : '',
    process.equipamentoTipo || '',
  ]
    .filter(Boolean)
    .join(' ');

  const draftInfo = getDeadlineStatus(process.embarque, process.status);
  const cargaInfo = getDeadlineStatus(process.previsao, process.status);
  const paisDisplay = process.pais || process.paisDestino || 'Não informado';
  const cargasDisplay =
    process.cargas || process.produto || process.proforma?.name || 'Não informado';

  const checklist = process.checklist || [];
  const totalTasks = checklist.length;
  const doneTasks = checklist.filter((t) => t.completed).length;
  const pendingTasks = checklist.filter((t) => !t.completed);
  const todayStr = getLocalTodayIso();
  const alertInfo = getProcessAlertInfo(process, todayStr);
  const overdueTasksCount = alertInfo.overdueTasksCount;
  const progressPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
  const filesCount = process.arquivos?.length || 0;

  return (
    <div
      className={`rounded-2xl border shadow-md transition-all duration-200 overflow-hidden group flex flex-col justify-between ${
        alertInfo.hasAlert
          ? 'bg-rose-950/20 border-rose-500/80 hover:border-rose-400 shadow-rose-950/30'
          : 'bg-zinc-950 border-zinc-800 hover:border-yellow-500/50'
      }`}
    >
      {/* Top Colored Accent Bar */}
      <div
        className={`h-1.5 w-full ${
          alertInfo.hasAlert
            ? 'bg-rose-500'
            : process.status === 'FINALIZADO'
            ? 'bg-emerald-500'
            : process.status === 'CANCELADO'
            ? 'bg-red-500'
            : process.status === 'TRANSITO'
            ? 'bg-sky-500'
            : 'bg-yellow-400'
        }`}
      />

      <div className="p-5 space-y-3.5 flex-1">
        {/* Automatic Visual Alert Strip */}
        {alertInfo.hasAlert && (
          <div className="px-3 py-2 rounded-xl bg-rose-950/80 border border-rose-500/45 flex items-start gap-2 text-xs text-rose-200">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div className="min-w-0 leading-snug">
              <span className="block text-[10px] font-black uppercase tracking-wider text-rose-300">
                Alerta Automático de Atraso
              </span>
              <span className="font-semibold text-rose-200">
                {alertInfo.reasons.join(' · ')}
              </span>
            </div>
          </div>
        )}

        {/* Header: ID + Modal + Incoterm + Status */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-mono font-black text-yellow-400 bg-yellow-400/10 px-2 py-0.5 rounded-md border border-yellow-400/30">
                {process.id}
              </span>
              <ModalBadge modal={process.modal} />
              <IncotermBadge incoterm={process.incoterm} size="sm" />
            </div>
            <h3 className="text-base font-extrabold text-white mt-2 line-clamp-1 group-hover:text-yellow-400 transition-colors">
              {process.cliente}
            </h3>
            <div className="flex items-center space-x-1.5 text-xs text-zinc-400 mt-0.5">
              <MapPin className="w-3.5 h-3.5 text-red-400 shrink-0" />
              <span className="font-bold text-zinc-200">{paisDisplay}</span>
              {process.portoDestino && (
                <span className="text-[11px] text-zinc-400 truncate">
                  • {process.portoDestino}
                </span>
              )}
            </div>
          </div>
          <StatusBadge status={process.status} size="sm" />
        </div>

        {/* Carga(s) & Equipamento (somente se Marítimo) */}
        <div className="space-y-2 text-xs text-zinc-300 bg-zinc-900 p-3 rounded-xl border border-zinc-800">
          <div className="flex items-start space-x-2">
            <Package className="w-3.5 h-3.5 text-yellow-400 mt-0.5 shrink-0" />
            <div className="min-w-0 flex-1">
              <span className="block text-[10px] font-black uppercase tracking-wider text-zinc-500">
                Produto / Carga(s)
              </span>
              <p className="font-medium text-zinc-200 line-clamp-2">{cargasDisplay}</p>
            </div>
          </div>

          {(isMaritime || process.booking) && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-zinc-800/80">
              {isMaritime && (
                <span className="inline-flex items-center space-x-1 text-[10px] font-bold px-2 py-0.5 rounded bg-yellow-400/10 text-yellow-400 border border-yellow-400/30">
                  <Container className="w-3 h-3" />
                  <span>Equip.: {equipmentStr || 'A definir'}</span>
                </span>
              )}
              {process.booking && (
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-zinc-800 text-zinc-200 border border-zinc-700">
                  BKG: {process.booking}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Pendências Preview (visible without entering process) */}
        {totalTasks > 0 && (
          <div
            className={`p-3 rounded-xl border space-y-2 text-xs ${
              overdueTasksCount > 0
                ? 'bg-rose-950/30 border-rose-500/40'
                : 'bg-zinc-900/70 border-zinc-800'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <span>Checklist / Pendências</span>
                {overdueTasksCount > 0 && (
                  <span className="text-rose-400 inline-flex items-center gap-0.5 font-black">
                    <AlertTriangle className="w-3 h-3" />
                    <span>{overdueTasksCount} vencida(s)</span>
                  </span>
                )}
              </span>
              <span
                className={`font-mono text-[11px] font-black tabular-nums ${
                  pendingTasks.length === 0
                    ? 'text-emerald-400'
                    : overdueTasksCount > 0
                    ? 'text-rose-400'
                    : 'text-yellow-400'
                }`}
              >
                {doneTasks}/{totalTasks}
              </span>
            </div>
            <div className="h-1 bg-zinc-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${
                  pendingTasks.length === 0
                    ? 'bg-emerald-500'
                    : overdueTasksCount > 0
                    ? 'bg-rose-500'
                    : 'bg-yellow-400'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            {pendingTasks.length > 0 ? (
              <div className="space-y-1">
                {pendingTasks.slice(0, 3).map((task) => {
                  const taskOverdue = Boolean(task.prazo && task.prazo < todayStr);
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => onToggleChecklistItem?.(process.id, task.id)}
                      className={`w-full flex items-center justify-between gap-2 text-left text-[11px] cursor-pointer ${
                        taskOverdue
                          ? 'bg-rose-950/60 border border-rose-500/30 rounded-md px-1.5 py-1 text-rose-200 hover:bg-rose-950/90'
                          : 'text-zinc-300 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Square
                          className={`w-3 h-3 shrink-0 ${
                            taskOverdue ? 'text-rose-400' : 'text-zinc-500'
                          }`}
                        />
                        <span className={`truncate ${taskOverdue ? 'font-bold text-rose-200' : ''}`}>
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
                  <p className="text-[10px] text-zinc-500 pl-5">
                    + {pendingTasks.length - 3} pendência(s)
                  </p>
                )}
              </div>
            ) : (
              <p className="text-[11px] text-emerald-400 font-semibold">
                Nenhuma pendência em aberto
              </p>
            )}
          </div>
        )}

        {/* Deadlines Grid: Draft & Carga */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div
            className={`p-2.5 rounded-xl border ${
              draftInfo.isOverdue
                ? 'bg-rose-950/50 border-rose-800/60'
                : draftInfo.isSoon
                ? 'bg-amber-950/40 border-amber-700/50'
                : 'bg-zinc-900 border-zinc-800'
            }`}
          >
            <div className="flex items-center space-x-1 text-[10px] font-black uppercase tracking-wider text-zinc-400">
              <CalendarClock className="w-3 h-3 text-yellow-400 shrink-0" />
              <span>Deadline Draft</span>
            </div>
            <p
              className={`font-black mt-1 tabular-nums ${
                draftInfo.isEmpty
                  ? 'text-zinc-500 font-semibold'
                  : draftInfo.isOverdue
                  ? 'text-rose-300'
                  : draftInfo.isSoon
                  ? 'text-amber-300'
                  : 'text-white'
              }`}
            >
              {draftInfo.text}
              {!draftInfo.isEmpty && process.horaEmbarque ? ` • ${process.horaEmbarque}` : ''}
            </p>
          </div>

          <div
            className={`p-2.5 rounded-xl border ${
              cargaInfo.isOverdue
                ? 'bg-rose-950/50 border-rose-800/60'
                : cargaInfo.isSoon
                ? 'bg-amber-950/40 border-amber-700/50'
                : 'bg-zinc-900 border-zinc-800'
            }`}
          >
            <div className="flex items-center space-x-1 text-[10px] font-black uppercase tracking-wider text-zinc-400">
              <CalendarClock className="w-3 h-3 text-yellow-400 shrink-0" />
              <span>Deadline Carga</span>
            </div>
            <p
              className={`font-black mt-1 tabular-nums ${
                cargaInfo.isEmpty
                  ? 'text-zinc-500 font-semibold'
                  : cargaInfo.isOverdue
                  ? 'text-rose-300'
                  : cargaInfo.isSoon
                  ? 'text-amber-300'
                  : 'text-white'
              }`}
            >
              {cargaInfo.text}
              {!cargaInfo.isEmpty && process.horaPrevisao ? ` • ${process.horaPrevisao}` : ''}
            </p>
          </div>
        </div>

        {/* Financial & Analyst */}
        <div className="pt-2 border-t border-zinc-800 flex items-center justify-between text-xs">
          <div>
            <p className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">
              Valor FOB ({currency})
            </p>
            <p className="text-sm font-black text-yellow-400 tabular-nums">{formatMoney(convertedFob)}</p>
            {process.moeda && process.moeda !== currency && (
              <p className="text-[10px] font-mono text-zinc-500 tabular-nums">
                Orig.: {process.moeda} {(process.valorFOB || 0).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
              </p>
            )}
          </div>
          <div className="flex items-center space-x-3 text-zinc-400">
            <span className="inline-flex items-center gap-1 text-[11px] tabular-nums" title="Arquivos anexados">
              <Paperclip className="w-3 h-3" />
              <span>{filesCount}</span>
            </span>
            <div className="flex items-center space-x-1">
              <UserCheck className="w-3.5 h-3.5 text-zinc-400" />
              <span className="truncate max-w-[110px]">{process.responsavel}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Action Footer */}
      <div className="px-5 py-3 bg-zinc-900 border-t border-zinc-800 flex items-center justify-between">
        <button
          onClick={() => onView(process.id)}
          className="text-xs font-black text-yellow-400 hover:text-yellow-300 flex items-center space-x-1 cursor-pointer uppercase tracking-wider"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Ver Detalhes</span>
        </button>

        <div className="flex items-center space-x-1">
          <button
            onClick={() => onDuplicate(process.id)}
            title="Duplicar Processo"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onEdit(process.id)}
            title="Editar Processo"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-yellow-400 hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
          {canDelete && (
            <button
              onClick={() => onDelete(process.id)}
              title="Arquivar Processo na Lixeira"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

