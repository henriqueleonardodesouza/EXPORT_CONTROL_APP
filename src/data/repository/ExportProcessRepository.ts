import {
  ChecklistItem,
  ExportProcess,
  FileCategory,
  ProcessFileRecord,
  ProcessStatus,
  STATUS_CONFIGS,
} from '../../types/exportProcess';
import { INITIAL_EXPORT_PROCESSES } from '../initialData';
import {
  checklistTemplateRepository,
  getDefaultChecklistForProcess,
  getDefaultFilesForProcess,
} from './ChecklistTemplateRepository';
import { deleteFileBlob } from '../storage/FileBlobStore';

const STORAGE_KEY = 'EXPORT_FLOW_PROCESSES_V2';

type Listener = (processes: ExportProcess[]) => void;

function normalizeProcess(p: ExportProcess): ExportProcess {
  const checklist =
    Array.isArray(p.checklist) && p.checklist.length > 0
      ? p.checklist
      : getDefaultChecklistForProcess(p);

  const arquivos = Array.isArray(p.arquivos)
    ? p.arquivos
    : getDefaultFilesForProcess(p);

  return {
    ...p,
    checklist,
    arquivos,
  };
}

class ExportProcessRepository {
  private listeners: Listener[] = [];
  private cache: ExportProcess[] | null = null;

  constructor() {
    this.init();
  }

  private init(): void {
    if (typeof window === 'undefined') return;
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      const normalized = INITIAL_EXPORT_PROCESSES.map(normalizeProcess);
      this.saveToStorage(normalized);
      this.cache = normalized;
    } else {
      try {
        const parsed: ExportProcess[] = JSON.parse(stored);
        this.cache = Array.isArray(parsed)
          ? parsed.map(normalizeProcess)
          : INITIAL_EXPORT_PROCESSES.map(normalizeProcess);
      } catch (e) {
        console.error('Failed to parse stored export processes:', e);
        const normalized = INITIAL_EXPORT_PROCESSES.map(normalizeProcess);
        this.saveToStorage(normalized);
        this.cache = normalized;
      }
    }
  }

  private saveToStorage(processes: ExportProcess[]): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(processes));
  }

  private notify(): void {
    const data = this.getAll();
    this.listeners.forEach((listener) => listener(data));
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.push(listener);
    listener(this.getAll());
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  public getAll(): ExportProcess[] {
    if (!this.cache) {
      this.init();
    }
    return this.cache ? [...this.cache] : INITIAL_EXPORT_PROCESSES.map(normalizeProcess);
  }

  public getById(id: string): ExportProcess | undefined {
    return this.getAll().find((p) => p.id === id || p.uuid === id);
  }

  public insert(process: Omit<ExportProcess, 'createdAt' | 'updatedAt'>): ExportProcess {
    const processes = this.getAll();
    const now = new Date().toISOString();

    let newId = process.id;
    if (!newId || newId === 'AUTO') {
      const year = new Date().getFullYear();
      const count = processes.length + 1;
      newId = `EX-${year}-${String(count).padStart(3, '0')}`;
    }

    const initialChecklist =
      Array.isArray(process.checklist) && process.checklist.length > 0
        ? process.checklist
        : process.checklistTemplateId
        ? checklistTemplateRepository.instantiateChecklist(
            process.checklistTemplateId,
            process.responsavel,
            process.embarque || process.previsao
          )
        : getDefaultChecklistForProcess({ ...process, id: newId });

    const initialFiles =
      Array.isArray(process.arquivos) && process.arquivos.length > 0
        ? process.arquivos
        : getDefaultFilesForProcess({ ...process, id: newId });

    const newProcess: ExportProcess = {
      ...process,
      id: newId,
      uuid: process.uuid || crypto.randomUUID(),
      checklist: initialChecklist,
      arquivos: initialFiles,
      createdAt: now,
      updatedAt: now,
    };

    const updated = [newProcess, ...processes];
    this.cache = updated;
    this.saveToStorage(updated);
    this.notify();
    return newProcess;
  }

  public update(process: ExportProcess): ExportProcess {
    const processes = this.getAll();
    const now = new Date().toISOString();
    const index = processes.findIndex((p) => p.id === process.id || p.uuid === process.uuid);

    if (index === -1) {
      throw new Error(`Processo com ID ${process.id} não encontrado.`);
    }

    const existing = processes[index];
    const updatedProcess: ExportProcess = {
      ...process,
      checklist: process.checklist ?? existing.checklist ?? getDefaultChecklistForProcess(process),
      arquivos: process.arquivos ?? existing.arquivos ?? [],
      updatedAt: now,
    };

    const updated = [...processes];
    updated[index] = updatedProcess;
    this.cache = updated;
    this.saveToStorage(updated);
    this.notify();
    return updatedProcess;
  }

  public updateStatus(id: string, newStatus: ProcessStatus, author: string, note?: string): ExportProcess {
    const process = this.getById(id);
    if (!process) {
      throw new Error(`Processo ${id} não encontrado.`);
    }

    const oldLabel = STATUS_CONFIGS[process.status]?.label || process.status;
    const newLabel = STATUS_CONFIGS[newStatus]?.label || newStatus;

    const now = new Date();
    const formattedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const newTimelineEvent = {
      id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      timestamp: formattedDate,
      title: `Etapa alterada: ${oldLabel} → ${newLabel}`,
      description: note || `Processo movido de "${oldLabel}" para "${newLabel}".`,
      author: author || 'Sistema',
      status: newStatus,
      type: 'STATUS_CHANGE' as const,
    };

    const isConclusion = newStatus === ProcessStatus.FINALIZADO;

    const updated: ExportProcess = {
      ...process,
      status: newStatus,
      atualizadoPor: author || process.atualizadoPor,
      conclusao: isConclusion ? formattedDate.split(' ')[0] : process.conclusao,
      timeline: [newTimelineEvent, ...(process.timeline || [])],
      updatedAt: now.toISOString(),
    };

    return this.update(updated);
  }

  public toggleChecklistItem(processId: string, itemId: string, userName: string): ExportProcess {
    const process = this.getById(processId);
    if (!process) throw new Error(`Processo ${processId} não encontrado.`);

    const now = new Date().toISOString();
    const checklist = (process.checklist || []).map((item) => {
      if (item.id !== itemId) return item;
      const nextCompleted = !item.completed;
      return {
        ...item,
        completed: nextCompleted,
        completedAt: nextCompleted ? now : undefined,
        completedBy: nextCompleted ? userName : undefined,
      };
    });

    return this.update({
      ...process,
      checklist,
      atualizadoPor: userName,
    });
  }

  public addChecklistItem(
    processId: string,
    newItem: { title: string; responsavel?: string; prazo?: string; categoria?: string },
    userName: string
  ): ExportProcess {
    const process = this.getById(processId);
    if (!process) throw new Error(`Processo ${processId} não encontrado.`);

    const cleanTitle = newItem.title.trim();
    if (!cleanTitle) return process;

    const item: ChecklistItem = {
      id: `chk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle,
      completed: false,
      responsavel: newItem.responsavel || process.responsavel,
      prazo: newItem.prazo || '',
      categoria: newItem.categoria || 'Operacional',
    };

    return this.update({
      ...process,
      checklist: [...(process.checklist || []), item],
      atualizadoPor: userName,
    });
  }

  public updateChecklistItem(
    processId: string,
    itemId: string,
    patch: Partial<ChecklistItem>,
    userName: string
  ): ExportProcess {
    const process = this.getById(processId);
    if (!process) throw new Error(`Processo ${processId} não encontrado.`);

    const checklist = (process.checklist || []).map((item) =>
      item.id === itemId ? { ...item, ...patch } : item
    );

    return this.update({
      ...process,
      checklist,
      atualizadoPor: userName,
    });
  }

  public deleteChecklistItem(processId: string, itemId: string, userName: string): ExportProcess {
    const process = this.getById(processId);
    if (!process) throw new Error(`Processo ${processId} não encontrado.`);

    const checklist = (process.checklist || []).filter((item) => item.id !== itemId);

    return this.update({
      ...process,
      checklist,
      atualizadoPor: userName,
    });
  }

  public applyChecklistTemplate(
    processId: string,
    templateId: string,
    mode: 'replace' | 'merge',
    userName: string
  ): ExportProcess {
    const process = this.getById(processId);
    if (!process) throw new Error(`Processo ${processId} não encontrado.`);

    const templateItems = checklistTemplateRepository.instantiateChecklist(
      templateId,
      process.responsavel,
      process.embarque || process.previsao
    );

    let nextChecklist: ChecklistItem[];
    if (mode === 'replace') {
      nextChecklist = templateItems;
    } else {
      const existing = process.checklist || [];
      const existingTitles = new Set(existing.map((i) => i.title.trim().toLowerCase()));
      const additions = templateItems.filter(
        (i) => !existingTitles.has(i.title.trim().toLowerCase())
      );
      nextChecklist = [...existing, ...additions];
    }

    return this.update({
      ...process,
      checklist: nextChecklist,
      checklistTemplateId: templateId,
      atualizadoPor: userName,
    });
  }

  public addProcessFile(
    processId: string,
    fileRecord: ProcessFileRecord,
    author: string
  ): ExportProcess {
    const process = this.getById(processId);
    if (!process) throw new Error(`Processo ${processId} não encontrado.`);

    const now = new Date();
    const formattedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const timelineEvent = {
      id: `t-file-${Date.now()}`,
      timestamp: formattedDate,
      title: `Arquivo anexado (${fileRecord.category})`,
      description: `Documento "${fileRecord.name}" (${fileRecord.sizeLabel}) anexado à pasta ${fileRecord.category}.`,
      author: author || 'Sistema',
      status: process.status,
      type: 'DOCUMENT_UPLOAD' as const,
    };

    return this.update({
      ...process,
      arquivos: [fileRecord, ...(process.arquivos || [])],
      timeline: [timelineEvent, ...(process.timeline || [])],
      atualizadoPor: author,
    });
  }

  public updateProcessFileCategory(
    processId: string,
    fileId: string,
    category: FileCategory,
    author: string
  ): ExportProcess {
    const process = this.getById(processId);
    if (!process) throw new Error(`Processo ${processId} não encontrado.`);

    const arquivos = (process.arquivos || []).map((f) =>
      f.id === fileId ? { ...f, category } : f
    );

    return this.update({
      ...process,
      arquivos,
      atualizadoPor: author,
    });
  }

  public deleteProcessFile(processId: string, fileId: string, author: string): ExportProcess {
    const process = this.getById(processId);
    if (!process) throw new Error(`Processo ${processId} não encontrado.`);

    const target = (process.arquivos || []).find((f) => f.id === fileId);
    if (target?.blobId) {
      deleteFileBlob(target.blobId);
    }

    const arquivos = (process.arquivos || []).filter((f) => f.id !== fileId);
    return this.update({
      ...process,
      arquivos,
      atualizadoPor: author,
    });
  }

  public delete(id: string): boolean {
    const processes = this.getAll();
    const filtered = processes.filter((p) => p.id !== id && p.uuid !== id);
    if (filtered.length === processes.length) {
      return false;
    }
    this.cache = filtered;
    this.saveToStorage(filtered);
    this.notify();
    return true;
  }

  public duplicate(id: string, author: string): ExportProcess {
    const original = this.getById(id);
    if (!original) {
      throw new Error(`Processo ${id} não encontrado.`);
    }

    const count = this.getAll().length + 1;
    const year = new Date().getFullYear();
    const newId = `EX-${year}-${String(count).padStart(3, '0')}`;
    const now = new Date().toISOString();

    const duplicated: ExportProcess = {
      ...original,
      id: newId,
      uuid: crypto.randomUUID(),
      status: ProcessStatus.ABERTO,
      abertura: now.split('T')[0],
      conclusao: undefined,
      checklist: (original.checklist || []).map((item, idx) => ({
        ...item,
        id: `chk-${newId}-${idx}-${Date.now()}`,
        completed: false,
        completedAt: undefined,
        completedBy: undefined,
      })),
      arquivos: [],
      timeline: [
        {
          id: `t-${Date.now()}`,
          timestamp: new Date().toLocaleString('pt-BR'),
          title: 'Processo Duplicado',
          description: `Duplicado a partir do processo de origem ${original.id}.`,
          author: author || 'Sistema',
          status: ProcessStatus.ABERTO,
          type: 'NOTE',
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    return this.insert(duplicated);
  }

  public resetToSeedData(): ExportProcess[] {
    const normalized = INITIAL_EXPORT_PROCESSES.map(normalizeProcess);
    this.cache = normalized;
    this.saveToStorage(normalized);
    this.notify();
    return [...normalized];
  }

  public exportJSON(): string {
    return JSON.stringify(this.getAll(), null, 2);
  }

  public importJSON(jsonString: string): ExportProcess[] {
    try {
      const parsed = JSON.parse(jsonString);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const normalized = parsed.map(normalizeProcess);
        this.cache = normalized;
        this.saveToStorage(normalized);
        this.notify();
        return normalized;
      } else {
        throw new Error('O JSON importado não contém uma lista válida de processos.');
      }
    } catch (e: any) {
      throw new Error(`Falha ao importar JSON: ${e.message}`);
    }
  }
}

export const exportProcessRepository = new ExportProcessRepository();
