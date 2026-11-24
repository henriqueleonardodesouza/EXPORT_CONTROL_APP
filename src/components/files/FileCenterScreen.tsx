import React, { useState, useMemo } from 'react';
import {
  ExportProcess,
  FILE_CATEGORIES,
  FileCategory,
  ProcessFileRecord,
  STATUS_CONFIGS,
} from '../../types/exportProcess';
import { ProcessFilesPanel } from './ProcessFilesPanel';
import { downloadProcessFile } from '../../data/storage/FileBlobStore';
import {
  Search,
  FolderOpen,
  FileText,
  ArrowUpRight,
  Download,
  FolderSearch,
} from 'lucide-react';

interface FileCenterScreenProps {
  processes: ExportProcess[];
  activeUserName: string;
  onViewProcess: (id: string) => void;
  onAddFile: (processId: string, fileRecord: ProcessFileRecord) => void;
  onUpdateFileCategory: (processId: string, fileId: string, category: FileCategory) => void;
  onDeleteFile: (processId: string, fileId: string) => void;
}

export const FileCenterScreen: React.FC<FileCenterScreenProps> = ({
  processes,
  activeUserName,
  onViewProcess,
  onAddFile,
  onUpdateFileCategory,
  onDeleteFile,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProcessId, setSelectedProcessId] = useState<string>(
    processes[0]?.id || ''
  );
  const [categoryFilter, setCategoryFilter] = useState<FileCategory | 'ALL'>('ALL');

  const totalFiles = useMemo(
    () => processes.reduce((sum, p) => sum + (p.arquivos?.length || 0), 0),
    [processes]
  );

  const matchedProcesses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return processes;
    return processes.filter((p) => {
      const matchProcess =
        p.id.toLowerCase().includes(q) ||
        p.cliente.toLowerCase().includes(q) ||
        (p.pais || p.paisDestino || '').toLowerCase().includes(q);
      const matchFile = (p.arquivos || []).some(
        (f) => f.name.toLowerCase().includes(q) || (f.notes || '').toLowerCase().includes(q)
      );
      return matchProcess || matchFile;
    });
  }, [processes, searchQuery]);

  const activeProcess = useMemo(() => {
    if (matchedProcesses.length === 0) return null;
    const exactOrSelected = matchedProcesses.find((p) => p.id === selectedProcessId);
    return exactOrSelected || matchedProcesses[0];
  }, [matchedProcesses, selectedProcessId]);

  const globalMatchingFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list: { process: ExportProcess; file: ProcessFileRecord }[] = [];
    processes.forEach((p) => {
      (p.arquivos || []).forEach((f) => {
        if (categoryFilter !== 'ALL' && f.category !== categoryFilter) return;
        if (q) {
          const hit =
            p.id.toLowerCase().includes(q) ||
            p.cliente.toLowerCase().includes(q) ||
            f.name.toLowerCase().includes(q) ||
            (f.notes || '').toLowerCase().includes(q);
          if (!hit) return;
        }
        list.push({ process: p, file: f });
      });
    });
    return list;
  }, [processes, searchQuery, categoryFilter]);

  return (
    <div className="space-y-6 animate-fadeIn pb-16">
      {/* Search Hero */}
      <div className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 shadow-md space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-black text-white flex items-center gap-2">
              <FolderSearch className="w-5 h-5 text-yellow-400" />
              <span>Central de Documentos por Processo</span>
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Pesquise pelo número do processo (ex.: EX-2026-001), cliente ou nome do arquivo para localizar toda a documentação organizada em um único lugar.
            </p>
          </div>

          <div className="text-xs text-zinc-400 shrink-0 tabular-nums">
            <span className="font-black text-yellow-400 text-base">{totalFiles}</span> arquivos em{' '}
            <span className="font-bold text-white">{processes.length}</span> processos
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-yellow-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar número do processo (EX-2026-001), cliente, NF-e, DU-E, BL..."
              className="w-full pl-10 pr-4 py-3 bg-zinc-900 border border-zinc-700 rounded-xl text-sm font-bold text-white placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as FileCategory | 'ALL')}
            className="px-3.5 py-3 bg-zinc-900 border border-zinc-700 rounded-xl text-xs font-bold text-white focus:ring-2 focus:ring-yellow-400 focus:outline-none"
          >
            <option value="ALL">Todas as 8 Categorias</option>
            {FILE_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label} ({c.examples})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Two-Column Explorer: Process Dossiers List + Selected Process Files */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Process Dossier Selector */}
        <div className="lg:col-span-4 bg-zinc-950 rounded-2xl border border-zinc-800 overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
            <span className="text-xs font-black text-white uppercase tracking-wider">
              Processos Localizados ({matchedProcesses.length})
            </span>
          </div>

          <div className="divide-y divide-zinc-800/80 max-h-[680px] overflow-y-auto">
            {matchedProcesses.length === 0 ? (
              <div className="p-6 text-center text-xs text-zinc-400">
                Nenhum processo ou documento encontrado para &ldquo;{searchQuery}&rdquo;.
              </div>
            ) : (
              matchedProcesses.map((proc) => {
                const isSelected = activeProcess?.id === proc.id;
                const fileCount = proc.arquivos?.length || 0;
                const stageLabel = STATUS_CONFIGS[proc.status]?.label || proc.status;
                return (
                  <button
                    key={proc.id}
                    type="button"
                    onClick={() => setSelectedProcessId(proc.id)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-zinc-900 border-l-2 border-yellow-400'
                        : 'hover:bg-zinc-900/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-black text-yellow-400">
                        {proc.id}
                      </span>
                      <span className="text-[11px] font-bold text-zinc-300 tabular-nums">
                        {fileCount} arquivo(s)
                      </span>
                    </div>
                    <p className="text-sm font-bold text-white mt-1 truncate">{proc.cliente}</p>
                    <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
                      {proc.pais || proc.paisDestino} · {stageLabel}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Active Process Files Area */}
        <div className="lg:col-span-8 space-y-5">
          {activeProcess ? (
            <>
              <div className="bg-zinc-950 px-5 py-3.5 rounded-2xl border border-zinc-800 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-zinc-300">
                  <span className="font-mono font-black text-yellow-400 mr-2">
                    {activeProcess.id}
                  </span>
                  <strong className="text-white">{activeProcess.cliente}</strong>
                  <span className="mx-2 text-zinc-600">·</span>
                  <span>{activeProcess.pais || activeProcess.paisDestino}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onViewProcess(activeProcess.id)}
                  className="text-xs font-black text-yellow-400 hover:text-yellow-300 inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Abrir Processo Completo</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <ProcessFilesPanel
                process={activeProcess}
                activeUserName={activeUserName}
                onAddFile={onAddFile}
                onUpdateFileCategory={onUpdateFileCategory}
                onDeleteFile={onDeleteFile}
              />
            </>
          ) : (
            <div className="bg-zinc-950 p-10 rounded-2xl border border-zinc-800 text-center text-xs text-zinc-400">
              <FolderOpen className="w-8 h-8 text-zinc-600 mx-auto mb-2" />
              Selecione ou pesquise um processo para gerenciar seus arquivos.
            </div>
          )}

          {/* Cross-Process Matching Table when filtering by category or text */}
          {(searchQuery.trim() || categoryFilter !== 'ALL') && globalMatchingFiles.length > 0 && (
            <div className="bg-zinc-950 p-5 rounded-2xl border border-zinc-800 space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-zinc-300">
                Resultados em todos os processos ({globalMatchingFiles.length})
              </h4>
              <div className="divide-y divide-zinc-800 border border-zinc-800 rounded-xl overflow-hidden">
                {globalMatchingFiles.slice(0, 20).map(({ process, file }) => {
                  const catLabel =
                    FILE_CATEGORIES.find((c) => c.id === file.category)?.label || file.category;
                  return (
                    <div
                      key={`${process.id}-${file.id}`}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-zinc-900/60"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <FileText className="w-4 h-4 text-yellow-400 shrink-0" />
                        <div className="min-w-0">
                          <p className="font-bold text-white truncate">{file.name}</p>
                          <p className="text-[11px] text-zinc-400 truncate">
                            <span className="font-mono text-yellow-400">{process.id}</span> ·{' '}
                            {process.cliente} · {catLabel}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setSelectedProcessId(process.id)}
                          className="text-[11px] font-bold text-zinc-300 hover:text-yellow-400 cursor-pointer"
                        >
                          Ver pasta
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadProcessFile(file)}
                          className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-emerald-400 cursor-pointer"
                          title="Baixar arquivo"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
