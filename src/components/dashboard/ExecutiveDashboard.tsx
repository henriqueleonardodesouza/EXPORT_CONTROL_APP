import React, { useState, useMemo } from 'react';
import { 
  ExportProcess, 
  KPIStats, 
  ProcessStatus, 
  Currency,
  SortOption,
  ProcessFilter
} from '../../types/exportProcess';
import { filterAndSortProcesses } from '../../domain/usecases/exportUseCases';
import { StatCard } from '../common/StatCard';
import { StatusBadge, IncotermBadge, ModalBadge } from '../common/Badge';
import { formatIsoToBR } from '../common/DatePickerInput';
import { getOperationalTodayIso } from '../../utils/dateUtils';
import { PrimaryButton, OutlinedButton } from '../common/Buttons';
import { DashboardPresentationMode } from './DashboardPresentationMode';
import { 
  FolderKanban, 
  CheckCircle2, 
  AlertTriangle, 
  DollarSign, 
  Clock, 
  Users, 
  Globe2, 
  ArrowRight, 
  TrendingUp, 
  Eye,
  BarChart2,
  Tv2,
  ArrowUpDown,
  CalendarClock
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell } from 'recharts';

interface ExecutiveDashboardProps {
  processes: ExportProcess[];
  kpis: KPIStats;
  currency: Currency;
  onViewProcess: (id: string) => void;
  onNewProcess: () => void;
  onViewAllProcesses: () => void;
  onViewInsights: () => void;
}

export const ExecutiveDashboard: React.FC<ExecutiveDashboardProps> = ({
  processes,
  kpis,
  currency,
  onViewProcess,
  onNewProcess,
  onViewAllProcesses,
  onViewInsights,
}) => {
  const [isPresentationMode, setIsPresentationMode] = useState(false);
  const [tableSort, setTableSort] = useState<SortOption>('prazo_proximo');
  const [tableDeadlineFilter, setTableDeadlineFilter] =
    useState<ProcessFilter['deadlineFilter']>('ALL');

  const formatMoney = (val: number) => {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val);
  };

  const recentProcesses = useMemo(() => {
    const filter: ProcessFilter = {
      cliente: 'ALL',
      pais: 'ALL',
      status: 'ALL',
      incoterm: 'ALL',
      responsavel: 'ALL',
      modal: 'ALL',
      dateFrom: '',
      dateTo: '',
      search: '',
      deadlineFilter: tableDeadlineFilter,
    };
    return filterAndSortProcesses(processes, filter, tableSort).slice(0, 8);
  }, [processes, tableSort, tableDeadlineFilter]);

  const statusColors: Record<string, string> = {
    [ProcessStatus.ABERTO]: '#3B82F6',
    [ProcessStatus.EM_ANALISE]: '#8B5CF6',
    [ProcessStatus.DOCUMENTACAO]: '#F59E0B',
    [ProcessStatus.PRODUCAO]: '#06B6D4',
    [ProcessStatus.EMBARQUE]: '#6366F1',
    [ProcessStatus.TRANSITO]: '#1E40AF',
    [ProcessStatus.DESEMBARACO]: '#0D9488',
    [ProcessStatus.FINALIZADO]: '#10B981',
    [ProcessStatus.CANCELADO]: '#EF4444',
  };

  const statusPieData = Object.values(ProcessStatus).map((st) => {
    const count = processes.filter((p) => p.status === st).length;
    return { name: st, value: count, color: statusColors[st] };
  }).filter((d) => d.value > 0);

  return (
    <div className="space-y-6 animate-fadeIn pb-12 selection:bg-yellow-400 selection:text-black">
      {isPresentationMode && (
        <DashboardPresentationMode
          processes={processes}
          kpis={kpis}
          currency={currency}
          onExit={() => setIsPresentationMode(false)}
          onViewProcess={onViewProcess}
        />
      )}
      {/* Top Banner / Hero Welcome */}
      <div className="bg-gradient-to-r from-black via-zinc-950 to-black rounded-3xl p-6 sm:p-8 text-white shadow-2xl relative overflow-hidden border border-zinc-800">
        <div className="absolute top-0 right-0 w-96 h-96 bg-yellow-400/10 rounded-full blur-3xl pointer-events-none"></div>
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-yellow-400/10 border border-yellow-400/30 text-yellow-400 text-xs font-black uppercase tracking-wider">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>PRO TORK • COMEX EXECUTIVE DASHBOARD</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
              Gestão Global de Exportações
            </h2>
            <p className="text-sm text-zinc-300 leading-relaxed">
              Você possui <strong className="text-yellow-400 font-extrabold">{kpis.processosAtivos} processos ativos</strong> em andamento, movimentando um volume total FOB de <strong className="text-white font-extrabold">{formatMoney(kpis.valorFOBTotal)}</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <OutlinedButton
              icon={<Tv2 className="w-4 h-4" />}
              onClick={() => setIsPresentationMode(true)}
              className="!border-yellow-400 !bg-yellow-400 !text-black hover:!bg-yellow-300 font-black shadow-lg"
            >
              Modo Apresentação (TV)
            </OutlinedButton>
            <OutlinedButton
              icon={<FolderKanban className="w-4 h-4" />}
              onClick={onViewAllProcesses}
              className="!border-zinc-700 !bg-zinc-900 !text-white hover:!bg-zinc-800 hover:!border-yellow-500 font-bold"
            >
              Ver Processos
            </OutlinedButton>
            <OutlinedButton
              icon={<BarChart2 className="w-4 h-4" />}
              onClick={onViewInsights}
              className="!border-yellow-500/50 !bg-yellow-400/10 !text-yellow-400 hover:!bg-yellow-400 hover:!text-black font-extrabold"
            >
              Relatório Completo
            </OutlinedButton>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Processos Ativos"
          value={kpis.processosAtivos}
          subtitle={`${kpis.totalProcessos} processos totais registrados`}
          icon={FolderKanban}
          iconBg="bg-yellow-400/10"
          iconColor="text-yellow-400"
          onClick={onViewAllProcesses}
        />

        <StatCard
          title="Valor FOB Total"
          value={formatMoney(kpis.valorFOBTotal)}
          subtitle={`Valor CIF: ${formatMoney(kpis.valorCIFTotal)}`}
          icon={DollarSign}
          iconBg="bg-emerald-950"
          iconColor="text-emerald-400"
        />

        <StatCard
          title="Processos em Atraso"
          value={kpis.emAtraso}
          subtitle={kpis.emAtraso > 0 ? 'Exigem atenção operacional' : 'Todas as entregas dentro do prazo'}
          icon={AlertTriangle}
          iconBg={kpis.emAtraso > 0 ? 'bg-red-950' : 'bg-zinc-900'}
          iconColor={kpis.emAtraso > 0 ? 'text-red-400' : 'text-zinc-500'}
        />

        <StatCard
          title="Tempo Médio (Lead Time)"
          value={`${kpis.tempoMedioDias} dias`}
          subtitle="Do registro à entrega no destino"
          icon={Clock}
          iconBg="bg-amber-950"
          iconColor="text-amber-400"
        />
      </div>

      {/* Secondary KPI Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-zinc-950 p-4 rounded-2xl border border-zinc-800 shadow-md">
        <div className="p-3 text-center border-r border-zinc-800 last:border-0">
          <p className="text-[10px] uppercase tracking-wider text-zinc-400 font-bold">Concluídos com Sucesso</p>
          <p className="text-xl font-black text-emerald-400 mt-1 flex items-center justify-center space-x-1">
            <CheckCircle2 className="w-4 h-4" />
            <span>{kpis.concluidos}</span>
          </p>
        </div>
        <div className="p-3 text-center border-r border-zinc-800 last:border-0">
          <p className="text-[10px] uppercase tracking-wider text-zinc-400 font-bold">Clientes Ativos</p>
          <p className="text-xl font-black text-white mt-1 flex items-center justify-center space-x-1">
            <Users className="w-4 h-4 text-yellow-400" />
            <span>{kpis.clientesAtivos}</span>
          </p>
        </div>
        <div className="p-3 text-center border-r border-zinc-800 last:border-0">
          <p className="text-[10px] uppercase tracking-wider text-zinc-400 font-bold">Países Atendidos</p>
          <p className="text-xl font-black text-white mt-1 flex items-center justify-center space-x-1">
            <Globe2 className="w-4 h-4 text-blue-400" />
            <span>{kpis.paisesAtendidos}</span>
          </p>
        </div>
        <div className="p-3 text-center">
          <p className="text-[10px] uppercase tracking-wider text-zinc-400 font-bold">Ticket Médio FOB</p>
          <p className="text-xl font-black text-yellow-400 mt-1">
            {formatMoney(kpis.ticketMedioFOB)}
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Trend Area Chart */}
        <div className="lg:col-span-2 bg-zinc-950 p-6 rounded-2xl border border-zinc-800 shadow-md space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-black text-white uppercase tracking-tight">Evolução Mensal de Valor Exportado (FOB)</h3>
              <p className="text-xs text-zinc-400">Volume financeiro acumulado por mês de abertura</p>
            </div>
            <button
              onClick={onViewInsights}
              className="text-xs font-bold text-yellow-400 hover:text-yellow-300 flex items-center space-x-1 cursor-pointer"
            >
              <span>Ver detalhes</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={kpis.monthlyTrends} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorFOB" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FACC15" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#FACC15" stopOpacity={0.0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#27272A" />
                <XAxis dataKey="month" tickLine={false} axisLine={{ stroke: '#3F3F46' }} tick={{ fill: '#A1A1AA', fontSize: 12 }} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: '#A1A1AA', fontSize: 11 }}
                  tickFormatter={(val) => `$${(val / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  formatter={(val) => [formatMoney(Number(val ?? 0)), 'Valor FOB']}
                  labelStyle={{ fontWeight: 'bold', color: '#FACC15' }}
                  contentStyle={{ backgroundColor: '#18181B', borderRadius: '12px', border: '1px solid #27272A', color: '#FFFFFF' }}
                />
                <Area type="monotone" dataKey="valueFOB" stroke="#FACC15" strokeWidth={3} fillOpacity={1} fill="url(#colorFOB)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Status Breakdown Pie */}
        <div className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 shadow-md space-y-4 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-black text-white uppercase tracking-tight">Distribuição por Status</h3>
            <p className="text-xs text-zinc-400">Proporção dos processos na esteira</p>
          </div>

          <div className="h-48 w-full flex items-center justify-center relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusPieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={80}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {statusPieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val, name) => [`${val ?? 0} processo(s)`, String(name ?? '')]}
                  contentStyle={{ backgroundColor: '#18181B', borderRadius: '12px', border: '1px solid #27272A', color: '#FFFFFF' }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
              <span className="text-2xl font-black text-yellow-400">{kpis.totalProcessos}</span>
              <span className="text-[10px] uppercase tracking-widest text-zinc-400 font-bold">Processos</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-zinc-800">
            {statusPieData.slice(0, 4).map((st) => (
              <div key={st.name} className="flex items-center space-x-2 truncate">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: st.color }} />
                <span className="text-zinc-400 text-[11px] truncate">{st.name}:</span>
                <span className="font-bold text-white text-[11px]">{st.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent & Prioritized Processes Table */}
      <div className="bg-zinc-950 rounded-2xl border border-zinc-800 shadow-md overflow-hidden">
        <div className="p-5 border-b border-zinc-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-black text-white uppercase tracking-tight flex items-center space-x-2">
              <CalendarClock className="w-4 h-4 text-yellow-400" />
              <span>Acompanhamento de Embarques &amp; Deadlines</span>
            </h3>
            <p className="text-xs text-zinc-400">
              Visualização detalhada ordenada e filtrada por prazo (Deadline Draft e Carga)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={tableDeadlineFilter || 'ALL'}
              onChange={(e) =>
                setTableDeadlineFilter(e.target.value as ProcessFilter['deadlineFilter'])
              }
              className="px-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-bold text-yellow-400 cursor-pointer focus:outline-none focus:ring-2 focus:ring-yellow-400"
              title="Filtrar por Prazo"
            >
              <option value="ALL">Prazo: Todos</option>
              <option value="COM_PRAZO">Com Deadline</option>
              <option value="ATRASADOS">Atrasados</option>
              <option value="PROXIMOS_7D">Próximos 7 Dias</option>
              <option value="SEM_PRAZO">Sem Prazo (A definir)</option>
            </select>

            <div className="relative inline-flex items-center">
              <ArrowUpDown className="absolute left-2.5 w-3.5 h-3.5 text-yellow-400 pointer-events-none" />
              <select
                value={tableSort}
                onChange={(e) => setTableSort(e.target.value as SortOption)}
                className="pl-8 pr-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-bold text-zinc-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-yellow-400"
                title="Ordenar processos"
              >
                <option value="prazo_proximo">Ordenar: Prazo (Deadlines)</option>
                <option value="deadline_draft">Ordenar: Deadline Draft</option>
                <option value="deadline_carga">Ordenar: Deadline Carga</option>
                <option value="recente">Ordenar: Mais Recentes</option>
                <option value="maior_valor">Ordenar: Maior Valor FOB</option>
              </select>
            </div>

            <OutlinedButton size="sm" onClick={onViewAllProcesses} className="!border-zinc-700 !bg-zinc-900 !text-zinc-200 hover:!border-yellow-500 font-bold">
              Ver Todos ({processes.length})
            </OutlinedButton>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-zinc-300">
            <thead className="bg-zinc-900 text-zinc-400 uppercase font-bold text-[10px] tracking-widest border-b border-zinc-800">
              <tr>
                <th className="py-3.5 px-4">ID</th>
                <th className="py-3.5 px-4">Cliente / País</th>
                <th className="py-3.5 px-4">Carga(s)</th>
                <th className="py-3.5 px-4">Modal / Equipamento(s)</th>
                <th className="py-3.5 px-4">Deadline Draft</th>
                <th className="py-3.5 px-4">Deadline Carga</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80 font-medium">
              {recentProcesses.length > 0 ? (
                recentProcesses.map((p) => {
                  const isMaritime = p.modal === 'MARITIMO';
                  const equipmentStr = [
                    p.equipamentoQtd ? `${p.equipamentoQtd}x` : '',
                    p.equipamentoTamanho
                      ? p.equipamentoTamanho === 'LCL'
                        ? 'LCL'
                        : `${p.equipamentoTamanho}'`
                      : '',
                    p.equipamentoTipo || '',
                  ]
                    .filter(Boolean)
                    .join(' ');
                  const todayStr = getOperationalTodayIso();
                  const isFinished =
                    p.status === ProcessStatus.FINALIZADO || p.status === ProcessStatus.CANCELADO;
                  const draftLate = Boolean(!isFinished && p.embarque && p.embarque < todayStr);
                  const cargaLate = Boolean(!isFinished && p.previsao && p.previsao < todayStr);

                  return (
                    <tr key={p.id} className="hover:bg-zinc-900/60 transition-colors">
                      <td className="py-3.5 px-4 font-black text-yellow-400 whitespace-nowrap">
                        {p.id}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-white">{p.cliente}</p>
                        <p className="text-[11px] text-zinc-400">{p.pais || p.paisDestino}</p>
                      </td>
                      <td className="py-3.5 px-4 max-w-[220px] truncate text-zinc-300" title={p.cargas || p.proforma?.name || p.produto}>
                        {p.cargas || p.proforma?.name || p.produto || 'Não informado'}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <div className="flex items-center space-x-1.5">
                            <ModalBadge modal={p.modal} />
                            <IncotermBadge incoterm={p.incoterm} size="sm" />
                          </div>
                          {isMaritime && (
                            <span className="text-[10px] font-bold text-yellow-400 bg-yellow-400/10 border border-yellow-400/30 px-2 py-0.5 rounded">
                              Equip.: {equipmentStr || 'A definir'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {p.embarque ? (
                          <span className={`font-bold ${draftLate ? 'text-rose-400' : 'text-white'}`}>
                            {formatIsoToBR(p.embarque)}
                            {p.horaEmbarque ? ` • ${p.horaEmbarque}` : ''}
                          </span>
                        ) : (
                          <span className="text-zinc-500">A definir</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {p.previsao ? (
                          <span className={`font-bold ${cargaLate ? 'text-rose-400' : 'text-white'}`}>
                            {formatIsoToBR(p.previsao)}
                            {p.horaPrevisao ? ` • ${p.horaPrevisao}` : ''}
                          </span>
                        ) : (
                          <span className="text-zinc-500">A definir</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusBadge status={p.status} size="sm" />
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          onClick={() => onViewProcess(p.id)}
                          className="p-2 rounded-lg bg-yellow-400/10 border border-yellow-400/20 text-yellow-400 hover:bg-yellow-400 hover:text-black transition-colors font-bold inline-flex items-center space-x-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Detalhes</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="py-8 px-4 text-center text-zinc-500">
                    Nenhum processo corresponde ao filtro de prazo selecionado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
