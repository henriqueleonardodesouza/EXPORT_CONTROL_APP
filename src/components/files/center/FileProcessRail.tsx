import React from 'react';
import { ExportProcess, STATUS_CONFIGS } from '../../../types/exportProcess';
import { FolderArchive, Layers } from 'lucide-react';

interface FileProcessRailProps {
  matchedProcesses: ExportProcess[];
  selectedProcessId: string;
  activeProcess: ExportProcess | null;
  totalActiveCount: number;
  isZippingProcessId: string | null;
  onSelectAllProcesses: () => void;
  onSelectProcess: (proc: ExportProcess) => void;
  onDownloadDossier: (proc: ExportProcess) => void;
}

export const FileProcessRail: React.FC<FileProcessRailProps> = ({
  matchedProcesses,
  selectedProcessId,
  activeProcess,
  totalActiveCount,
  isZippingProcessId,
  onSelectAllProcesses,
  onSelectProcess,
  onDownloadDossier,
}) => {
  return (
    <div className="lg:col-span-3 bg-zinc-950 rounded-2xl border border-zinc-800 overflow-hidden">
      <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
        <span className="text-xs font-black text-white uppercase tracking-wider">
          Processos ({matchedProcesses.length})
        </span>
      </div>

      <div className="divide-y divide-zinc-800/80 max-h-[760px] overflow-y-auto">
        <button
          type="button"
          onClick={onSelectAllProcesses}
          className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
            selectedProcessId === 'ALL'
              ? 'bg-zinc-900 text-yellow-400'
              : 'hover:bg-zinc-900/50 text-zinc-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-black flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              <span>Todos os Processos</span>
            </span>
            <span className="text-[11px] font-mono font-bold tabular-nums">
              {totalActiveCount}
            </span>
          </div>
          <p className="text-[11px] text-zinc-400 mt-0.5">
            Visão global de todo o acervo
          </p>
        </button>

        {matchedProcesses.map((proc) => {
          const isSelected = activeProcess?.id === proc.id && selectedProcessId !== 'ALL';
          const activeDocsCount = (proc.arquivos || []).filter((f) => !f.isSuperseded).length;
          const stageLabel = STATUS_CONFIGS[proc.status]?.label || proc.status;
          const isZippingThis = isZippingProcessId === proc.id;

          return (
            <div
              key={proc.id}
              className={`transition-colors ${
                isSelected ? 'bg-zinc-900' : 'hover:bg-zinc-900/50'
              }`}
            >
              <div className="p-3.5 flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectProcess(proc)}
                  className="text-left flex-1 min-w-0 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-xs font-black ${
                        isSelected ? 'text-yellow-400' : 'text-zinc-200'
                      }`}
                    >
                      {proc.id}
                    </span>
                    <span className="text-[11px] font-bold text-zinc-400 tabular-nums">
                      {activeDocsCount} doc(s)
                    </span>
                  </div>
                  <p className="text-xs font-bold text-white mt-1 truncate">
                    {proc.cliente}
                  </p>
                  <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
                    {proc.pais || proc.paisDestino} · {stageLabel}
                  </p>
                </button>

                <button
                  type="button"
                  disabled={isZippingThis}
                  onClick={() => onDownloadDossier(proc)}
                  title={`Baixar Dossiê da Exportação (ZIP) de ${proc.id}`}
                  className="p-2 rounded-lg bg-zinc-900 hover:bg-yellow-400 hover:text-black border border-zinc-800 text-zinc-300 transition-colors cursor-pointer shrink-0"
                >
                  <FolderArchive className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
