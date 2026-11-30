import React from 'react';
import {
  DOCUMENT_TYPES,
  ExportProcess,
  FILE_CATEGORIES,
  FileApprovalStatus,
  FileCategory,
} from '../../../types/exportProcess';
import { Upload, X } from 'lucide-react';

interface FileUploadPanelProps {
  activeProcess: ExportProcess | null;
  processes: ExportProcess[];
  uploadProcessId: string;
  onUploadProcessIdChange: (val: string) => void;
  uploadCategory: FileCategory;
  onUploadCategoryChange: (val: FileCategory) => void;
  uploadDocType: string;
  onUploadDocTypeChange: (val: string) => void;
  uploadApproval: FileApprovalStatus;
  onUploadApprovalChange: (val: FileApprovalStatus) => void;
  uploadExpiresAt: string;
  onUploadExpiresAtChange: (val: string) => void;
  uploadNfe: string;
  onUploadNfeChange: (val: string) => void;
  uploadDue: string;
  onUploadDueChange: (val: string) => void;
  uploadBl: string;
  onUploadBlChange: (val: string) => void;
  uploadBooking: string;
  onUploadBookingChange: (val: string) => void;
  uploadNotes: string;
  onUploadNotesChange: (val: string) => void;
  onClose: () => void;
  onTriggerFileSelect: () => void;
}

export const FileUploadPanel: React.FC<FileUploadPanelProps> = ({
  activeProcess,
  processes,
  uploadProcessId,
  onUploadProcessIdChange,
  uploadCategory,
  onUploadCategoryChange,
  uploadDocType,
  onUploadDocTypeChange,
  uploadApproval,
  onUploadApprovalChange,
  uploadExpiresAt,
  onUploadExpiresAtChange,
  uploadNfe,
  onUploadNfeChange,
  uploadDue,
  onUploadDueChange,
  uploadBl,
  onUploadBlChange,
  uploadBooking,
  onUploadBookingChange,
  uploadNotes,
  onUploadNotesChange,
  onClose,
  onTriggerFileSelect,
}) => {
  return (
    <div className="bg-zinc-950 p-5 rounded-2xl border border-yellow-400/50 space-y-3 animate-fadeIn">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-black uppercase tracking-wider text-yellow-400">
          Novo Documento para {activeProcess?.id || uploadProcessId}
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="text-zinc-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {!activeProcess && (
          <div>
            <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">
              Processo Destino
            </label>
            <select
              value={uploadProcessId}
              onChange={(e) => onUploadProcessIdChange(e.target.value)}
              className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs font-bold text-white"
            >
              {processes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} — {p.cliente}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">
            Pasta / Categoria
          </label>
          <select
            value={uploadCategory}
            onChange={(e) => onUploadCategoryChange(e.target.value as FileCategory)}
            className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs font-bold text-white"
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
            value={uploadDocType}
            onChange={(e) => onUploadDocTypeChange(e.target.value)}
            className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs font-bold text-white"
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
            Status de Aprovação
          </label>
          <select
            value={uploadApproval}
            onChange={(e) => onUploadApprovalChange(e.target.value as FileApprovalStatus)}
            className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs font-bold text-white"
          >
            <option value="PENDENTE">Pendente</option>
            <option value="EM_ANALISE">Em Análise</option>
            <option value="APROVADO">Aprovado</option>
            <option value="REJEITADO">Rejeitado</option>
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">
            Data de Validade
          </label>
          <input
            type="date"
            value={uploadExpiresAt}
            onChange={(e) => onUploadExpiresAtChange(e.target.value)}
            className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs font-bold text-white"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <input
          type="text"
          value={uploadNfe}
          onChange={(e) => onUploadNfeChange(e.target.value)}
          placeholder="Nº NF-e"
          className="px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-white placeholder:text-zinc-500"
        />
        <input
          type="text"
          value={uploadDue}
          onChange={(e) => onUploadDueChange(e.target.value)}
          placeholder="Nº DU-E"
          className="px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-white placeholder:text-zinc-500"
        />
        <input
          type="text"
          value={uploadBl}
          onChange={(e) => onUploadBlChange(e.target.value)}
          placeholder="Nº BL / AWB"
          className="px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-white placeholder:text-zinc-500"
        />
        <input
          type="text"
          value={uploadBooking}
          onChange={(e) => onUploadBookingChange(e.target.value)}
          placeholder="Nº Booking"
          className="px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-white placeholder:text-zinc-500"
        />
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={uploadNotes}
          onChange={(e) => onUploadNotesChange(e.target.value)}
          placeholder="Observações..."
          className="flex-1 px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-white placeholder:text-zinc-500"
        />
        <button
          type="button"
          onClick={onTriggerFileSelect}
          className="px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <Upload className="w-4 h-4" />
          <span>Selecionar Arquivo(s)</span>
        </button>
      </div>
    </div>
  );
};
