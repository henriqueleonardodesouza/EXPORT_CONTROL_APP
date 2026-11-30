import React from 'react';
import { FILE_CATEGORIES } from '../../../types/exportProcess';
import { APPROVAL_STATUS_META, formatIsoToBR } from '../../../utils/exportDossierZip';
import { FlatFileItem, getFileIcon } from './fileCenterTypes';
import { FolderOpen } from 'lucide-react';

interface FileVaultListProps {
  filteredItems: FlatFileItem[];
  selectedItem: FlatFileItem | null;
  onSelectFileKey: (key: string) => void;
}

export const FileVaultList: React.FC<FileVaultListProps> = ({
  filteredItems,
  selectedItem,
  onSelectFileKey,
}) => {
  return (
    <div className="xl:col-span-6 bg-zinc-950 rounded-2xl border border-zinc-800 overflow-hidden flex flex-col">
      <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between text-xs">
        <span className="font-black text-white uppercase tracking-wider">
          Documentos ({filteredItems.length})
        </span>
        <span className="text-[11px] text-zinc-400">
          Clique para pré-visualizar ou editar
        </span>
      </div>

      <div className="divide-y divide-zinc-800/80 max-h-[650px] overflow-y-auto flex-1">
        {filteredItems.length === 0 ? (
          <div className="p-10 text-center text-xs text-zinc-400 space-y-2">
            <FolderOpen className="w-8 h-8 text-zinc-600 mx-auto" />
            <p className="font-bold text-zinc-300">
              Nenhum documento encontrado nesta seleção.
            </p>
            <p className="text-zinc-500">
              Ajuste os filtros acima ou clique em &ldquo;Anexar Documento&rdquo;.
            </p>
          </div>
        ) : (
          filteredItems.map((item) => {
            const {
              process: proc,
              file,
              docType,
              approvalStatus,
              uploadedIso,
              refs,
              validity,
            } = item;
            const key = `${proc.id}::${file.id}`;
            const isSelected =
              selectedItem && `${selectedItem.process.id}::${selectedItem.file.id}` === key;
            const Icon = getFileIcon(file.mimeType, file.name);
            const catLabel =
              FILE_CATEGORIES.find((c) => c.id === file.category)?.label || file.category;
            const apprMeta = APPROVAL_STATUS_META[approvalStatus];

            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectFileKey(key)}
                className={`w-full text-left p-3.5 transition-colors cursor-pointer flex items-start gap-3 ${
                  isSelected
                    ? 'bg-zinc-900 ring-1 ring-inset ring-yellow-400/70'
                    : 'hover:bg-zinc-900/50'
                } ${file.isSuperseded ? 'opacity-75' : ''}`}
              >
                <div className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-yellow-400 shrink-0 mt-0.5">
                  <Icon className="w-4 h-4" />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-extrabold truncate ${
                        file.isSuperseded ? 'text-zinc-400 line-through' : 'text-white'
                      }`}
                    >
                      {file.name}
                    </span>
                    <span className="font-mono text-[10px] font-black text-zinc-300 shrink-0 tabular-nums">
                      v{file.versionNumber || 1}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-zinc-400">
                    <span className="font-mono font-bold text-yellow-400">{proc.id}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-zinc-200 font-medium">{docType}</span>
                    <span aria-hidden="true">·</span>
                    <span>{catLabel}</span>
                    {file.isSuperseded && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-rose-300 font-bold">Substituído</span>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-400 tabular-nums">
                    <span
                      className={
                        approvalStatus === 'APROVADO'
                          ? 'text-emerald-300 font-semibold'
                          : approvalStatus === 'REJEITADO'
                          ? 'text-rose-300 font-semibold'
                          : approvalStatus === 'EM_ANALISE'
                          ? 'text-sky-300 font-semibold'
                          : 'text-amber-300 font-semibold'
                      }
                    >
                      {apprMeta.label}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Por {file.uploadedBy || 'Sistema'}</span>
                    {(uploadedIso || file.uploadedAt) && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{uploadedIso ? formatIsoToBR(uploadedIso) : file.uploadedAt}</span>
                      </>
                    )}
                    {file.expiresAt && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            validity.state === 'EXPIRED'
                              ? 'text-rose-400 font-bold'
                              : validity.state === 'EXPIRING_SOON'
                              ? 'text-amber-300 font-bold'
                              : 'text-zinc-300'
                          }
                        >
                          Val.: {formatIsoToBR(file.expiresAt)}
                        </span>
                      </>
                    )}
                  </div>

                  {(refs.nfeNumber || refs.dueNumber || refs.blNumber || refs.bookingNumber) && (
                    <div className="flex flex-wrap items-center gap-x-2.5 text-[10px] text-zinc-400 font-mono tabular-nums">
                      {refs.nfeNumber && <span>NF-e {refs.nfeNumber}</span>}
                      {refs.dueNumber && <span>DU-E {refs.dueNumber}</span>}
                      {refs.blNumber && <span>BL {refs.blNumber}</span>}
                      {refs.bookingNumber && <span>BKG {refs.bookingNumber}</span>}
                    </div>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
