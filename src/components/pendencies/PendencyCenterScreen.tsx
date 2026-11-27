import React, { useMemo, useState } from 'react';
import {
  ChecklistItem,
  ExportProcess,
  ProcessStatus,
  STATUS_CONFIGS,
} from '../../types/exportProcess';
import { User } from '../../data/repository/UserRepository';
import { getLocalTodayIso } from '../../domain/usecases/exportUseCases';
import { formatIsoToBR } from '../common/DatePickerInput';
import { addDaysToOperationalIso, diffOperationalCalendarDays, formatOperationalDateBR } from '../../utils/dateUtils';
import {
  AlertTriangle,
  ArrowUpDown,
  ArrowUpRight,
  CheckCircle2,
  CheckSquare,
  Clock,
  ListChecks,
  Plus,
  RotateCcw,
  Search,
  Square,
  UserCheck,
  X,
} from 'lucide-react';

interface PendencyCenterScreenProps {
  processes: ExportProcess[];
  users: User[];
  activeUser: User;
  onViewProcess: (processId: string) => void;
  onToggleChecklistItem: (processId: string, itemId: string) => void;
  onUpdateChecklistItem: (
    processId: string,
    itemId: string,
    patch: Partial<ChecklistItem>
  ) => void;
  onAddChecklistItem: (
    processId: string,
    item: { title: string; responsavel?: string; prazo?: string; categoria?: string }
  ) => void;
}

type QuickViewTab = 'ALL' | 'MINE' | 'PENDING' | 'OVERDUE' | 'NEXT_7D' | 'DONE';
type DeadlineFilterMode =
  | 'ALL'
  | 'OVERDUE'
  | 'TODAY'
  | 'NEXT_7D'
  | 'NEXT_30D'
  | 'NO_DEADLINE';
type SortField = 'prazo' | 'processo' | 'atividade' | 'responsavel' | 'situacao';

type TaskSituation = 'ATRASADA' | 'PENDENTE' | 'CONCLUIDA';

interface GlobalTaskRow {
  process: ExportProcess;
  task: ChecklistItem;
  situation: TaskSituation;
  daysOverdue: number;
  daysUntilDue: number | null;
  assigneeName: string;
  assigneeUser?: User;
}

function getRelativeDueLabel(
  prazo: string | undefined,
  completed: boolean,
  todayStr: string
): { text: string; daysOverdue: number; daysUntilDue: number | null } {
  if (!prazo) {
    return { text: 'Sem prazo', daysOverdue: 0, daysUntilDue: null };
  }
  if (!prazo || !/^\d{4}-\d{2}-\d{2}$/.test(prazo)) {
    return { text: '', daysOverdue: 0, daysUntilDue: null };
  }
  const diffDays = diffOperationalCalendarDays(todayStr, prazo);
  if (completed) {
    return {
      text: diffDays === 0 ? 'Hoje' : diffDays < 0 ? `${Math.abs(diffDays)}d atrás` : `Em ${diffDays}d`,
      daysOverdue: 0,
      daysUntilDue: diffDays,
    };
  }
  if (diffDays < 0) {
    const overdue = Math.abs(diffDays);
    return {
      text: overdue === 1 ? 'Vencida há 1 dia' : `Vencida há ${overdue} dias`,
      daysOverdue: overdue,
      daysUntilDue: diffDays,
    };
  }
  if (diffDays === 0) {
    return { text: 'Vence hoje', daysOverdue: 0, daysUntilDue: 0 };
  }
  if (diffDays === 1) {
    return { text: 'Vence amanhã', daysOverdue: 0, daysUntilDue: 1 };
  }
  return { text: `Em ${diffDays} dias`, daysOverdue: 0, daysUntilDue: diffDays };
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part[0] || '')
    .join('')
    .substring(0, 2)
    .toUpperCase();
}

export const PendencyCenterScreen: React.FC<PendencyCenterScreenProps> = ({
  processes,
  users,
  activeUser,
  onViewProcess,
  onToggleChecklistItem,
  onUpdateChecklistItem,
  onAddChecklistItem,
}) => {
  const [quickTab, setQuickTab] = useState<QuickViewTab>('ALL');
  const [searchText, setSearchText] = useState('');
  const [responsibleFilter, setResponsibleFilter] = useState<string>('ALL');
  const [processFilter, setProcessFilter] = useState<string>('ALL');
  const [deadlineFilter, setDeadlineFilter] = useState<DeadlineFilterMode>('ALL');
  const [prazoFrom, setPrazoFrom] = useState('');
  const [prazoTo, setPrazoTo] = useState('');
  const [includeClosedProcesses, setIncludeClosedProcesses] = useState(false);

  const [sortField, setSortField] = useState<SortField>('prazo');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  // Quick Add Task panel
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newTaskProcessId, setNewTaskProcessId] = useState<string>(
    () => processes.find((p) => p.status !== ProcessStatus.CANCELADO)?.id || processes[0]?.id || ''
  );
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskResp, setNewTaskResp] = useState(activeUser.name);
  const [newTaskPrazo, setNewTaskPrazo] = useState('');
  const [newTaskCategoria, setNewTaskCategoria] = useState('Documentação');

  const todayStr = getLocalTodayIso();
  const next7Str = useMemo(() => addDaysToOperationalIso(todayStr, 7), [todayStr]);
  const next30Str = useMemo(() => addDaysToOperationalIso(todayStr, 30), [todayStr]);

  const usersByName = useMemo(() => {
    const map = new Map<string, User>();
    users.forEach((u) => {
      map.set(u.name.trim().toLowerCase(), u);
    });
    return map;
  }, [users]);

  // Flatten all tasks from processes
  const allTaskRows = useMemo<GlobalTaskRow[]>(() => {
    const rows: GlobalTaskRow[] = [];

    processes.forEach((proc) => {
      const isClosed =
        proc.status === ProcessStatus.FINALIZADO || proc.status === ProcessStatus.CANCELADO;
      if (!includeClosedProcesses && isClosed) return;

      (proc.checklist || []).forEach((task) => {
        const dueInfo = getRelativeDueLabel(task.prazo, task.completed, todayStr);
        const isOverdue = !task.completed && Boolean(task.prazo && task.prazo < todayStr);
        const situation: TaskSituation = task.completed
          ? 'CONCLUIDA'
          : isOverdue
          ? 'ATRASADA'
          : 'PENDENTE';

        const assigneeName = (task.responsavel || '').trim();
        const assigneeUser = assigneeName
          ? usersByName.get(assigneeName.toLowerCase())
          : undefined;

        rows.push({
          process: proc,
          task,
          situation,
          daysOverdue: dueInfo.daysOverdue,
          daysUntilDue: dueInfo.daysUntilDue,
          assigneeName,
          assigneeUser,
        });
      });
    });

    return rows;
  }, [processes, includeClosedProcesses, todayStr, usersByName]);

  // Global counts across current scope
  const summaryCounts = useMemo(() => {
    let total = allTaskRows.length;
    let pending = 0;
    let overdue = 0;
    let done = 0;
    let mineOpen = 0;
    let next7 = 0;

    const activeNameLower = activeUser.name.trim().toLowerCase();

    allTaskRows.forEach((r) => {
      if (r.situation === 'CONCLUIDA') {
        done++;
      } else {
        pending++;
        if (r.situation === 'ATRASADA') overdue++;
        if (r.assigneeName.toLowerCase() === activeNameLower) mineOpen++;
        if (r.task.prazo && r.task.prazo >= todayStr && r.task.prazo <= next7Str) {
          next7++;
        }
      }
    });

    return { total, pending, overdue, done, mineOpen, next7 };
  }, [allTaskRows, activeUser.name, todayStr, next7Str]);

  // Unique responsible names (Team users + any custom values in tasks)
  const responsibleOptions = useMemo(() => {
    const names = new Set<string>();
    users.forEach((u) => {
      if (u.name?.trim()) names.add(u.name.trim());
    });
    allTaskRows.forEach((r) => {
      if (r.assigneeName) names.add(r.assigneeName);
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [users, allTaskRows]);

  // Process options sorted by ID
  const processOptions = useMemo(() => {
    return processes
      .filter(
        (p) =>
          includeClosedProcesses ||
          (p.status !== ProcessStatus.FINALIZADO && p.status !== ProcessStatus.CANCELADO)
      )
      .slice()
      .sort((a, b) => a.id.localeCompare(b.id));
  }, [processes, includeClosedProcesses]);

  // Apply all filters & sorting
  const filteredRows = useMemo(() => {
    const activeNameLower = activeUser.name.trim().toLowerCase();
    const q = searchText.trim().toLowerCase();

    const result = allTaskRows.filter((row) => {
      // Quick tab filter
      if (quickTab === 'MINE') {
        if (row.assigneeName.toLowerCase() !== activeNameLower) return false;
      } else if (quickTab === 'PENDING') {
        if (row.situation === 'CONCLUIDA') return false;
      } else if (quickTab === 'OVERDUE') {
        if (row.situation !== 'ATRASADA') return false;
      } else if (quickTab === 'NEXT_7D') {
        if (
          row.situation === 'CONCLUIDA' ||
          !row.task.prazo ||
          row.task.prazo < todayStr ||
          row.task.prazo > next7Str
        ) {
          return false;
        }
      } else if (quickTab === 'DONE') {
        if (row.situation !== 'CONCLUIDA') return false;
      }

      // Responsible dropdown filter
      if (responsibleFilter === '__UNASSIGNED__') {
        if (row.assigneeName !== '') return false;
      } else if (responsibleFilter !== 'ALL') {
        if (row.assigneeName.toLowerCase() !== responsibleFilter.toLowerCase()) return false;
      }

      // Process dropdown filter
      if (processFilter !== 'ALL') {
        if (row.process.id !== processFilter) return false;
      }

      // Deadline preset filter
      if (deadlineFilter === 'OVERDUE') {
        if (row.situation !== 'ATRASADA') return false;
      } else if (deadlineFilter === 'TODAY') {
        if (row.task.prazo !== todayStr) return false;
      } else if (deadlineFilter === 'NEXT_7D') {
        if (!row.task.prazo || row.task.prazo < todayStr || row.task.prazo > next7Str) {
          return false;
        }
      } else if (deadlineFilter === 'NEXT_30D') {
        if (!row.task.prazo || row.task.prazo < todayStr || row.task.prazo > next30Str) {
          return false;
        }
      } else if (deadlineFilter === 'NO_DEADLINE') {
        if (row.task.prazo) return false;
      }

      // Explicit date range
      if (prazoFrom) {
        if (!row.task.prazo || row.task.prazo < prazoFrom) return false;
      }
      if (prazoTo) {
        if (!row.task.prazo || row.task.prazo > prazoTo) return false;
      }

      // Search query
      if (q) {
        const matches =
          row.process.id.toLowerCase().includes(q) ||
          row.process.cliente.toLowerCase().includes(q) ||
          row.task.title.toLowerCase().includes(q) ||
          (row.task.categoria || '').toLowerCase().includes(q) ||
          row.assigneeName.toLowerCase().includes(q);
        if (!matches) return false;
      }

      return true;
    });

    // Sort rows
    result.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'prazo') {
        // Keep overdue/pending first when ascending, or sort strictly by prazo with empty at bottom
        if (a.task.completed !== b.task.completed) {
          return a.task.completed ? 1 : -1;
        }
        const pa = a.task.prazo || '9999-12-31';
        const pb = b.task.prazo || '9999-12-31';
        cmp = pa.localeCompare(pb);
        if (cmp === 0) cmp = a.process.id.localeCompare(b.process.id);
      } else if (sortField === 'processo') {
        cmp = a.process.id.localeCompare(b.process.id);
      } else if (sortField === 'atividade') {
        cmp = a.task.title.localeCompare(b.task.title);
      } else if (sortField === 'responsavel') {
        cmp = (a.assigneeName || 'zzz').localeCompare(b.assigneeName || 'zzz');
      } else if (sortField === 'situacao') {
        const order: Record<TaskSituation, number> = {
          ATRASADA: 0,
          PENDENTE: 1,
          CONCLUIDA: 2,
        };
        cmp = order[a.situation] - order[b.situation];
      }
      return sortAsc ? cmp : -cmp;
    });

    return result;
  }, [
    allTaskRows,
    activeUser.name,
    searchText,
    quickTab,
    responsibleFilter,
    processFilter,
    deadlineFilter,
    prazoFrom,
    prazoTo,
    todayStr,
    next7Str,
    next30Str,
    sortField,
    sortAsc,
  ]);

  const hasActiveFilters =
    quickTab !== 'ALL' ||
    responsibleFilter !== 'ALL' ||
    processFilter !== 'ALL' ||
    deadlineFilter !== 'ALL' ||
    Boolean(prazoFrom) ||
    Boolean(prazoTo) ||
    Boolean(searchText.trim()) ||
    includeClosedProcesses;

  const resetFilters = () => {
    setQuickTab('ALL');
    setSearchText('');
    setResponsibleFilter('ALL');
    setProcessFilter('ALL');
    setDeadlineFilter('ALL');
    setPrazoFrom('');
    setPrazoTo('');
    setIncludeClosedProcesses(false);
  };

  const handleSortClick = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const handleAddTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskProcessId || !newTaskTitle.trim()) return;
    onAddChecklistItem(newTaskProcessId, {
      title: newTaskTitle.trim(),
      responsavel: newTaskResp || activeUser.name,
      prazo: newTaskPrazo,
      categoria: newTaskCategoria,
    });
    setNewTaskTitle('');
    setNewTaskPrazo('');
    setIsAddOpen(false);
  };

  return (
    <div className="space-y-5 animate-fadeIn pb-12 selection:bg-yellow-400 selection:text-black">
      {/* Top Logged-in Analyst Banner & Summary Metrics */}
      <div className="bg-zinc-950 p-5 rounded-2xl border border-zinc-800 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {activeUser.avatarUrl ? (
              <img
                src={activeUser.avatarUrl}
                alt={activeUser.name}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover border border-yellow-400 shrink-0"
              />
            ) : (
              <div
                className={`w-10 h-10 rounded-full ${activeUser.avatarBg || 'bg-yellow-400'} ${
                  activeUser.avatarBg?.includes('yellow') ? 'text-black' : 'text-white'
                } font-black flex items-center justify-center text-sm shrink-0`}
              >
                {getInitials(activeUser.name)}
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-black text-white">
                  Central Global de Pendências
                </h2>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-yellow-400/10 text-yellow-400 border border-yellow-400/30">
                  Analista logado: {activeUser.name}
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-0.5">
                Gerencie todas as atividades, responsáveis e prazos de todas as exportações em uma única tela.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setNewTaskProcessId(
                  processFilter !== 'ALL'
                    ? processFilter
                    : processOptions[0]?.id || processes[0]?.id || ''
                );
                setNewTaskResp(activeUser.name);
                setIsAddOpen((prev) => !prev);
              }}
              className="px-3.5 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Nova Tarefa</span>
            </button>
          </div>
        </div>

        {/* High-Density KPI Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-zinc-800/80">
          <button
            type="button"
            onClick={() => setQuickTab('ALL')}
            className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
              quickTab === 'ALL'
                ? 'bg-zinc-900 border-zinc-600'
                : 'bg-zinc-900/40 border-zinc-800 hover:border-zinc-700'
            }`}
          >
            <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Total de Tarefas
            </span>
            <span className="block text-xl font-black text-white font-mono tabular-nums mt-0.5">
              {summaryCounts.total}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setQuickTab('MINE')}
            className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
              quickTab === 'MINE'
                ? 'bg-yellow-400/10 border-yellow-400/60'
                : 'bg-zinc-900/40 border-zinc-800 hover:border-yellow-500/40'
            }`}
          >
            <span className="block text-[10px] font-bold uppercase tracking-wider text-yellow-400">
              Minhas Pendências
            </span>
            <span className="block text-xl font-black text-yellow-400 font-mono tabular-nums mt-0.5">
              {summaryCounts.mineOpen}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setQuickTab('PENDING')}
            className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
              quickTab === 'PENDING'
                ? 'bg-zinc-900 border-zinc-500'
                : 'bg-zinc-900/40 border-zinc-800 hover:border-zinc-700'
            }`}
          >
            <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Em Aberto
            </span>
            <span className="block text-xl font-black text-zinc-100 font-mono tabular-nums mt-0.5">
              {summaryCounts.pending}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setQuickTab('OVERDUE')}
            className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
              quickTab === 'OVERDUE'
                ? 'bg-rose-950/50 border-rose-500'
                : 'bg-zinc-900/40 border-zinc-800 hover:border-rose-500/50'
            }`}
          >
            <span className="block text-[10px] font-bold uppercase tracking-wider text-rose-400">
              Tarefas Vencidas
            </span>
            <span className="block text-xl font-black text-rose-400 font-mono tabular-nums mt-0.5">
              {summaryCounts.overdue}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setQuickTab('DONE')}
            className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
              quickTab === 'DONE'
                ? 'bg-emerald-950/40 border-emerald-500/70'
                : 'bg-zinc-900/40 border-zinc-800 hover:border-emerald-500/40'
            }`}
          >
            <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-400">
              Concluídas
            </span>
            <span className="block text-xl font-black text-emerald-400 font-mono tabular-nums mt-0.5">
              {summaryCounts.done}
            </span>
          </button>
        </div>
      </div>

      {/* Inline Add Task Form */}
      {isAddOpen && (
        <form
          onSubmit={handleAddTaskSubmit}
          className="bg-zinc-950 p-4 rounded-2xl border border-yellow-400/50 space-y-3 animate-fadeIn"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black uppercase tracking-wider text-yellow-400 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>Adicionar Nova Tarefa a um Processo</span>
            </h3>
            <button
              type="button"
              onClick={() => setIsAddOpen(false)}
              className="p-1 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end text-xs">
            <div className="lg:col-span-3">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                Processo *
              </label>
              <select
                required
                value={newTaskProcessId}
                onChange={(e) => setNewTaskProcessId(e.target.value)}
                className="w-full px-2.5 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-white font-semibold focus:outline-none focus:ring-1 focus:ring-yellow-400"
              >
                {processes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id} — {p.cliente}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-3">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                Atividade *
              </label>
              <input
                type="text"
                required
                autoFocus
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Ex: Aprovação Proforma, Confirmação Booking..."
                className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-white placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-yellow-400"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                Responsável
              </label>
              <select
                value={newTaskResp}
                onChange={(e) => setNewTaskResp(e.target.value)}
                className="w-full px-2.5 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-white font-semibold focus:outline-none focus:ring-1 focus:ring-yellow-400"
              >
                <option value="">Sem atribuição</option>
                {responsibleOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                Prazo
              </label>
              <input
                type="date"
                value={newTaskPrazo}
                onChange={(e) => setNewTaskPrazo(e.target.value)}
                className="w-full px-2.5 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-white font-mono focus:outline-none focus:ring-1 focus:ring-yellow-400"
              />
            </div>

            <div className="lg:col-span-2 flex items-center gap-2">
              <select
                value={newTaskCategoria}
                onChange={(e) => setNewTaskCategoria(e.target.value)}
                className="flex-1 px-2 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-white font-semibold focus:outline-none focus:ring-1 focus:ring-yellow-400"
              >
                <option value="Comercial">Comercial</option>
                <option value="Documentação">Documentação</option>
                <option value="Logística">Logística</option>
                <option value="Produção">Produção</option>
                <option value="Fiscal">Fiscal</option>
                <option value="Aduaneiro">Aduaneiro</option>
                <option value="Certificados">Certificados</option>
                <option value="Financeiro">Financeiro</option>
              </select>
              <button
                type="submit"
                disabled={!newTaskTitle.trim() || !newTaskProcessId}
                className="px-3.5 py-2 rounded-lg bg-yellow-400 hover:bg-yellow-300 disabled:opacity-40 text-black font-black cursor-pointer whitespace-nowrap"
              >
                Salvar
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Main Global Tasks Container (Platfio-inspired dark toolbar + dense data table) */}
      <div className="bg-zinc-950 rounded-2xl border border-zinc-800 overflow-hidden shadow-md">
        {/* Toolbar Row 1: View Tabs + Search */}
        <div className="px-4 py-3 border-b border-zinc-800 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {[
              { id: 'ALL' as QuickViewTab, label: 'Todas', count: summaryCounts.total },
              {
                id: 'MINE' as QuickViewTab,
                label: `Minhas (${activeUser.name.split(' ')[0]})`,
                count: summaryCounts.mineOpen,
              },
              { id: 'PENDING' as QuickViewTab, label: 'Pendentes', count: summaryCounts.pending },
              { id: 'OVERDUE' as QuickViewTab, label: 'Atrasadas', count: summaryCounts.overdue },
              { id: 'NEXT_7D' as QuickViewTab, label: 'Próx. 7 dias', count: summaryCounts.next7 },
              { id: 'DONE' as QuickViewTab, label: 'Concluídas', count: summaryCounts.done },
            ].map((tab) => {
              const active = quickTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setQuickTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? tab.id === 'OVERDUE'
                        ? 'bg-rose-500 text-white'
                        : 'bg-yellow-400 text-black'
                      : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active
                        ? tab.id === 'OVERDUE'
                          ? 'text-white/90'
                          : 'text-black/80'
                        : 'text-zinc-500'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Buscar atividade, processo, cliente..."
                className="w-full pl-8 pr-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-yellow-400"
              />
            </div>

            <label className="inline-flex items-center gap-1.5 text-xs text-zinc-400 cursor-pointer select-none px-2 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 whitespace-nowrap">
              <input
                type="checkbox"
                checked={includeClosedProcesses}
                onChange={(e) => setIncludeClosedProcesses(e.target.checked)}
                className="rounded border-zinc-700 accent-yellow-400"
              />
              <span>Incluir finalizados</span>
            </label>
          </div>
        </div>

        {/* Toolbar Row 2: Dedicated Filters (Responsável, Processo, Prazo, Período) */}
        <div className="px-4 py-3 bg-zinc-900/40 border-b border-zinc-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end text-xs">
          <div className="lg:col-span-3">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
              Filtrar por Responsável
            </label>
            <select
              value={responsibleFilter}
              onChange={(e) => setResponsibleFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white focus:outline-none focus:ring-1 focus:ring-yellow-400"
            >
              <option value="ALL">Todos os responsáveis</option>
              <option value={activeUser.name}>Meu usuário ({activeUser.name})</option>
              <option value="__UNASSIGNED__">Sem responsável atribuído</option>
              {responsibleOptions
                .filter((n) => n !== activeUser.name)
                .map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
              Filtrar por Processo
            </label>
            <select
              value={processFilter}
              onChange={(e) => setProcessFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white focus:outline-none focus:ring-1 focus:ring-yellow-400"
            >
              <option value="ALL">Todos os processos</option>
              {processOptions.map((proc) => (
                <option key={proc.id} value={proc.id}>
                  {proc.id} — {proc.cliente}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
              Filtrar por Prazo
            </label>
            <select
              value={deadlineFilter}
              onChange={(e) => setDeadlineFilter(e.target.value as DeadlineFilterMode)}
              className="w-full px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-white focus:outline-none focus:ring-1 focus:ring-yellow-400"
            >
              <option value="ALL">Todos os prazos</option>
              <option value="OVERDUE">Vencidas (Atrasadas)</option>
              <option value="TODAY">Vence hoje</option>
              <option value="NEXT_7D">Próximos 7 dias</option>
              <option value="NEXT_30D">Próximos 30 dias</option>
              <option value="NO_DEADLINE">Sem prazo definido</option>
            </select>
          </div>

          <div className="lg:col-span-3">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
              Período de Prazo
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={prazoFrom}
                onChange={(e) => setPrazoFrom(e.target.value)}
                title="Prazo a partir de"
                className="w-1/2 px-2 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-[11px] text-white font-mono focus:outline-none focus:ring-1 focus:ring-yellow-400"
              />
              <input
                type="date"
                value={prazoTo}
                onChange={(e) => setPrazoTo(e.target.value)}
                title="Prazo até"
                className="w-1/2 px-2 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-[11px] text-white font-mono focus:outline-none focus:ring-1 focus:ring-yellow-400"
              />
            </div>
          </div>

          <div className="lg:col-span-1 flex items-center justify-end">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-rose-300 font-bold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                title="Limpar filtros"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Limpar</span>
              </button>
            ) : (
              <span className="text-[11px] font-mono text-zinc-500 tabular-nums py-1.5">
                {filteredRows.length} itens
              </span>
            )}
          </div>
        </div>

        {/* High-Density Task Table */}
        {filteredRows.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <ListChecks className="w-9 h-9 text-zinc-600 mx-auto" />
            <p className="text-sm font-bold text-white">
              Nenhuma tarefa encontrada para os filtros selecionados.
            </p>
            <p className="text-xs text-zinc-400">
              Ajuste os filtros de responsável, processo ou prazo, ou adicione uma nova atividade.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-200 cursor-pointer"
              >
                Limpar Filtros
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-zinc-800 bg-zinc-900/60 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  <th className="py-3 pl-4 pr-2 w-10 font-mono">#</th>
                  <th className="py-3 px-2 w-10 text-center" title="Concluir / Reabrir">
                    <CheckSquare className="w-3.5 h-3.5 mx-auto text-zinc-500" />
                  </th>
                  <th className="py-3 px-3">
                    <button
                      type="button"
                      onClick={() => handleSortClick('processo')}
                      className="inline-flex items-center gap-1 hover:text-white cursor-pointer uppercase"
                    >
                      <span>Processo</span>
                      <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-3 px-3">
                    <button
                      type="button"
                      onClick={() => handleSortClick('atividade')}
                      className="inline-flex items-center gap-1 hover:text-white cursor-pointer uppercase"
                    >
                      <span>Atividade</span>
                      <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-3 px-3">
                    <button
                      type="button"
                      onClick={() => handleSortClick('responsavel')}
                      className="inline-flex items-center gap-1 hover:text-white cursor-pointer uppercase"
                    >
                      <span>Responsável</span>
                      <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-3 px-3">
                    <button
                      type="button"
                      onClick={() => handleSortClick('prazo')}
                      className="inline-flex items-center gap-1 hover:text-white cursor-pointer uppercase"
                    >
                      <span>Prazo</span>
                      <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-3 px-3">Área</th>
                  <th className="py-3 px-3">
                    <button
                      type="button"
                      onClick={() => handleSortClick('situacao')}
                      className="inline-flex items-center gap-1 hover:text-white cursor-pointer uppercase"
                    >
                      <span>Situação</span>
                      <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-3 pl-3 pr-4 text-right">Ação</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-zinc-800/80">
                {filteredRows.map((row, idx) => {
                  const { process, task, situation, assigneeName, assigneeUser } = row;
                  const dueInfo = getRelativeDueLabel(task.prazo, task.completed, todayStr);
                  const stageLabel = STATUS_CONFIGS[process.status]?.label || process.status;
                  const isMine =
                    assigneeName.toLowerCase() === activeUser.name.trim().toLowerCase();

                  return (
                    <tr
                      key={`${process.id}-${task.id}`}
                      className={`transition-colors ${
                        situation === 'ATRASADA'
                          ? 'bg-rose-950/15 hover:bg-rose-950/30'
                          : task.completed
                          ? 'bg-zinc-950/40 opacity-75 hover:opacity-100 hover:bg-zinc-900/50'
                          : 'hover:bg-zinc-900/60'
                      }`}
                    >
                      {/* # Index */}
                      <td className="py-2.5 pl-4 pr-2 font-mono text-zinc-500 tabular-nums">
                        {idx + 1}
                      </td>

                      {/* Checkbox Complete Directly */}
                      <td className="py-2.5 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => onToggleChecklistItem(process.id, task.id)}
                          title={
                            task.completed
                              ? 'Reabrir tarefa'
                              : `Concluir como ${activeUser.name}`
                          }
                          className="p-1 rounded-md text-zinc-400 hover:text-yellow-400 cursor-pointer inline-flex items-center justify-center transition-colors"
                        >
                          {task.completed ? (
                            <CheckSquare className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Square
                              className={`w-4 h-4 ${
                                situation === 'ATRASADA' ? 'text-rose-400' : 'text-zinc-400'
                              }`}
                            />
                          )}
                        </button>
                      </td>

                      {/* Processo + Cliente */}
                      <td className="py-2.5 px-3 min-w-[175px]">
                        <button
                          type="button"
                          onClick={() => onViewProcess(process.id)}
                          className="text-left group cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`font-mono font-black group-hover:underline ${
                                situation === 'ATRASADA' ? 'text-rose-400' : 'text-yellow-400'
                              }`}
                            >
                              {process.id}
                            </span>
                            <span className="text-[10px] text-zinc-500 font-semibold">
                              · {stageLabel}
                            </span>
                          </div>
                          <p className="text-[11px] text-zinc-300 font-medium truncate max-w-[200px]">
                            {process.cliente}
                          </p>
                        </button>
                      </td>

                      {/* Atividade */}
                      <td className="py-2.5 px-3 min-w-[220px]">
                        <div className="flex flex-col">
                          <span
                            onClick={() => onToggleChecklistItem(process.id, task.id)}
                            className={`font-semibold text-[13px] cursor-pointer ${
                              task.completed ? 'line-through text-zinc-500' : 'text-zinc-100'
                            }`}
                          >
                            {task.title}
                          </span>
                          {task.completed && task.completedAt && (
                            <span className="text-[10px] text-emerald-400/80 mt-0.5">
                              Concluída por {task.completedBy || activeUser.name} em{' '}
                              {formatOperationalDateBR(task.completedAt)}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Responsável (Inline Changeable with Avatar) */}
                      <td className="py-2.5 px-3 min-w-[185px]">
                        <div
                          className={`inline-flex items-center gap-2 px-2 py-1 rounded-lg border ${
                            isMine
                              ? 'bg-yellow-400/10 border-yellow-400/40'
                              : 'bg-zinc-900 border-zinc-800'
                          }`}
                        >
                          {assigneeUser?.avatarUrl ? (
                            <img
                              src={assigneeUser.avatarUrl}
                              alt={assigneeName}
                              referrerPolicy="no-referrer"
                              className="w-5 h-5 rounded-full object-cover shrink-0"
                            />
                          ) : assigneeName ? (
                            <span
                              className={`w-5 h-5 rounded-full ${
                                assigneeUser?.avatarBg || 'bg-zinc-700'
                              } ${
                                assigneeUser?.avatarBg?.includes('yellow')
                                  ? 'text-black'
                                  : 'text-white'
                              } text-[9px] font-black flex items-center justify-center shrink-0`}
                            >
                              {getInitials(assigneeName)}
                            </span>
                          ) : (
                            <UserCheck className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                          )}

                          <select
                            value={assigneeName}
                            onChange={(e) =>
                              onUpdateChecklistItem(process.id, task.id, {
                                responsavel: e.target.value,
                              })
                            }
                            title="Alterar responsável"
                            className="bg-transparent text-xs font-semibold text-zinc-100 focus:outline-none cursor-pointer max-w-[130px]"
                          >
                            <option value="" className="bg-zinc-950 text-zinc-400">
                              Sem atribuição
                            </option>
                            {responsibleOptions.map((name) => (
                              <option
                                key={name}
                                value={name}
                                className="bg-zinc-950 text-white"
                              >
                                {name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>

                      {/* Prazo (Date + Relative Overdue Indicator + Inline Editable) */}
                      <td className="py-2.5 px-3 min-w-[155px]">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="date"
                              value={task.prazo || ''}
                              onChange={(e) =>
                                onUpdateChecklistItem(process.id, task.id, {
                                  prazo: e.target.value,
                                })
                              }
                              title={
                                task.prazo
                                  ? `Prazo: ${formatIsoToBR(task.prazo)}`
                                  : 'Definir prazo'
                              }
                              className={`bg-zinc-900 border rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums focus:outline-none focus:ring-1 focus:ring-yellow-400 cursor-pointer ${
                                situation === 'ATRASADA'
                                  ? 'border-rose-500/50 text-rose-300'
                                  : 'border-zinc-800 text-zinc-200'
                              }`}
                            />
                          </div>
                          <p
                            className={`text-[10px] font-semibold tabular-nums ${
                              situation === 'ATRASADA'
                                ? 'text-rose-400 font-bold'
                                : dueInfo.daysUntilDue === 0 && !task.completed
                                ? 'text-amber-300 font-bold'
                                : 'text-zinc-500'
                            }`}
                          >
                            {task.prazo ? `${formatIsoToBR(task.prazo)} · ${dueInfo.text}` : 'Sem prazo'}
                          </p>
                        </div>
                      </td>

                      {/* Área / Categoria */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="text-[11px] font-semibold text-zinc-300">
                          {task.categoria || 'Operacional'}
                        </span>
                      </td>

                      {/* Situação (Pendente / Atrasada / Concluída) */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {situation === 'CONCLUIDA' ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 font-bold text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Concluída</span>
                          </span>
                        ) : situation === 'ATRASADA' ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-950/70 border border-rose-500/50 text-rose-300 font-black text-[11px]">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>Atrasada</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-950/50 border border-amber-500/40 text-amber-300 font-bold text-[11px]">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span>Pendente</span>
                          </span>
                        )}
                      </td>

                      {/* Abrir Processo Correspondente */}
                      <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onViewProcess(process.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-yellow-500/50 text-yellow-400 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                          title={`Abrir processo ${process.id}`}
                        >
                          <span>Abrir</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
