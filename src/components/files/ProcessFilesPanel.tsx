import React, { useState, useRef } from 'react';
import {
  ExportProcess,
  FILE_CATEGORIES,
  FileCategory,
  ProcessFileRecord,
} from '../../types/exportProcess';
import {
  downloadProcessFile,
  formatBytesLabel,
  readFileAsDataUrl,
  resolveFileDataUrl,
  saveFileBlob,
} from '../../data/storage/FileBlobStore';
import { Modal } from '../common/Modal';
import {
  FolderOpen,
  Upload,
  FileText,
  Download,
  Eye,
  Trash2,
  Search,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  FileCode2,
  Image as ImageIcon,
  File,
} from 'lucide-react';

interface ProcessFilesPanelProps {
  process: ExportProcess;
  activeUserName: string;
  onAddFile: (processId: string, fileRecord: ProcessFileRecord) => void;
  onUpdateFileCategory: (processId: string, fileId: string, category: FileCategory) => void;
  onDeleteFile: (processId: string, fileId: string) => void;
  darkSurface?: boolean;
}

function getFileIcon(mime: string, name: string) {
  const lower = name.toLowerCase();
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/.test(lower)) {
    return ImageIcon;
  }
  if (lower.endsWith('.xml') || mime.includes('xml')) {
    return FileCode2;
  }
  if (/\.(xlsx?|csv)$/.test(lower)) {
    return FileSpreadsheet;
  }
  if (lower.endsWith('.pdf') || mime.includes('pdf')) {
    return FileText;
  }
  return File;
}

export const ProcessFilesPanel: React.FC<ProcessFilesPanelProps> = ({
  process,
  activeUserName,
  onAddFile,
  onUpdateFileCategory,
  onDeleteFile,
  darkSurface = true,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<FileCategory | 'ALL'>('ALL');
  const [uploadCategory, setUploadCategory] = useState<FileCategory>('COMERCIAL');
  const [uploadNotes, setUploadNotes] = useState('');
  const [searchText, setSearchText] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [previewFile, setPreviewFile] = useState<{
    record: ProcessFileRecord;
    dataUrl: string | null;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const files = process.arquivos || [];

  const categoryCounts = FILE_CATEGORIES.reduce<Record<FileCategory, number>>((acc, cat) => {
    acc[cat.id] = files.filter((f) => f.category === cat.id).length;
    return acc;
  }, {} as Record<FileCategory, number>);

  const filteredFiles = files.filter((f) => {
    if (selectedCategory !== 'ALL' && f.category !== selectedCategory) return false;
    if (searchText.trim()) {
      const q = searchText.toLowerCase().trim();
      const catLabel = FILE_CATEGORIES.find((c) => c.id === f.category)?.label.toLowerCase() || '';
      return (
        f.name.toLowerCase().includes(q) ||
        (f.notes || '').toLowerCase().includes(q) ||
        catLabel.includes(q)
      );
    }
    return true;
  });

  const handleFilesIngestion = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);
    setFeedback(null);

    const targetCat = selectedCategory === 'ALL' ? uploadCategory : selectedCategory;
    let addedCount = 0;

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      if (file.size > 25 * 1024 * 1024) {
        setErrorMsg(`O arquivo "${file.name}" excede o limite de 25 MB.`);
        continue;
      }

      try {
        const dataUrl = await readFileAsDataUrl(file);
        const blobId = `blob-${process.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        await saveFileBlob(blobId, dataUrl);

        const record: ProcessFileRecord = {
          id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          category: targetCat,
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          sizeLabel: formatBytesLabel(file.size),
          uploadedAt: new Date().toLocaleString('pt-BR'),
          uploadedBy: activeUserName,
          notes: uploadNotes.trim() || undefined,
          blobId,
        };

        onAddFile(process.id, record);
        addedCount++;
      } catch (err: any) {
        setErrorMsg(err?.message || `Erro ao processar "${file.name}".`);
      }
    }

    if (addedCount > 0) {
      const catLabel = FILE_CATEGORIES.find((c) => c.id === targetCat)?.label || targetCat;
      setFeedback(`${addedCount} arquivo(s) anexado(s) na pasta ${catLabel}.`);
      setUploadNotes('');
    }
  };

  const handleOpenPreview = async (record: ProcessFileRecord) => {
    const dataUrl = await resolveFileDataUrl(record);
    setPreviewFile({ record, dataUrl });
  };

  const handleDownload = async (record: ProcessFileRecord) => {
    const ok = await downloadProcessFile(record);
    if (!ok) {
      setErrorMsg(
        `O arquivo "${record.name}" é um registro inicial de demonstração sem binário anexado. Faça o upload do arquivo real para baixar ou visualizar.`
      );
    }
  };

  const surfaceCls = darkSurface
    ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
    : 'bg-white border-slate-200 text-slate-900';

  return (
    <div className={`p-6 rounded-2xl border shadow-md space-y-5 animate-fadeIn ${surfaceCls}`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-4">
        <div>
          <h3 className="text-base font-black text-white flex items-center gap-2">
            <FolderOpen className="w-5 h-5 text-yellow-400" />
            <span>Arquivos do Processo {process.id}</span>
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            Repositório organizado por categoria para eliminar buscas em pastas, e-mails ou servidores.
          </p>
        </div>

        <div className="text-xs font-bold text-zinc-300 tabular-nums">
          Total armazenado: <span className="text-yellow-400 font-black">{files.length} arquivo(s)</span>
        </div>
      </div>

      {/* 8 Category Folders Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
        <button
          type="button"
          onClick={() => setSelectedCategory('ALL')}
          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
            selectedCategory === 'ALL'
              ? 'bg-yellow-400 text-black border-yellow-400'
              : 'bg-zinc-900 border-zinc-800 text-zinc-200 hover:border-zinc-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-black">Todas as Pastas</span>
            <span className="text-xs font-mono font-black tabular-nums">{files.length}</span>
          </div>
          <p className={`text-[10px] mt-0.5 truncate ${selectedCategory === 'ALL' ? 'text-black/75' : 'text-zinc-400'}`}>
            Visão unificada
          </p>
        </button>

        {FILE_CATEGORIES.map((cat) => {
          const active = selectedCategory === cat.id;
          const count = categoryCounts[cat.id] || 0;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setSelectedCategory(cat.id);
                setUploadCategory(cat.id);
              }}
              className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                active
                  ? 'bg-yellow-400 text-black border-yellow-400'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-200 hover:border-zinc-700'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-black truncate">{cat.label}</span>
                <span className="text-xs font-mono font-black tabular-nums">{count}</span>
              </div>
              <p className={`text-[10px] mt-0.5 truncate ${active ? 'text-black/75' : 'text-zinc-400'}`}>
                {cat.examples}
              </p>
            </button>
          );
        })}
      </div>

      {/* Upload Dropzone & Controls */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFilesIngestion(e.dataTransfer.files);
        }}
        className={`p-4 rounded-xl border-2 border-dashed transition-colors ${
          isDragging
            ? 'border-yellow-400 bg-yellow-400/10'
            : 'border-zinc-700 bg-zinc-900/50'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          onChange={(e) => {
            handleFilesIngestion(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
        />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div>
              <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">
                Pasta de destino
              </label>
              <select
                value={selectedCategory === 'ALL' ? uploadCategory : selectedCategory}
                onChange={(e) => {
                  const cat = e.target.value as FileCategory;
                  setUploadCategory(cat);
                  if (selectedCategory !== 'ALL') setSelectedCategory(cat);
                }}
                className="px-3 py-2 bg-zinc-950 border border-zinc-700 rounded-lg text-xs font-bold text-white focus:ring-2 focus:ring-yellow-400 focus:outline-none"
              >
                {FILE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label} ({c.examples})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 min-w-[200px]">
              <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">
                Observação / Referência (opcional)
              </label>
              <input
                type="text"
                value={uploadNotes}
                onChange={(e) => setUploadNotes(e.target.value)}
                placeholder="Ex: NF-e 45912 autorizada, BL original..."
                className="w-full px-3 py-2 bg-zinc-950 border border-zinc-700 rounded-lg text-xs text-white placeholder:text-zinc-500 focus:ring-2 focus:ring-yellow-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Upload className="w-4 h-4" />
              <span>Anexar Arquivo(s)</span>
            </button>
          </div>
        </div>
        <p className="text-[11px] text-zinc-400 mt-2">
          Arraste e solte arquivos aqui (PDF, XML, DANFE, XLS, Imagens, E-mails — até 25 MB por arquivo).
        </p>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-700/60 text-emerald-300 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-700/60 text-rose-300 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Search within process files */}
      <div className="relative">
        <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Filtrar arquivos deste processo por nome, categoria ou observação..."
          className="w-full pl-9 pr-4 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-white placeholder:text-zinc-500 focus:ring-2 focus:ring-yellow-400 focus:outline-none"
        />
      </div>

      {/* File List */}
      <div className="divide-y divide-zinc-800 border border-zinc-800 rounded-xl overflow-hidden bg-zinc-900/30">
        {filteredFiles.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-400 space-y-1.5">
            <FolderOpen className="w-7 h-7 text-zinc-600 mx-auto" />
            <p className="font-bold text-zinc-300">Nenhum arquivo nesta pasta.</p>
            <p className="text-zinc-500">
              Clique em &ldquo;Anexar Arquivo(s)&rdquo; ou arraste documentos para esta área.
            </p>
          </div>
        ) : (
          filteredFiles.map((file) => {
            const Icon = getFileIcon(file.mimeType, file.name);
            const catMeta = FILE_CATEGORIES.find((c) => c.id === file.category);
            return (
              <div
                key={file.id}
                className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-zinc-900/70 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-yellow-400 shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-extrabold text-white truncate">{file.name}</p>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400 mt-0.5">
                      <span className="font-semibold text-yellow-400/90">
                        {catMeta?.label || file.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{file.sizeLabel}</span>
                      {file.uploadedAt && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{file.uploadedAt}</span>
                        </>
                      )}
                      {file.uploadedBy && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>por {file.uploadedBy}</span>
                        </>
                      )}
                    </div>
                    {file.notes && (
                      <p className="text-[11px] text-zinc-500 mt-0.5 truncate">{file.notes}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 pl-9 sm:pl-0">
                  <select
                    value={file.category}
                    onChange={(e) =>
                      onUpdateFileCategory(process.id, file.id, e.target.value as FileCategory)
                    }
                    className="px-2 py-1 bg-zinc-950 border border-zinc-800 rounded-lg text-[11px] font-semibold text-zinc-300 focus:outline-none cursor-pointer"
                    title="Mover para outra pasta"
                  >
                    {FILE_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => handleOpenPreview(file)}
                    title="Consultar / Visualizar arquivo"
                    className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5 text-yellow-400" />
                    <span>Consultar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownload(file)}
                    title="Baixar arquivo"
                    className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 cursor-pointer transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-400" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteFile(process.id, file.id)}
                    title="Remover arquivo"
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

      {/* File Preview Modal */}
      <Modal
        isOpen={Boolean(previewFile)}
        onClose={() => setPreviewFile(null)}
        title={previewFile?.record.name || 'Consulta de Documento'}
        subtitle={
          previewFile
            ? `${FILE_CATEGORIES.find((c) => c.id === previewFile.record.category)?.label || previewFile.record.category} · ${previewFile.record.sizeLabel}`
            : ''
        }
        maxWidth="max-w-4xl"
      >
        {previewFile && (
          <div className="space-y-4">
            {previewFile.dataUrl ? (
              previewFile.record.mimeType.includes('pdf') ||
              previewFile.record.name.toLowerCase().endsWith('.pdf') ? (
                <iframe
                  src={previewFile.dataUrl}
                  title={previewFile.record.name}
                  className="w-full h-[520px] rounded-xl border border-slate-200 bg-slate-100"
                />
              ) : previewFile.record.mimeType.startsWith('image/') ||
                /\.(png|jpe?g|webp|gif)$/i.test(previewFile.record.name) ? (
                <div className="bg-slate-100 rounded-xl p-4 flex items-center justify-center max-h-[520px] overflow-auto">
                  <img
                    src={previewFile.dataUrl}
                    alt={previewFile.record.name}
                    className="max-h-[480px] object-contain rounded-lg"
                  />
                </div>
              ) : (
                <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-3">
                  <FileText className="w-10 h-10 text-indigo-600 mx-auto" />
                  <p className="text-sm font-bold text-slate-900">
                    Pré-visualização não suportada para este formato ({previewFile.record.mimeType || 'Arquivo'}).
                  </p>
                  <button
                    type="button"
                    onClick={() => handleDownload(previewFile.record)}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Baixar Arquivo</span>
                  </button>
                </div>
              )
            ) : (
              <div className="p-6 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
                <p className="font-bold">Arquivo de referência inicial (metadado):</p>
                <p>
                  Este documento faz parte dos dados de exemplo iniciais. Anexe o PDF/XML/arquivo real no processo para habilitá-lo para visualização direta e download.
                </p>
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-slate-200 text-xs">
              <span className="text-slate-500">
                Enviado por <strong>{previewFile.record.uploadedBy}</strong> em {previewFile.record.uploadedAt}
              </span>
              {previewFile.dataUrl && (
                <button
                  type="button"
                  onClick={() => handleDownload(previewFile.record)}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Baixar Cópia</span>
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
