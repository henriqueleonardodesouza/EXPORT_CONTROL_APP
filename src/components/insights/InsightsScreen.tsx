import React from 'react';
import { ExportProcess, KPIStats, Currency, TransportModal } from '../../types/exportProcess';
import { StatCard } from '../common/StatCard';
import { 
  BarChart2, 
  TrendingUp, 
  Users, 
  Globe2, 
  Ship, 
  Award, 
  DollarSign, 
  Clock, 
  PieChart as PieChartIcon 
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid, 
  PieChart, 
  Pie, 
  Cell, 
  AreaChart, 
  Area 
} from 'recharts';

interface InsightsScreenProps {
  processes: ExportProcess[];
  kpis: KPIStats;
  currency: Currency;
}

export const InsightsScreen: React.FC<InsightsScreenProps> = ({
  processes,
  kpis,
  currency,
}) => {
  const formatMoney = (val: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val);
  };

  // Find max & min operations
  const validOps = processes.filter((p) => p.status !== 'CANCELADO');
  const sortedByFob = [...validOps].sort((a, b) => (b.valorFOB || 0) - (a.valorFOB || 0));
  const maxOp = sortedByFob[0];
  const minOp = sortedByFob[sortedByFob.length - 1];

  // Modal breakdown for Recharts
  const modalData = Object.entries(kpis.proporcaoModais || {}).map(([modal, count]) => ({
    modal,
    count,
  }));

  const COLORS = ['#3B82F6', '#8B5CF6', '#F59E0B', '#10B981', '#06B6D4', '#EC4899'];

  return (
    <div className="space-y-6 animate-fadeIn pb-16">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-indigo-900 via-slate-900 to-indigo-950 rounded-3xl p-6 text-white border border-indigo-800 shadow-xl space-y-2">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-semibold">
          <BarChart2 className="w-4 h-4" />
          <span>Inteligência Comercial & Business Intelligence</span>
        </div>
        <h2 className="text-2xl font-extrabold tracking-tight">Insights de Exportação & Desempenho</h2>
        <p className="text-xs text-slate-300 max-w-3xl leading-relaxed">
          Análise preditiva e estatística consolidada de volumes financeiros, eficiência logística, ranking de clientes pagadores e expansão de mercados internacionais.
        </p>
      </div>

      {/* KPI Top Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Ticket Médio FOB"
          value={formatMoney(kpis.ticketMedioFOB)}
          subtitle="Média por processo ativo"
          icon={DollarSign}
          iconBg="bg-indigo-50"
          iconColor="text-indigo-600"
        />

        <StatCard
          title="Maior Operação Registrada"
          value={maxOp ? formatMoney(maxOp.valorFOB) : '$0'}
          subtitle={maxOp ? `${maxOp.cliente} (${maxOp.paisDestino})` : 'Nenhum'}
          icon={Award}
          iconBg="bg-amber-50"
          iconColor="text-amber-600"
        />

        <StatCard
          title="Menor Operação Registrada"
          value={minOp ? formatMoney(minOp.valorFOB) : '$0'}
          subtitle={minOp ? `${minOp.cliente} (${minOp.paisDestino})` : 'Nenhum'}
          icon={DollarSign}
          iconBg="bg-slate-50"
          iconColor="text-slate-600"
        />

        <StatCard
          title="Tempo Médio de Ciclo"
          value={`${kpis.tempoMedioDias} Dias`}
          subtitle="Abertura até entrega final"
          icon={Clock}
          iconBg="bg-emerald-50"
          iconColor="text-emerald-600"
        />
      </div>

      {/* Consolidação CIF, Frete & Seguro (Previsto vs Realizado) */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Indicadores de Valoração CIF, Frete e Seguro (Previsto vs. Realizado)
            </h3>
            <p className="text-xs text-slate-500">
              Consolidado de operações não canceladas ({kpis.processosComRealizado} processo(s) com custos realizados lançados)
            </p>
          </div>
          <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-3 py-1 rounded-full self-start sm:self-auto">
            CIF Vigente Total: {formatMoney(kpis.valorCIFTotal)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <span className="text-[10px] font-bold uppercase text-slate-500">Valor FOB Total</span>
            <p className="text-lg font-extrabold text-slate-900 tabular-nums">
              {formatMoney(kpis.valorFOBTotal)}
            </p>
            <p className="text-[11px] text-slate-500">Base de mercadorias</p>
          </div>

          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-1">
            <span className="text-[10px] font-bold uppercase text-amber-700">
              Frete Internacional (Vigente)
            </span>
            <p className="text-lg font-extrabold text-amber-950 tabular-nums">
              {formatMoney(kpis.freteTotal)}
            </p>
            <p className="text-[11px] text-amber-800 tabular-nums">
              Previsto: {formatMoney(kpis.freteEstimadoTotal)}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-sky-50 border border-sky-200 space-y-1">
            <span className="text-[10px] font-bold uppercase text-sky-700">
              Seguro Internacional (Vigente)
            </span>
            <p className="text-lg font-extrabold text-sky-950 tabular-nums">
              {formatMoney(kpis.seguroTotal)}
            </p>
            <p className="text-[11px] text-sky-800 tabular-nums">
              Previsto: {formatMoney(kpis.seguroEstimadoTotal)}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
            <span className="text-[10px] font-bold uppercase text-emerald-700">
              Valor CIF Total (FOB + Frete + Seguro)
            </span>
            <p className="text-lg font-extrabold text-emerald-950 tabular-nums">
              {formatMoney(kpis.valorCIFTotal)}
            </p>
            <p className="text-[11px] text-emerald-800 tabular-nums">
              CIF Previsto: {formatMoney(kpis.valorCIFEstimadoTotal)}
            </p>
          </div>
        </div>
      </div>

      {/* Charts Grid 1: Top Clientes + Top Países */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Clients Bar Chart */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2">
              <Users className="w-5 h-5 text-indigo-600" />
              <span>Ranking Top 5 Clientes Importadores (FOB)</span>
            </h3>
            <p className="text-xs text-slate-500">Clientes com maior volume acumulado de compras</p>
          </div>

          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={kpis.topClientes} layout="vertical" margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                <XAxis type="number" tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
                <YAxis dataKey="cliente" type="category" width={110} tick={{ fontSize: 11, fill: '#1E293B' }} />
                <Tooltip
                  formatter={(val) => [formatMoney(Number(val ?? 0)), 'Total FOB']}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0' }}
                />
                <Bar dataKey="totalFOB" fill="#4F46E5" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Countries Bar Chart */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2">
              <Globe2 className="w-5 h-5 text-blue-600" />
              <span>Ranking Top 5 Países de Destino (FOB)</span>
            </h3>
            <p className="text-xs text-slate-500">Mercados internacionais mais representativos</p>
          </div>

          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={kpis.topPaises} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="pais" tick={{ fontSize: 11, fill: '#1E293B' }} />
                <YAxis tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(val) => [formatMoney(Number(val ?? 0)), 'Total FOB']}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0' }}
                />
                <Bar dataKey="totalFOB" fill="#2563EB" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Modal Distribution Chart */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2">
            <Ship className="w-5 h-5 text-indigo-600" />
            <span>Volume de Processos por Modal de Transporte</span>
          </h3>
          <p className="text-xs text-slate-500">Proporção entre Marítimo, Aéreo, Rodoviário e Ferroviário</p>
        </div>

        <div className="h-56 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={modalData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
              <XAxis dataKey="modal" tick={{ fontSize: 12, fontWeight: 'bold', fill: '#0F172A' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip
                formatter={(val) => [`${val ?? 0} processo(s)`, 'Quantidade']}
                contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0' }}
              />
              <Bar dataKey="count" fill="#8B5CF6" radius={[8, 8, 0, 0]}>
                {modalData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
