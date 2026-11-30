import React from 'react';
import {
  Currency,
  ExportProcess,
  Incoterm,
  ProcessCostBreakdown,
} from '../../../types/exportProcess';
import { calculateCIF, resolveProcessFinancials } from '../../../domain/usecases/exportUseCases';
import { calculateProcessMargin } from '../../../domain/usecases/operationalRulesUseCases';
import { MasterDataStore } from '../../../data/repository/MasterDataRepository';
import {
  FormattedNumberInput,
  OptionalFormattedNumberInput,
} from '../../common/FormattedNumberInput';
import { formatOperationalDateTimeBR } from '../../../utils/dateUtils';
import { ProcessFieldChangeHandler } from './processFormTypes';
import { History, TrendingUp } from 'lucide-react';

interface ProcessFinancialsStepProps {
  formData: Partial<ExportProcess>;
  handleFieldChange: ProcessFieldChangeHandler;
  masterStore: MasterDataStore;
  financialNote: string;
  onFinancialNoteChange: (val: string) => void;
  isEditing: boolean;
}

export const ProcessFinancialsStep: React.FC<ProcessFinancialsStepProps> = ({
  formData,
  handleFieldChange,
  masterStore,
  financialNote,
  onFinancialNoteChange,
  isEditing,
}) => {
  const fin = resolveProcessFinancials(formData);
  const currencyCode = formData.moeda || 'USD';
  const formatCurr = (val: number) => {
    try {
      return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: currencyCode,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(val || 0);
    } catch {
      return `${currencyCode} ${(val || 0).toFixed(2)}`;
    }
  };
  const desvioCIF =
    fin.valorCIFRealizado !== undefined
      ? fin.valorCIFRealizado - fin.valorCIFEstimado
      : 0;
  const activeInc = masterStore.incoterms.find((i) => i.codigo === formData.incoterm);
  const custosReais = formData.custosReais || { moeda: currencyCode };
  const updateCusto = (patch: Partial<ProcessCostBreakdown>) => {
    handleFieldChange('custosReais', { ...custosReais, ...patch });
  };
  const marginPreview = calculateProcessMargin({
    ...(formData as ExportProcess),
    valorFOB: fin.valorFOB,
    moeda: currencyCode,
    custosReais,
  });

  return (
    <div className="space-y-5 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-800 pb-2">
        <h3 className="text-sm font-black text-yellow-400 uppercase tracking-wider">
          3. Composição de Preço, Frete, Seguro &amp; CIF Automático
        </h3>
        <span className="text-[11px] text-zinc-400">
          Cálculo automático: CIF = FOB + Frete + Seguro
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block font-black text-zinc-200 uppercase text-[11px] tracking-wider mb-1.5">
            Incoterm *
          </label>
          <select
            value={formData.incoterm || 'FOB'}
            onChange={(e) => handleFieldChange('incoterm', e.target.value as Incoterm)}
            className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-black text-yellow-400 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all cursor-pointer"
          >
            {masterStore.incoterms.map((inc) => (
              <option key={inc.id} value={inc.codigo} className="bg-zinc-900 text-white">
                {inc.codigo} — {inc.nome}
              </option>
            ))}
          </select>
          {activeInc && <p className="text-[10px] text-zinc-400 mt-1">{activeInc.resumo}</p>}
        </div>

        <div>
          <label className="block font-black text-zinc-200 uppercase text-[11px] tracking-wider mb-1.5">
            Moeda *
          </label>
          <select
            value={currencyCode}
            onChange={(e) => handleFieldChange('moeda', e.target.value as Currency)}
            className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-black text-yellow-400 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all cursor-pointer"
          >
            <option value="USD" className="bg-zinc-900 text-white">
              USD ($ - Dólar Norte-Americano)
            </option>
            <option value="EUR" className="bg-zinc-900 text-white">
              EUR (€ - Euro)
            </option>
            <option value="BRL" className="bg-zinc-900 text-white">
              BRL (R$ - Real Brasileiro)
            </option>
          </select>
        </div>

        <div>
          <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
            Valor FOB ({currencyCode}) *
          </label>
          <FormattedNumberInput
            value={formData.valorFOB ?? 0}
            onChange={(val) => handleFieldChange('valorFOB', val)}
            decimals={2}
            placeholder="Ex: 50.000,00"
            className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-black text-yellow-400 placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
          />
        </div>
      </div>

      {/* Previsto (Estimado) vs Realizado (Efetivo) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-3">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
            <span className="font-black text-amber-300 uppercase text-[11px] tracking-wider">
              1. Valores Previstos (Estimados)
            </span>
            <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-black uppercase">
              Planejamento
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-zinc-300 text-[11px] mb-1">
                Frete Estimado ({currencyCode})
              </label>
              <FormattedNumberInput
                value={formData.freteEstimado ?? 0}
                onChange={(val) => handleFieldChange('freteEstimado', val)}
                decimals={2}
                placeholder="Ex: 3.500,00"
                className="w-full p-2.5 bg-zinc-950 border border-zinc-700 rounded-xl font-bold text-white focus:border-yellow-400 text-xs"
              />
            </div>

            <div>
              <label className="block font-bold text-zinc-300 text-[11px] mb-1">
                Seguro Estimado ({currencyCode})
              </label>
              <FormattedNumberInput
                value={formData.seguroEstimado ?? 0}
                onChange={(val) => handleFieldChange('seguroEstimado', val)}
                decimals={2}
                placeholder="Ex: 450,00"
                className="w-full p-2.5 bg-zinc-950 border border-zinc-700 rounded-xl font-bold text-white focus:border-yellow-400 text-xs"
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-black/70 border border-zinc-800 flex items-center justify-between">
            <div>
              <span className="block text-[10px] font-bold uppercase text-zinc-400">
                Valor CIF Previsto (Automático)
              </span>
              <span className="text-[10px] text-zinc-500">
                FOB + Frete Estimado + Seguro Estimado
              </span>
            </div>
            <span className="text-sm font-black text-amber-300 tabular-nums">
              {formatCurr(calculateCIF(fin.valorFOB, fin.freteEstimado, fin.seguroEstimado))}
            </span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-zinc-900/70 border border-emerald-500/30 space-y-3">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
            <span className="font-black text-emerald-300 uppercase text-[11px] tracking-wider">
              2. Valores Realizados (Efetivos)
            </span>
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-black uppercase">
              {fin.hasRealizado ? 'Lançado' : 'Opcional / Pendente'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block font-bold text-zinc-300 text-[11px]">
                  Frete Realizado ({currencyCode})
                </label>
                {formData.freteRealizado !== undefined && (
                  <button
                    type="button"
                    onClick={() => handleFieldChange('freteRealizado', undefined)}
                    className="text-[10px] text-zinc-400 hover:text-rose-400 cursor-pointer"
                  >
                    Limpar
                  </button>
                )}
              </div>
              <OptionalFormattedNumberInput
                value={formData.freteRealizado}
                onChange={(val) => handleFieldChange('freteRealizado', val)}
                decimals={2}
                placeholder="Opcional — ainda não fechado"
                className="w-full p-2.5 bg-zinc-950 border border-zinc-700 rounded-xl font-bold text-emerald-300 placeholder:text-zinc-500 focus:border-emerald-400 text-xs"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block font-bold text-zinc-300 text-[11px]">
                  Seguro Realizado ({currencyCode})
                </label>
                {formData.seguroRealizado !== undefined && (
                  <button
                    type="button"
                    onClick={() => handleFieldChange('seguroRealizado', undefined)}
                    className="text-[10px] text-zinc-400 hover:text-rose-400 cursor-pointer"
                  >
                    Limpar
                  </button>
                )}
              </div>
              <OptionalFormattedNumberInput
                value={formData.seguroRealizado}
                onChange={(val) => handleFieldChange('seguroRealizado', val)}
                decimals={2}
                placeholder="Opcional — ainda não fechado"
                className="w-full p-2.5 bg-zinc-950 border border-zinc-700 rounded-xl font-bold text-emerald-300 placeholder:text-zinc-500 focus:border-emerald-400 text-xs"
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-black/70 border border-zinc-800 flex items-center justify-between gap-2">
            <div>
              <span className="block text-[10px] font-bold uppercase text-zinc-400">
                Valor CIF Realizado (Automático)
              </span>
              <span className="text-[10px] text-zinc-500">
                {fin.hasRealizado
                  ? `Desvio vs. Previsto: ${desvioCIF >= 0 ? '+' : ''}${formatCurr(desvioCIF)}`
                  : 'Preencha Frete ou Seguro realizado ao fechar os custos'}
              </span>
            </div>
            <span
              className={`text-sm font-black tabular-nums ${
                fin.valorCIFRealizado !== undefined ? 'text-emerald-300' : 'text-zinc-500'
              }`}
            >
              {fin.valorCIFRealizado !== undefined ? formatCurr(fin.valorCIFRealizado) : '—'}
            </span>
          </div>
        </div>
      </div>

      {/* Resumo Vigente + Motivo da Alteração */}
      <div className="p-4 rounded-2xl bg-black border border-yellow-400/35 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <span className="block text-[10px] uppercase font-bold text-zinc-400">
              FOB Informado
            </span>
            <span className="font-black text-white tabular-nums">{formatCurr(fin.valorFOB)}</span>
          </div>
          <div>
            <span className="block text-[10px] uppercase font-bold text-zinc-400">
              Frete Vigente ({fin.freteRealizado !== undefined ? 'Realizado' : 'Estimado'})
            </span>
            <span className="font-black text-white tabular-nums">
              {formatCurr(fin.freteVigente)}
            </span>
          </div>
          <div>
            <span className="block text-[10px] uppercase font-bold text-zinc-400">
              Seguro Vigente ({fin.seguroRealizado !== undefined ? 'Realizado' : 'Estimado'})
            </span>
            <span className="font-black text-white tabular-nums">
              {formatCurr(fin.seguroVigente)}
            </span>
          </div>
          <div>
            <span className="block text-[10px] uppercase font-bold text-yellow-400">
              Valor CIF Vigente ({fin.hasRealizado ? 'Realizado' : 'Previsto'})
            </span>
            <span className="text-base font-black text-yellow-400 tabular-nums">
              {formatCurr(fin.valorCIFVigente)}
            </span>
          </div>
        </div>

        <div className="pt-2 border-t border-zinc-800">
          <label className="block font-bold text-zinc-300 text-[11px] mb-1">
            Observação / Motivo da Atualização Financeira (opcional — salvo no histórico)
          </label>
          <input
            type="text"
            value={financialNote}
            onChange={(e) => onFinancialNoteChange(e.target.value)}
            placeholder="Ex: Cotação fechada com armador Maersk / Ajuste de apólice de seguro"
            className="w-full p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white placeholder:text-zinc-500 text-xs"
          />
        </div>
      </div>

      {/* Custos Reais & Margem Líquida */}
      <div className="p-4 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2">
          <span className="font-black text-sky-300 uppercase text-[11px] tracking-wider flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Custos Reais da Operação &amp; Margem Líquida</span>
          </span>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-zinc-400">Moeda dos custos:</span>
            <select
              value={custosReais.moeda || currencyCode}
              onChange={(e) => updateCusto({ moeda: e.target.value as Currency })}
              className="px-2 py-1 bg-zinc-950 border border-zinc-700 rounded-lg font-bold text-yellow-400 text-[11px] cursor-pointer"
            >
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="BRL">BRL</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {[
            { key: 'custoMercadoria', label: 'Custo Mercadoria (CMV)' },
            { key: 'frete', label: 'Frete Real Pago' },
            { key: 'despachante', label: 'Despachante' },
            { key: 'armazenagem', label: 'Armazenagem' },
            { key: 'taxasPortuarias', label: 'Taxas Portuárias' },
            { key: 'seguro', label: 'Seguro' },
            { key: 'outros', label: 'Outros Custos' },
          ].map((item) => {
            const k = item.key as keyof Pick<
              ProcessCostBreakdown,
              | 'custoMercadoria'
              | 'frete'
              | 'despachante'
              | 'armazenagem'
              | 'taxasPortuarias'
              | 'seguro'
              | 'outros'
            >;
            return (
              <div key={item.key}>
                <span className="block text-[10px] font-bold text-zinc-400 mb-1 truncate">
                  {item.label}
                </span>
                <OptionalFormattedNumberInput
                  value={custosReais[k]}
                  onChange={(val) => updateCusto({ [k]: val })}
                  decimals={2}
                  placeholder="0,00"
                  className="w-full p-2 bg-zinc-950 border border-zinc-700 rounded-xl font-mono font-bold text-white text-xs"
                />
              </div>
            );
          })}
        </div>

        <div className="p-3 rounded-xl bg-black/70 border border-zinc-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
          <div>
            <span className="block text-[10px] font-sans uppercase text-zinc-400 font-bold">
              Custo Logístico Total
            </span>
            <span className="font-bold text-white">{formatCurr(marginPreview.custoLogistico)}</span>
            <span className="block text-[10px] text-zinc-500">
              {marginPreview.logisticsPctOfFob}% do FOB
            </span>
          </div>
          <div>
            <span className="block text-[10px] font-sans uppercase text-zinc-400 font-bold">
              Custo Total (CMV + Log.)
            </span>
            <span className="font-bold text-white">{formatCurr(marginPreview.custoTotalReais)}</span>
          </div>
          <div>
            <span className="block text-[10px] font-sans uppercase text-zinc-400 font-bold">
              Margem Líquida Estimada
            </span>
            <span
              className={`font-black ${
                marginPreview.hasCosts
                  ? marginPreview.netMarginValue >= 0
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                  : 'text-zinc-500'
              }`}
            >
              {marginPreview.hasCosts ? formatCurr(marginPreview.netMarginValue) : '—'}
            </span>
          </div>
          <div>
            <span className="block text-[10px] font-sans uppercase text-zinc-400 font-bold">
              Margem Líquida %
            </span>
            <span
              className={`font-black ${
                marginPreview.netMarginPct === null
                  ? 'text-zinc-500'
                  : marginPreview.netMarginPct >= 0
                  ? 'text-emerald-400'
                  : 'text-rose-400'
              }`}
            >
              {marginPreview.netMarginPct !== null ? `${marginPreview.netMarginPct}%` : 'Sem dados'}
            </span>
          </div>
        </div>
      </div>

      {/* Histórico Financeiro preservado */}
      {isEditing &&
        formData.historicoFinanceiro &&
        formData.historicoFinanceiro.length > 0 && (
          <div className="p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-black text-zinc-200 uppercase text-[11px] tracking-wider flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-yellow-400" />
                <span>
                  Histórico de Alterações Financeiras ({formData.historicoFinanceiro.length})
                </span>
              </span>
              <span className="text-[10px] text-zinc-400">
                Novas alterações são adicionadas sem apagar registros anteriores
              </span>
            </div>

            <div className="max-h-44 overflow-y-auto divide-y divide-zinc-800/80 rounded-xl border border-zinc-800 bg-zinc-950">
              {formData.historicoFinanceiro.map((entry) => (
                <div key={entry.id} className="p-3 text-[11px] space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                          entry.kind === 'REALIZADO'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : entry.kind === 'INICIAL'
                            ? 'bg-zinc-800 text-zinc-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {entry.kind}
                      </span>
                      <span className="font-bold text-white">{entry.author}</span>
                    </div>
                    <span className="text-zinc-400 font-mono">
                      {formatOperationalDateTimeBR(entry.timestamp)}
                    </span>
                  </div>
                  <p className="text-zinc-300 tabular-nums">
                    FOB: {entry.moeda}{' '}
                    {entry.valorFOB.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} • Frete
                    Est.: {entry.freteEstimado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    {entry.freteRealizado !== undefined
                      ? ` (Real.: ${entry.freteRealizado.toLocaleString('pt-BR', {
                          minimumFractionDigits: 2,
                        })})`
                      : ''}{' '}
                    • Seguro Est.:{' '}
                    {entry.seguroEstimado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    {entry.seguroRealizado !== undefined
                      ? ` (Real.: ${entry.seguroRealizado.toLocaleString('pt-BR', {
                          minimumFractionDigits: 2,
                        })})`
                      : ''}{' '}
                    • CIF:{' '}
                    <strong className="text-yellow-400">
                      {entry.moeda}{' '}
                      {entry.valorCIF.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </strong>
                  </p>
                  {entry.observacao && <p className="text-zinc-400 italic">{entry.observacao}</p>}
                </div>
              ))}
            </div>
          </div>
        )}
    </div>
  );
};
