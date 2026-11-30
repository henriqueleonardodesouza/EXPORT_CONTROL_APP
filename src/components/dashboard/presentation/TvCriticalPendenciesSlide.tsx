import React from 'react';
import { STATUS_CONFIGS } from '../../../types/exportProcess';
import { formatIsoToBR } from '../../common/DatePickerInput';
import { CriticalMetrics } from './tvPresentationTypes';
import {
  AlertTriangle,
  CalendarClock,
  Clock,
  PauseCircle,
} from 'lucide-react';

interface TvCriticalPendenciesSlideProps {
  criticalMetrics: CriticalMetrics;
  onOpenProcess: (processId: string) => void;
}

export const TvCriticalPendenciesSlide: React.FC<TvCriticalPendenciesSlideProps> = ({
  criticalMetrics,
  onOpenProcess,
}) => {
  return (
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
                  onClick={() => onOpenProcess(item.process.id)}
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
                  onClick={() => onOpenProcess(item.process.id)}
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
                    Etapa:{' '}
                    <strong className="text-zinc-200">
                      {STATUS_CONFIGS[item.process.status].label}
                    </strong>{' '}
                    · Resp.: <strong className="text-zinc-200">{item.process.responsavel}</strong>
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
                  onClick={() => onOpenProcess(item.process.id)}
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
  );
};
