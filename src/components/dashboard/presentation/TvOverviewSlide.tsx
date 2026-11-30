import React from 'react';
import {
  ExportProcess,
  KPIStats,
  STATUS_CONFIGS,
  TransportModal,
} from '../../../types/exportProcess';
import {
  ACTIVE_PIPELINE_STAGES,
  CriticalMetrics,
  MODAL_LABELS,
} from './tvPresentationTypes';
import {
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  FolderKanban,
  Globe2,
} from 'lucide-react';

interface TvOverviewSlideProps {
  scopedKPIs: KPIStats;
  activeProcesses: ExportProcess[];
  criticalMetrics: CriticalMetrics;
  hideFinancials: boolean;
  formatMoney: (val: number, customCurrency?: string) => string;
}

export const TvOverviewSlide: React.FC<TvOverviewSlideProps> = ({
  scopedKPIs,
  activeProcesses,
  criticalMetrics,
  hideFinancials,
  formatMoney,
}) => {
  return (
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
  );
};
