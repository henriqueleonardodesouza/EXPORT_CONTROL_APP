import React, { useState, useEffect, useCallback } from 'react';
import { Calculator, Info, RotateCcw, Landmark, RefreshCw } from 'lucide-react';
import { OutlinedButton } from '../common/Buttons';
import { FormattedNumberInput } from '../common/FormattedNumberInput';
import { OPERATIONAL_TIMEZONE } from '../../utils/dateUtils';

function parseBrDateToIso(brDate: string): string {
  const parts = brDate.split('/');
  if (parts.length !== 3) return '';
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

export const CalculatorScreen: React.FC = () => {
  const [fobVal, setFobVal] = useState<number>(100000);
  const [exchangeRateUsdToBrl, setExchangeRateUsdToBrl] = useState<number>(5.65);

  // BCB Dollar Rate state (Previous business day)
  const [bcbData, setBcbData] = useState<{ rate: number; date: string; updatedAt?: string } | null>(null);
  const [isBcbLoading, setIsBcbLoading] = useState<boolean>(true);
  const [bcbError, setBcbError] = useState<string | null>(null);

  const fetchBcbDollarRate = useCallback(async () => {
    setIsBcbLoading(true);
    setBcbError(null);
    try {
      const res = await fetch(
        `https://api.bcb.gov.br/dados/serie/bcdata.sgs.10813/dados/ultimos/5?formato=json&_t=${Date.now()}`,
        { cache: 'no-store' }
      );
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const todayBrStr = new Intl.DateTimeFormat('pt-BR', {
          timeZone: 'America/Sao_Paulo',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        }).format(new Date());

        const sorted = [...data].sort((a, b) =>
          parseBrDateToIso(a.data).localeCompare(parseBrDateToIso(b.data))
        );
        const beforeToday = sorted.filter((item) => item.data !== todayBrStr);
        const targetEntry =
          beforeToday.length > 0
            ? beforeToday[beforeToday.length - 1]
            : sorted[sorted.length - 1];

        const parsedRate = parseFloat(String(targetEntry.valor).replace(',', '.'));
        if (!isNaN(parsedRate)) {
          setBcbData({
            rate: parsedRate,
            date: targetEntry.data,
            updatedAt: new Date().toLocaleTimeString('pt-BR', {
              timeZone: OPERATIONAL_TIMEZONE,
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            }),
          });
        }
      }
    } catch (err) {
      console.warn('Erro ao obter cotação BCB:', err);
      setBcbError('Não foi possível consultar o Banco Central no momento.');
      setBcbData((prev) => prev ?? { rate: 5.7845, date: 'Última ref.' });
    } finally {
      setIsBcbLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBcbDollarRate();
  }, [fetchBcbDollarRate]);

  const handleReset = () => {
    setFobVal(0);
    setExchangeRateUsdToBrl(0);
  };

  const totalUsd = fobVal;
  const totalBrl = totalUsd * exchangeRateUsdToBrl;

  return (
    <div className="space-y-6 animate-fadeIn pb-16">
      {/* Top Banner with RESET button */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 text-white border border-slate-800 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-semibold">
            <Calculator className="w-4 h-4" />
            <span>Simulador & Calculadora Financeira Comex</span>
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight">Conversão de Incoterms & Cálculo FOB/CIF</h2>
          <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
            Simule o valor da exportação e acompanhe a conversão cambial entre Dólar (USD) e Real (BRL).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <OutlinedButton
            icon={<RefreshCw className={`w-4 h-4 ${isBcbLoading ? 'animate-spin' : ''}`} />}
            onClick={fetchBcbDollarRate}
            disabled={isBcbLoading}
            className="!bg-yellow-400 !border-yellow-400 !text-black hover:!bg-yellow-300 !px-4 !py-2.5 font-black"
          >
            {isBcbLoading ? 'ATUALIZANDO...' : 'ATUALIZAR COTAÇÃO'}
          </OutlinedButton>

          <OutlinedButton
            icon={<RotateCcw className="w-4 h-4" />}
            onClick={handleReset}
            className="!bg-rose-600/20 !border-rose-500/50 !text-rose-200 hover:!bg-rose-600/30 !px-4 !py-2.5 font-bold"
          >
            RESETAR CAMPOS
          </OutlinedButton>
        </div>
      </div>

      {/* Non-editable Previous Day Dollar Rate from BCB */}
      <div className="p-4 rounded-2xl bg-indigo-50/80 border border-indigo-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 rounded-xl bg-indigo-600 text-white shrink-0">
            <Landmark className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-extrabold text-indigo-950 text-sm">
                Taxa do Dólar (Dia Anterior - Banco Central do Brasil)
              </span>
              <span className="px-2 py-0.5 rounded-md bg-indigo-200 text-indigo-900 font-bold text-[10px] uppercase">
                Não Editável (BCB SGS 10813)
              </span>
            </div>
            <p className="text-slate-600 mt-0.5">
              Sincronizado diretamente do Banco Central do Brasil (
              <a
                href="https://www.bcb.gov.br/estabilidadefinanceira/historicocotacoes"
                target="_blank"
                rel="noreferrer"
                className="underline text-indigo-700 hover:text-indigo-900"
              >
                Histórico de Cotações BCB
              </a>
              )
              {bcbData?.updatedAt && !bcbError && (
                <span className="ml-2 text-emerald-700 font-semibold">
                  • Atualizado às {bcbData.updatedAt}
                </span>
              )}
              {bcbError && (
                <span className="ml-2 text-rose-700 font-semibold">• {bcbError}</span>
              )}
            </p>
          </div>
        </div>

        <div className="bg-zinc-950 px-4 py-2 rounded-xl border border-zinc-800 text-right shrink-0">
          <span className="text-[10px] font-bold text-zinc-400 uppercase block">Cotação do Dia {bcbData?.date || ''}</span>
          <p className="text-lg font-black text-yellow-400">
            {isBcbLoading ? (
              <span className="animate-pulse text-zinc-500">Carregando...</span>
            ) : (
              `R$ ${(bcbData?.rate ?? 0).toLocaleString('pt-BR', {
                minimumFractionDigits: 4,
                maximumFractionDigits: 4,
              })}`
            )}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Input Parameters */}
        <div className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 shadow-md space-y-5 text-xs flex flex-col justify-between">
          <div className="space-y-4">
            <h3 className="text-base font-black text-white border-b border-zinc-800 pb-2">
              Parâmetros da Operação
            </h3>

            <div>
              <label className="block font-black text-zinc-200 uppercase text-[10px] tracking-wider mb-1.5">VALOR FOB (Free On Board) em USD ($)</label>
              <FormattedNumberInput
                value={fobVal}
                onChange={setFobVal}
                decimals={2}
                placeholder="Ex: 100.000,00"
                className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-black text-yellow-400 text-sm focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 transition-all"
              />
            </div>

            <div className="pt-2 border-t border-zinc-800">
              <label className="block font-black text-zinc-200 uppercase text-[10px] tracking-wider mb-1.5">TAXA USD / BRL</label>
              <input
                type="number"
                step="0.01"
                value={exchangeRateUsdToBrl}
                onChange={(e) => setExchangeRateUsdToBrl(Number(e.target.value))}
                className="w-full p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white text-xs focus:bg-black focus:ring-2 focus:ring-yellow-400"
              />
            </div>
          </div>
        </div>

        {/* Output Results */}
        <div className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 shadow-md space-y-5 text-xs flex flex-col justify-between">
          <div className="space-y-4">
            <h3 className="text-base font-black text-white border-b border-zinc-800 pb-2">
              Resultado da Valoração
            </h3>

            <div className="p-5 rounded-2xl bg-emerald-950/60 border border-emerald-600/50 space-y-1">
              <span className="text-xs font-black uppercase text-emerald-400 tracking-wider">Valor Total (USD)</span>
              <p className="text-3xl font-black text-emerald-300">
                ${totalUsd.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              <p className="text-[11px] text-emerald-400 font-medium">
                Base FOB em Dólar Americano (USD)
              </p>
            </div>

            <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1">
              <span className="text-[10px] font-extrabold text-zinc-400 uppercase">Equivalente em Real (BRL)</span>
              <p className="text-lg font-black text-white">
                R$ {totalBrl.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              <p className="text-[10px] text-zinc-400">
                Câmbio: R$ {exchangeRateUsdToBrl.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}/USD
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-indigo-950/60 border border-indigo-800/60 space-y-1">
            <div className="flex items-center space-x-1.5 font-black text-indigo-300 uppercase text-[11px]">
              <Info className="w-4 h-4 text-indigo-400" />
              <span>Incoterm Guia Rápido</span>
            </div>
            <p className="text-zinc-300 text-[11px] leading-relaxed">
              No termo <strong>FOB</strong>, o exportador é responsável pelos custos e riscos até o embarque da mercadoria no porto de origem.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
