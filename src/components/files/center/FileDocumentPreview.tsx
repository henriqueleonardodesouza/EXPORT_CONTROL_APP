import React from 'react';
import { downloadProcessFile } from '../../../data/storage/FileBlobStore';
import { decodeDataUrlAsText } from '../../../utils/exportDossierZip';
import { FlatFileItem } from './fileCenterTypes';
import { Download, File, FileText, Upload } from 'lucide-react';

interface FileDocumentPreviewProps {
  item: FlatFileItem;
  dataUrl: string | null;
  isLoading: boolean;
  heightClass: string;
  canReplaceVersion: boolean;
  onTriggerReplaceVersion: (processId: string, fileId: string) => void;
}

export const FileDocumentPreview: React.FC<FileDocumentPreviewProps> = ({
  item,
  dataUrl,
  isLoading,
  heightClass,
  canReplaceVersion,
  onTriggerReplaceVersion,
}) => {
  if (isLoading) {
    return (
      <div
        className={`${heightClass} flex items-center justify-center bg-zinc-900/50 rounded-xl border border-zinc-800 text-xs text-zinc-400`}
      >
        Carregando pré-visualização...
      </div>
    );
  }

  if (!dataUrl) {
    return (
      <div
        className={`${heightClass} p-6 flex flex-col items-center justify-center text-center bg-zinc-900/40 rounded-xl border border-dashed border-zinc-800 space-y-3`}
      >
        <FileText className="w-10 h-10 text-zinc-600" />
        <div className="space-y-1 max-w-sm">
          <p className="text-sm font-bold text-zinc-200">
            Documento registrado sem arquivo binário anexado
          </p>
          <p className="text-xs text-zinc-400">
            Este item pertence aos metadados iniciais ou foi importado sem PDF/XML. Envie o arquivo real para habilitar a pré-visualização inline e inclusão no Dossiê ZIP.
          </p>
        </div>
        {canReplaceVersion && !item.file.isSuperseded && (
          <button
            type="button"
            onClick={() => onTriggerReplaceVersion(item.process.id, item.file.id)}
            className="px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs inline-flex items-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Anexar Arquivo Real (v{(item.file.versionNumber || 1) + 1})</span>
          </button>
        )}
      </div>
    );
  }

  const lower = item.file.name.toLowerCase();
  const isPdf = item.file.mimeType.includes('pdf') || lower.endsWith('.pdf');
  const isImage =
    item.file.mimeType.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(lower);
  const isTextOrXml =
    /\.(xml|csv|txt|json)$/i.test(lower) ||
    item.file.mimeType.includes('xml') ||
    item.file.mimeType.startsWith('text/');

  if (isPdf) {
    return (
      <iframe
        src={dataUrl}
        title={item.file.name}
        className={`w-full ${heightClass} rounded-xl border border-zinc-800 bg-white`}
      />
    );
  }

  if (isImage) {
    return (
      <div
        className={`${heightClass} bg-zinc-900 rounded-xl border border-zinc-800 p-4 flex items-center justify-center overflow-auto`}
      >
        <img
          src={dataUrl}
          alt={item.file.name}
          className="max-h-full max-w-full object-contain rounded-lg"
        />
      </div>
    );
  }

  if (isTextOrXml) {
    return (
      <pre
        className={`${heightClass} p-4 rounded-xl bg-black border border-zinc-800 text-zinc-200 text-xs font-mono overflow-auto whitespace-pre-wrap`}
      >
        {decodeDataUrlAsText(dataUrl) || 'Conteúdo textual indisponível.'}
      </pre>
    );
  }

  return (
    <div
      className={`${heightClass} p-6 flex flex-col items-center justify-center text-center bg-zinc-900/40 rounded-xl border border-zinc-800 space-y-3`}
    >
      <File className="w-10 h-10 text-yellow-400" />
      <p className="text-xs font-bold text-zinc-200">
        Formato ({item.file.mimeType || 'Arquivo'}) disponível para download direto.
      </p>
      <button
        type="button"
        onClick={() => void downloadProcessFile(item.file, item.process.id)}
        className="px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs inline-flex items-center gap-2 cursor-pointer"
      >
        <Download className="w-4 h-4" />
        <span>Baixar Arquivo</span>
      </button>
    </div>
  );
};
