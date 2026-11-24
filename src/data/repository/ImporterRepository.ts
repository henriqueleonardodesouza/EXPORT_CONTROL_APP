import { INITIAL_EXPORT_PROCESSES } from '../initialData';
import { ExportProcess } from '../../types/exportProcess';

export interface ImporterRecord {
  id: string;
  cliente: string;
  pais: string;
  nomeContato: string;
  numeroContato: string;
  emailContato: string;
  updatedAt: string;
}

const IMPORTERS_STORAGE_KEY = 'EXPORT_FLOW_IMPORTERS_V1';
const PROCESSES_STORAGE_KEY = 'EXPORT_FLOW_PROCESSES_V2';

type ImporterListener = (importers: ImporterRecord[]) => void;

class ImporterRepository {
  private listeners: ImporterListener[] = [];
  private cache: ImporterRecord[] | null = null;

  constructor() {
    this.init();
  }

  private buildInitialFromProcesses(): ImporterRecord[] {
    let sourceProcesses: Partial<ExportProcess>[] = INITIAL_EXPORT_PROCESSES;

    if (typeof window !== 'undefined') {
      const storedProcesses = localStorage.getItem(PROCESSES_STORAGE_KEY);
      if (storedProcesses) {
        try {
          const parsed = JSON.parse(storedProcesses);
          if (Array.isArray(parsed) && parsed.length > 0) {
            sourceProcesses = parsed;
          }
        } catch {
          // Fallback to INITIAL_EXPORT_PROCESSES
        }
      }
    }

    const map = new Map<string, ImporterRecord>();
    sourceProcesses.forEach((p, idx) => {
      const cliente = (p.cliente || '').trim();
      if (!cliente) return;
      const key = cliente.toLowerCase();
      const existing = map.get(key);
      const pais = (p.pais || p.paisDestino || '').trim();
      const nomeContato = (p.nomeContato || '').trim();
      const numeroContato = (p.numeroContato || '').trim();
      const emailContato = (p.emailContato || '').trim();

      if (!existing) {
        map.set(key, {
          id: `imp-seed-${idx}-${Date.now()}`,
          cliente,
          pais,
          nomeContato,
          numeroContato,
          emailContato,
          updatedAt: p.updatedAt || new Date().toISOString(),
        });
      } else {
        map.set(key, {
          ...existing,
          pais: pais || existing.pais,
          nomeContato: nomeContato || existing.nomeContato,
          numeroContato: numeroContato || existing.numeroContato,
          emailContato: emailContato || existing.emailContato,
        });
      }
    });

    return Array.from(map.values()).sort((a, b) => a.cliente.localeCompare(b.cliente));
  }

  private init(): void {
    if (typeof window === 'undefined') return;
    const stored = localStorage.getItem(IMPORTERS_STORAGE_KEY);
    if (!stored) {
      const seeded = this.buildInitialFromProcesses();
      this.cache = seeded;
      this.saveToStorage(seeded);
    } else {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          this.cache = parsed.sort((a: ImporterRecord, b: ImporterRecord) =>
            a.cliente.localeCompare(b.cliente)
          );
        } else {
          const seeded = this.buildInitialFromProcesses();
          this.cache = seeded;
          this.saveToStorage(seeded);
        }
      } catch {
        const seeded = this.buildInitialFromProcesses();
        this.cache = seeded;
        this.saveToStorage(seeded);
      }
    }
  }

  private saveToStorage(importers: ImporterRecord[]): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(IMPORTERS_STORAGE_KEY, JSON.stringify(importers));
  }

  private notify(): void {
    const data = this.getAll();
    this.listeners.forEach((listener) => listener(data));
  }

  public subscribe(listener: ImporterListener): () => void {
    this.listeners.push(listener);
    listener(this.getAll());
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  public getAll(): ImporterRecord[] {
    if (!this.cache) this.init();
    return this.cache ? [...this.cache] : [];
  }

  public upsertFromProcess(data: {
    cliente?: string;
    pais?: string;
    paisDestino?: string;
    nomeContato?: string;
    numeroContato?: string;
    emailContato?: string;
  }): ImporterRecord | null {
    const cliente = (data.cliente || '').trim();
    if (!cliente) return null;

    const current = this.getAll();
    const key = cliente.toLowerCase();
    const index = current.findIndex((item) => item.cliente.trim().toLowerCase() === key);

    const pais = (data.pais || data.paisDestino || '').trim();
    const nomeContato = (data.nomeContato || '').trim();
    const numeroContato = (data.numeroContato || '').trim();
    const emailContato = (data.emailContato || '').trim();
    const now = new Date().toISOString();

    let savedRecord: ImporterRecord;

    if (index >= 0) {
      const existing = current[index];
      savedRecord = {
        ...existing,
        cliente,
        pais: pais || existing.pais,
        nomeContato: nomeContato || existing.nomeContato,
        numeroContato: numeroContato || existing.numeroContato,
        emailContato: emailContato || existing.emailContato,
        updatedAt: now,
      };
      current[index] = savedRecord;
    } else {
      savedRecord = {
        id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        cliente,
        pais,
        nomeContato,
        numeroContato,
        emailContato,
        updatedAt: now,
      };
      current.push(savedRecord);
    }

    const sorted = current.sort((a, b) => a.cliente.localeCompare(b.cliente));
    this.cache = sorted;
    this.saveToStorage(sorted);
    this.notify();
    return savedRecord;
  }

  public delete(id: string): void {
    const filtered = this.getAll().filter((item) => item.id !== id);
    this.cache = filtered;
    this.saveToStorage(filtered);
    this.notify();
  }

  public replaceAll(records: ImporterRecord[]): void {
    if (!Array.isArray(records)) return;
    const sorted = [...records].sort((a, b) => a.cliente.localeCompare(b.cliente));
    this.cache = sorted;
    this.saveToStorage(sorted);
    this.notify();
  }
}

export const importerRepository = new ImporterRepository();
