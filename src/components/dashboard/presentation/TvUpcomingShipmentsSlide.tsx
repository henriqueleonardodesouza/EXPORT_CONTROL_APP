import React from 'react';
import { STATUS_CONFIGS } from '../../../types/exportProcess';
import { formatIsoToBR } from '../../common/DatePickerInput';
import { MODAL_LABELS, ShipmentBuckets } from './tvPresentationTypes';
import { AlertTriangle } from 'lucide-react';

interface TvUpcomingShipmentsSlideProps {
  shipmentBuckets: ShipmentBuckets;
  hideFinancials: boolean;
  formatMoney: (val: number, customCurrency?: string) => string;
  onOpenProcess: (processId: string) => void;
}

export const TvUpcomingShipmentsSlide: React.FC<TvUpcomingShipmentsSlideProps> = ({
  shipmentBuckets,
  hideFinancials,
  formatMoney,
  onOpenProcess,
}) => {
  return (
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
                onClick={() => onOpenProcess(proc.id)}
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
                      onClick={() => onOpenProcess(proc.id)}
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
  );
};
