import React from 'react';
import {
  DOCUMENT_TYPES,
  FILE_CATEGORIES,
  FileApprovalStatus,
  FileCategory,
  ProcessFileRecord,
} from '../../../types/exportProcess';
import { downloadProcessFile } from '../../../data/storage/FileBlobStore';
import {
  APPROVAL_STATUS_META,
  formatIsoToBR,
} from '../../../utils/exportDossierZip';
import { FlatFileItem } from './fileCenterTypes';
import { Calendar, Download, User as UserIcon } from 'lucide-react';

interface FileMetadataInspectorProps {
  selectedItem: FlatFileItem;
  selectedVersionHistory: ProcessFileRecord[];
  editNfe: string;
  onEditNfeChange: (val: string) => void;
  editDue: string;
  onEditDueChange: (val: string) => void;
  editBl: string;
  onEditBlChange: (val: string) => void;
  editBooking: string;
  onEditBookingChange: (val: string) => void;
  editNotes: string;
  onEditNotesChange: (val: string) => void;
  onUpdateFileCategory: (processId: string, fileId: string, category: FileCategory) => void;
  onUpdateFile?: (processId: string, fileId: string, patch: Partial<ProcessFileRecord>) => void;
  onSaveMetadata: () => void;
  onSelectFileKey: (key: string) => void;
}

export const FileMetadataInspector: React.FC<FileMetadataInspectorProps> = ({
  selectedItem,
  selectedVersionHistory,
  editNfe,
  onEditNfeChange,
  editDue,
  onEditDueChange,
  editBl,
  onEditBlChange,
  editBooking,
  onEditBookingChange,
  editNotes,
  onEditNotesChange,
  onUpdateFileCategory,
  onUpdateFile,
  onSaveMetadata,
  onSelectFileKey,
}) => {
  return (
    <div className="space-y-4 text-xs">
      {selectedItem.file.isSuperseded && (
        <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-rose-200 font-semibold">
          Documento marcado como <strong>Substituído</strong>
          {selectedItem.file.replacedBy ? ` por ${selectedItem.file.replacedBy}` : ''}
          {selectedItem.file.replacedAt ? ` em ${selectedItem.file.replacedAt}` : ''}.
        </div>
      )}

      {/* Approval Workflow */}
      <div className="space-y-1.5">
        <label className="block text-[10px] font-black uppercase tracking-wider text-zinc-400">
          Status de Aprovação
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {(['PENDENTE', 'EM_ANALISE', 'APROVADO', 'REJEITADO'] as FileApprovalStatus[]).map(
            (st) => {
              const active = selectedItem.approvalStatus === st;
              const meta = APPROVAL_STATUS_META[st];
              return (
                <button
                  key={st}
                  type="button"
                  disabled={!onUpdateFile}
                  onClick={() =>
                    onUpdateFile?.(selectedItem.process.id, selectedItem.file.id, {
                      approvalStatus: st,
                    })
                  }
                  className={`px-2.5 py-2 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? `${meta.badgeDark} ring-1 ring-white/30`
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {meta.label}
                </button>
              );
            }
          )}
        </div>
        {selectedItem.file.approvedBy && (
          <p className="text-[11px] text-zinc-400">
            Última decisão por <strong className="text-zinc-200">{selectedItem.file.approvedBy}</strong>
            {selectedItem.file.approvedAt ? ` em ${formatIsoToBR(selectedItem.file.approvedAt)}` : ''}
          </p>
        )}
      </div>

      {/* Uploader & Dates */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-zinc-900/70 border border-zinc-800">
        <div>
          <span className="text-[10px] font-bold uppercase text-zinc-500 flex items-center gap-1">
            <UserIcon className="w-3 h-3" />
            <span>Anexado por</span>
          </span>
          <p className="font-bold text-white mt-0.5">
            {selectedItem.file.uploadedBy || 'Sistema'}
          </p>
        </div>
        <div>
          <span className="text-[10px] font-bold uppercase text-zinc-500 flex items-center gap-1">
            <Calendar className="w-3 h-3" />
            <span>Data de inclusão</span>
          </span>
          <p className="font-bold text-white mt-0.5 tabular-nums">
            {selectedItem.file.uploadedAt || formatIsoToBR(selectedItem.uploadedIso)}
          </p>
        </div>
      </div>

      {/* Category, Doc Type & Validity Date */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">
            Categoria
          </label>
          <select
            value={selectedItem.file.category}
            onChange={(e) =>
              onUpdateFileCategory(
                selectedItem.process.id,
                selectedItem.file.id,
                e.target.value as FileCategory
              )
            }
            className="w-full px-2.5 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-bold text-white"
          >
            {FILE_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">
            Tipo de Documento
          </label>
          <select
            value={selectedItem.docType}
            onChange={(e) =>
              onUpdateFile?.(selectedItem.process.id, selectedItem.file.id, {
                docType: e.target.value,
              })
            }
            className="w-full px-2.5 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-bold text-white"
          >
            {DOCUMENT_TYPES.map((dt) => (
              <option key={dt} value={dt}>
                {dt}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">
            Data de Validade
          </label>
          <input
            type="date"
            value={selectedItem.file.expiresAt || ''}
            onChange={(e) =>
              onUpdateFile?.(selectedItem.process.id, selectedItem.file.id, {
                expiresAt: e.target.value || undefined,
              })
            }
            className="w-full px-2.5 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-bold text-white"
          />
        </div>
      </div>

      {selectedItem.file.expiresAt && (
        <div
          className={`text-[11px] font-bold ${
            selectedItem.validity.state === 'EXPIRED'
              ? 'text-rose-400'
              : selectedItem.validity.state === 'EXPIRING_SOON'
              ? 'text-amber-300'
              : 'text-emerald-300'
          }`}
        >
          Status de validade: {selectedItem.validity.label}
        </div>
      )}

      {/* Reference Numbers + Notes */}
      <div className="space-y-2.5 p-3 rounded-xl bg-zinc-900/50 border border-zinc-800">
        <span className="block text-[10px] font-black uppercase tracking-wider text-zinc-400">
          Referências Aduaneiras &amp; Logísticas
        </span>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[10px] text-zinc-400 mb-0.5">Nº NF-e</label>
            <input
              type="text"
              value={editNfe}
              onChange={(e) => onEditNfeChange(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-[10px] text-zinc-400 mb-0.5">Nº DU-E</label>
            <input
              type="text"
              value={editDue}
              onChange={(e) => onEditDueChange(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-[10px] text-zinc-400 mb-0.5">Nº BL / AWB</label>
            <input
              type="text"
              value={editBl}
              onChange={(e) => onEditBlChange(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-[10px] text-zinc-400 mb-0.5">Nº Booking</label>
            <input
              type="text"
              value={editBooking}
              onChange={(e) => onEditBookingChange(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-[10px] text-zinc-400 mb-0.5">Observações</label>
          <input
            type="text"
            value={editNotes}
            onChange={(e) => onEditNotesChange(e.target.value)}
            className="w-full px-2.5 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-white"
          />
        </div>

        <button
          type="button"
          onClick={onSaveMetadata}
          className="px-3.5 py-1.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs cursor-pointer"
        >
          Salvar Metadados
        </button>
      </div>

      {/* Version History */}
      <div className="space-y-2 pt-2 border-t border-zinc-800">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
            Histórico de Versões ({selectedVersionHistory.length})
          </span>
        </div>
        <div className="space-y-1.5">
          {selectedVersionHistory.map((ver) => (
            <div
              key={ver.id}
              onClick={() => onSelectFileKey(`${selectedItem.process.id}::${ver.id}`)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectFileKey(`${selectedItem.process.id}::${ver.id}`);
                }
              }}
              className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                ver.id === selectedItem.file.id
                  ? 'bg-zinc-900 border-yellow-400/50'
                  : 'bg-zinc-900/40 border-zinc-800 hover:border-zinc-700'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-black text-yellow-400">
                    v{ver.versionNumber || 1}
                  </span>
                  <span className="font-bold text-white truncate">{ver.name}</span>
                  <span
                    className={`text-[10px] font-bold ${
                      ver.isSuperseded ? 'text-rose-300' : 'text-emerald-300'
                    }`}
                  >
                    {ver.isSuperseded ? 'Substituído' : 'Vigente'}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Anexado por {ver.uploadedBy || 'Sistema'} · {ver.uploadedAt}
                  {ver.isSuperseded && ver.replacedAt
                    ? ` · Substituído em ${ver.replacedAt}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void downloadProcessFile(ver, selectedItem.process.id);
                }}
                className="p-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-emerald-400 hover:border-zinc-700 cursor-pointer shrink-0"
                title="Baixar esta versão"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
