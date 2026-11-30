import React from 'react';
import { ExportProcess, STATUS_CONFIGS } from '../../../types/exportProcess';
import {
  getProcessAlertInfo,
  getProcessInactivityInfo,
  InactivityThresholds,
} from '../../../domain/usecases/exportUseCases';
import { formatIsoToBR } from '../../common/DatePickerInput';
import { CriticalMetrics, MODAL_LABELS } from './tvPresentationTypes';
import { AlertTriangle, CheckCircle2, PauseCircle } from 'lucide-react';

interface TvPortfolioSlideProps {
  activeProcesses: ExportProcess[];
  visibleRows: ExportProcess[];
  criticalMetrics: CriticalMetrics;
  carteiraPage: number;
  carteiraTotalPages: number;
  onChangePage: (updater: (prev: number) => number) => void;
  todayStr: string;
  nowMs: number;
  inactivityThresholds: InactivityThresholds;
  hideFinancials: boolean;
  formatMoney: (val: number, customCurrency?: string) => string;
  onOpenProcess: (processId: string) => void;
}

export const TvPortfolioSlide: React.FC<TvPortfolioSlideProps> = ({
  activeProcesses,
  visibleRows,
  criticalMetrics,
  carteiraPage,
  carteiraTotalPages,
  onChangePage,
  todayStr,
  nowMs,
  inactivityThresholds,
  hideFinancials,
  formatMoney,
  onOpenProcess,
}) => {
  return (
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
                onChangePage((p) => (p - 1 + carteiraTotalPages) % carteiraTotalPages)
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
              onClick={() => onChangePage((p) => (p + 1) % carteiraTotalPages)}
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
              {visibleRows.map((proc) => {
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
                    onClick={() => onOpenProcess(proc.id)}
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
  );
};
