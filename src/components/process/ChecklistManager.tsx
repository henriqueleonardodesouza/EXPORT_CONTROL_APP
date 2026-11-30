import React, { useState, useEffect } from 'react';
import {
  ChecklistItem,
  ChecklistTemplate,
  ExportProcess,
  STATUS_CONFIGS,
  TransportModal,
} from '../../types/exportProcess';
import { checklistTemplateRepository } from '../../data/repository/ChecklistTemplateRepository';
import { userRepository, User } from '../../data/repository/UserRepository';
import { formatIsoToBR } from '../common/DatePickerInput';
import { getOperationalTodayIso, formatOperationalDateBR } from '../../utils/dateUtils';
import { Modal } from '../common/Modal';
import { PrimaryButton, OutlinedButton } from '../common/Buttons';
import {
  CheckSquare,
  Square,
  Plus,
  Trash2,
  UserCheck,
  Calendar,
  Layers,
  Settings2,
  AlertTriangle,
  CheckCircle2,
  Sliders,
  CalendarClock,
} from 'lucide-react';

interface ProcessChecklistPanelProps {
  process: ExportProcess;
  activeUserName: string;
  onToggleItem: (processId: string, itemId: string) => void;
  onAddItem: (
    processId: string,
    item: { title: string; responsavel?: string; prazo?: string; categoria?: string }
  ) => void;
  onUpdateItem: (processId: string, itemId: string, patch: Partial<ChecklistItem>) => void;
  onDeleteItem: (processId: string, itemId: string) => void;
  onApplyTemplate: (processId: string, templateId: string, mode: 'replace' | 'merge') => void;
  onRecalculateDeadlines?: (processId: string) => void;
  onOpenTemplatesModal?: () => void;
}

export const ProcessChecklistPanel: React.FC<ProcessChecklistPanelProps> = ({
  process,
  onToggleItem,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onApplyTemplate,
  onRecalculateDeadlines,
  onOpenTemplatesModal,
}) => {
  const [templates, setTemplates] = useState<ChecklistTemplate[]>(() =>
    checklistTemplateRepository.getAll()
  );
  const [users, setUsers] = useState<User[]>(() => userRepository.getUsers());

  const [newTitle, setNewTitle] = useState('');
  const [newResp, setNewResp] = useState(process.responsavel || '');
  const [newPrazo, setNewPrazo] = useState(process.embarque || process.previsao || '');
  const [newCategoria, setNewCategoria] = useState('Documentação');
  const [selectedTemplateId, setSelectedTemplateId] = useState(
    process.checklistTemplateId || 'tpl-maritimo'
  );
  const [filterMode, setFilterMode] = useState<'ALL' | 'PENDING' | 'DONE'>('ALL');

  useEffect(() => {
    const unsubTpl = checklistTemplateRepository.subscribe(setTemplates);
    const unsubUsers = userRepository.subscribe((u) => setUsers(u));
    return () => {
      unsubTpl();
      unsubUsers();
    };
  }, []);

  const items = process.checklist || [];
  const completedCount = items.filter((i) => i.completed).length;
  const totalCount = items.length;
  const pendingCount = totalCount - completedCount;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const todayStr = getOperationalTodayIso();

  const visibleItems = items.filter((item) => {
    if (filterMode === 'PENDING') return !item.completed;
    if (filterMode === 'DONE') return item.completed;
    return true;
  });

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onAddItem(process.id, {
      title: newTitle.trim(),
      responsavel: newResp,
      prazo: newPrazo,
      categoria: newCategoria,
    });
    setNewTitle('');
  };

  const stageLabel = STATUS_CONFIGS[process.status]?.label || process.status;

  return (
    <div className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 shadow-md space-y-6 text-zinc-100 animate-fadeIn">
      {/* Header matching user blueprint: EX-2026-015 — Exportação Alemanha | Stage | Responsável */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
            <span className="font-mono font-black text-yellow-400">{process.id}</span>
            <span aria-hidden="true">—</span>
            <span className="font-bold text-white">
              Exportação {process.pais || process.paisDestino}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-zinc-300 font-semibold">{stageLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="text-zinc-400">Responsável: {process.responsavel}</span>
          </div>
          <h3 className="text-base font-black text-white">
            Checklist de atividades
          </h3>
        </div>

        {/* Progress Summary */}
        <div className="flex items-center gap-4 shrink-0">
          <div className="text-right">
            <span className="block text-[11px] font-semibold text-zinc-400">
              Conclusão das atividades
            </span>
            <span className="text-xl font-black text-yellow-400 tabular-nums">
              {completedCount}/{totalCount}
            </span>
          </div>
          <div className="w-28 space-y-1">
            <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  pendingCount === 0 && totalCount > 0 ? 'bg-emerald-500' : 'bg-yellow-400'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-[10px] font-bold text-zinc-400 text-right tabular-nums">
              {pendingCount === 0 && totalCount > 0
                ? 'Sem pendências'
                : `${pendingCount} pendência(s)`}
            </p>
          </div>
        </div>
      </div>

      {/* Template Loader & Filter Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-zinc-900/70 p-3.5 rounded-xl border border-zinc-800">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-zinc-400 flex items-center gap-1.5 mr-1">
            <Layers className="w-3.5 h-3.5 text-yellow-400" />
            <span>Aplicar modelo:</span>
          </span>
          <select
            value={selectedTemplateId}
            onChange={(e) => setSelectedTemplateId(e.target.value)}
            className="px-3 py-1.5 bg-zinc-950 border border-zinc-700 rounded-lg text-xs font-semibold text-white focus:ring-2 focus:ring-yellow-400 focus:outline-none"
          >
            {templates.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.isModule ? `[Módulo] ${tpl.name}` : tpl.name} ({tpl.items.length})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onApplyTemplate(process.id, selectedTemplateId, 'merge')}
            className="px-3 py-1.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs cursor-pointer transition-colors whitespace-nowrap"
          >
            + Adicionar ao checklist
          </button>

          <button
            type="button"
            onClick={() => onApplyTemplate(process.id, selectedTemplateId, 'replace')}
            className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold text-xs cursor-pointer transition-colors whitespace-nowrap border border-zinc-700"
          >
            Substituir lista
          </button>

          {onRecalculateDeadlines && (
            <button
              type="button"
              onClick={() => onRecalculateDeadlines(process.id)}
              title="Recalcular prazos das tarefas pendentes com base nos deadlines Draft/Carga e ETD/ETA"
              className="px-2.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-sky-300 hover:text-sky-200 border border-sky-700/60 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <CalendarClock className="w-3.5 h-3.5" />
              <span>Recalcular Prazos</span>
            </button>
          )}

          {onOpenTemplatesModal && (
            <button
              type="button"
              onClick={onOpenTemplatesModal}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-zinc-300 hover:text-yellow-400 border border-zinc-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>Configurar Modelos</span>
            </button>
          )}
        </div>

        {/* Segmented Filter */}
        <div className="flex items-center gap-1 p-1 bg-zinc-950 rounded-lg border border-zinc-800 self-start xl:self-auto">
          {([
            { id: 'ALL', label: `Todas (${totalCount})` },
            { id: 'PENDING', label: `Pendentes (${pendingCount})` },
            { id: 'DONE', label: `Concluídas (${completedCount})` },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id)}
              className={`px-3 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                filterMode === tab.id
                  ? 'bg-yellow-400 text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Add New Task Form */}
      <form
        onSubmit={handleAddSubmit}
        className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end bg-zinc-900/40 p-3.5 rounded-xl border border-zinc-800/80"
      >
        <div className="md:col-span-5">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
            Nova atividade / pendência
          </label>
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Ex: Conferência de DANFE, Certificado de Origem..."
            className="w-full px-3 py-2 bg-zinc-950 border border-zinc-700 rounded-lg text-xs font-semibold text-white placeholder:text-zinc-500 focus:ring-2 focus:ring-yellow-400 focus:outline-none"
          />
        </div>

        <div className="md:col-span-2">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
            Área / Categoria
          </label>
          <select
            value={newCategoria}
            onChange={(e) => setNewCategoria(e.target.value)}
            className="w-full px-2.5 py-2 bg-zinc-950 border border-zinc-700 rounded-lg text-xs font-semibold text-white focus:ring-2 focus:ring-yellow-400 focus:outline-none"
          >
            <option value="Comercial">Comercial</option>
            <option value="Produção">Produção</option>
            <option value="Logística">Logística</option>
            <option value="Fiscal">Fiscal</option>
            <option value="Documentação">Documentação</option>
            <option value="Aduaneiro">Aduaneiro</option>
            <option value="Certificados">Certificados</option>
            <option value="Financeiro">Financeiro</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
            Responsável
          </label>
          <select
            value={newResp}
            onChange={(e) => setNewResp(e.target.value)}
            className="w-full px-2.5 py-2 bg-zinc-950 border border-zinc-700 rounded-lg text-xs font-semibold text-white focus:ring-2 focus:ring-yellow-400 focus:outline-none"
          >
            <option value="">Sem atribuição</option>
            {users.map((u) => (
              <option key={u.id} value={u.name}>
                {u.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
            Prazo
          </label>
          <input
            type="date"
            value={newPrazo}
            onChange={(e) => setNewPrazo(e.target.value)}
            className="w-full px-2.5 py-2 bg-zinc-950 border border-zinc-700 rounded-lg text-xs font-semibold text-white focus:ring-2 focus:ring-yellow-400 focus:outline-none"
          />
        </div>

        <div className="md:col-span-1">
          <button
            type="submit"
            disabled={!newTitle.trim()}
            className="w-full py-2 px-3 rounded-lg bg-yellow-400 hover:bg-yellow-300 disabled:opacity-40 text-black font-black text-xs inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
            title="Adicionar tarefa"
          >
            <Plus className="w-4 h-4" />
            <span className="md:hidden">Adicionar</span>
          </button>
        </div>
      </form>

      {/* Checklist Items List */}
      <div className="divide-y divide-zinc-800/80 border border-zinc-800 rounded-xl overflow-hidden bg-zinc-900/30">
        {visibleItems.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-400 space-y-2">
            <CheckCircle2 className="w-7 h-7 text-emerald-400 mx-auto" />
            <p className="font-bold text-zinc-200">Nenhuma atividade encontrada neste filtro.</p>
            <p className="text-zinc-500">
              Adicione uma atividade acima ou aplique um modelo configurável (Marítimo, Aéreo, Rodoviário).
            </p>
          </div>
        ) : (
          visibleItems.map((item) => {
            const isOverdue = Boolean(!item.completed && item.prazo && item.prazo < todayStr);
            return (
              <div
                key={item.id}
                className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                  item.completed ? 'bg-zinc-950/60 opacity-75' : 'hover:bg-zinc-900/70'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onToggleItem(process.id, item.id)}
                    className="mt-0.5 text-zinc-400 hover:text-yellow-400 cursor-pointer shrink-0 transition-colors"
                    aria-label={item.completed ? `Reabrir ${item.title}` : `Concluir ${item.title}`}
                  >
                    {item.completed ? (
                      <CheckSquare className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Square className="w-4 h-4 text-zinc-400" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        onClick={() => onToggleItem(process.id, item.id)}
                        className={`text-sm font-semibold cursor-pointer ${
                          item.completed ? 'line-through text-zinc-500' : 'text-zinc-100'
                        }`}
                      >
                        {item.title}
                      </span>
                      {item.categoria && (
                        <span className="text-[11px] text-zinc-500">
                          · {item.categoria}
                        </span>
                      )}
                      {isOverdue && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-400">
                          <AlertTriangle className="w-3 h-3" />
                          <span>Atrasada</span>
                        </span>
                      )}
                    </div>
                    {item.completed && item.completedAt && (
                      <p className="text-[11px] text-emerald-500/80 mt-0.5">
                        Concluída por {item.completedBy || 'Sistema'} em{' '}
                        {formatOperationalDateBR(item.completedAt)}
                      </p>
                    )}
                  </div>
                </div>

                {/* Inline Assignee, Deadline & Delete */}
                <div className="flex items-center gap-2 shrink-0 pl-7 sm:pl-0">
                  <div className="inline-flex items-center gap-1 bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1">
                    <UserCheck className="w-3 h-3 text-zinc-500 shrink-0" />
                    <select
                      value={item.responsavel || ''}
                      onChange={(e) =>
                        onUpdateItem(process.id, item.id, { responsavel: e.target.value })
                      }
                      className="bg-transparent text-[11px] font-semibold text-zinc-200 focus:outline-none cursor-pointer max-w-[115px]"
                      title="Atribuir responsável"
                    >
                      <option value="" className="bg-zinc-950 text-zinc-400">
                        Sem resp.
                      </option>
                      {users.map((u) => (
                        <option key={u.id} value={u.name} className="bg-zinc-950 text-white">
                          {u.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div
                    className={`inline-flex items-center gap-1 bg-zinc-950 border rounded-lg px-2 py-1 ${
                      isOverdue ? 'border-rose-700/70 text-rose-300' : 'border-zinc-800 text-zinc-300'
                    }`}
                  >
                    <Calendar className="w-3 h-3 text-zinc-500 shrink-0" />
                    <input
                      type="date"
                      value={item.prazo || ''}
                      onChange={(e) =>
                        onUpdateItem(process.id, item.id, { prazo: e.target.value })
                      }
                      className="bg-transparent text-[11px] font-mono tabular-nums focus:outline-none cursor-pointer"
                      title={item.prazo ? `Prazo: ${formatIsoToBR(item.prazo)}` : 'Definir prazo'}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteItem(process.id, item.id)}
                    title="Remover tarefa"
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

/* ============================================================
   CONFIGURABLE CHECKLIST TEMPLATES MODAL
   ============================================================ */
interface ChecklistTemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ChecklistTemplatesModal: React.FC<ChecklistTemplatesModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [templates, setTemplates] = useState<ChecklistTemplate[]>(() =>
    checklistTemplateRepository.getAll()
  );
  const [selectedId, setSelectedId] = useState<string>(templates[0]?.id || '');
  const [draftName, setDraftName] = useState('');
  const [draftDesc, setDraftDesc] = useState('');
  const [draftModal, setDraftModal] = useState<ChecklistTemplate['modal']>('ALL');
  const [draftIsModule, setDraftIsModule] = useState(false);
  const [draftItemsText, setDraftItemsText] = useState('');
  const [isCreatingNew, setIsCreatingNew] = useState(false);

  useEffect(() => {
    const unsub = checklistTemplateRepository.subscribe(setTemplates);
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const active = templates.find((t) => t.id === selectedId) || templates[0];
    if (active && !isCreatingNew) {
      setSelectedId(active.id);
      setDraftName(active.name);
      setDraftDesc(active.description);
      setDraftModal(active.modal || 'ALL');
      setDraftIsModule(Boolean(active.isModule));
      setDraftItemsText(
        active.items
          .map((i) => (i.categoria ? `${i.title} | ${i.categoria}` : i.title))
          .join('\n')
      );
    }
  }, [isOpen, selectedId, templates, isCreatingNew]);

  const handleStartNew = () => {
    setIsCreatingNew(true);
    setDraftName('Novo Modelo Personalizado');
    setDraftDesc('Checklist configurável para exportações específicas.');
    setDraftModal('ALL');
    setDraftIsModule(false);
    setDraftItemsText('Quotation | Comercial\nProforma | Comercial\nAprovação | Comercial\nCommercial Invoice | Documentação\nPacking List | Documentação');
  };

  const handleSaveTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftName.trim()) return;
    const parsedItems = draftItemsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [title, categoria] = line.split('|').map((s) => s.trim());
        return { title, categoria: categoria || 'Operacional' };
      });

    if (isCreatingNew) {
      const created = checklistTemplateRepository.createTemplate({
        name: draftName.trim(),
        description: draftDesc.trim(),
        modal: draftModal,
        isModule: draftIsModule,
        items: parsedItems,
      });
      setIsCreatingNew(false);
      setSelectedId(created.id);
    } else if (selectedId) {
      checklistTemplateRepository.updateTemplate({
        id: selectedId,
        name: draftName.trim(),
        description: draftDesc.trim(),
        modal: draftModal,
        isModule: draftIsModule,
        items: parsedItems,
        updatedAt: new Date().toISOString(),
      });
    }
  };

  const handleDeleteTemplate = () => {
    if (!selectedId || templates.length <= 1) return;
    checklistTemplateRepository.deleteTemplate(selectedId);
    setIsCreatingNew(false);
    const remaining = checklistTemplateRepository.getAll();
    if (remaining[0]) setSelectedId(remaining[0].id);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Configurar Modelos de Checklist"
      subtitle="Personalize atividades padrão por modal (Marítimo, Aéreo, Rodoviário) e módulos de certificados"
      maxWidth="max-w-4xl"
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
        {/* Left List */}
        <div className="space-y-2 border-r border-slate-200 pr-0 md:pr-4">
          <div className="flex items-center justify-between mb-2">
            <span className="font-bold text-slate-600 uppercase text-[11px]">
              Modelos ({templates.length})
            </span>
            <button
              type="button"
              onClick={handleStartNew}
              className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-bold text-[11px] hover:bg-slate-800 cursor-pointer inline-flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              <span>Novo Modelo</span>
            </button>
          </div>

          <div className="space-y-1.5 max-h-[380px] overflow-y-auto">
            {templates.map((tpl) => {
              const active = !isCreatingNew && tpl.id === selectedId;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setIsCreatingNew(false);
                    setSelectedId(tpl.id);
                  }}
                  className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <p className="font-bold leading-snug">{tpl.name}</p>
                  <p className={`text-[11px] mt-0.5 ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                    {tpl.isModule ? 'Módulo adicional' : `Modal: ${tpl.modal || 'Todos'}`} · {tpl.items.length} itens
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Editor */}
        <form onSubmit={handleSaveTemplate} className="md:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-indigo-600" />
              <span>{isCreatingNew ? 'Criar Novo Modelo' : 'Editar Modelo Selecionado'}</span>
            </h4>
            {!isCreatingNew && templates.length > 1 && (
              <button
                type="button"
                onClick={handleDeleteTemplate}
                className="text-rose-600 hover:text-rose-700 font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Excluir modelo</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Nome do Modelo *</label>
              <input
                type="text"
                required
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Modal Vinculado</label>
              <select
                value={draftModal || 'ALL'}
                onChange={(e) =>
                  setDraftModal(e.target.value as TransportModal | 'ALL')
                }
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900"
              >
                <option value="ALL">Todos os Modais</option>
                <option value="MARITIMO">Marítimo</option>
                <option value="AERO">Aéreo</option>
                <option value="RODOVIARIO">Rodoviário</option>
              </select>
            </div>

            <div className="flex items-center pt-5">
              <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={draftIsModule}
                  onChange={(e) => setDraftIsModule(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Módulo complementar (Certificados / Exigências)</span>
              </label>
            </div>

            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Descrição</label>
              <input
                type="text"
                value={draftDesc}
                onChange={(e) => setDraftDesc(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-700"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">
                Atividades (uma por linha — opcionalmente use &ldquo;Nome | Categoria&rdquo;)
              </label>
              <textarea
                rows={9}
                value={draftItemsText}
                onChange={(e) => setDraftItemsText(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <OutlinedButton type="button" onClick={onClose}>
              Fechar
            </OutlinedButton>
            <PrimaryButton type="submit">
              {isCreatingNew ? 'Criar Modelo' : 'Salvar Alterações'}
            </PrimaryButton>
          </div>
        </form>
      </div>
    </Modal>
  );
};
