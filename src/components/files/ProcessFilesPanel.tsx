import React, { useState, useRef, useMemo } from 'react';
import {
  DOCUMENT_TYPES,
  ExportProcess,
  FILE_CATEGORIES,
  FileApprovalStatus,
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
import {
  APPROVAL_STATUS_META,
  decodeDataUrlAsText,
  downloadProcessDossierZip,
  extractReferenceNumbers,
  formatIsoToBR,
  getFileValidityInfo,
  normalizeUploadedIso,
  resolveFileApprovalStatus,
  resolveFileDocType,
} from '../../utils/exportDossierZip';
import { Modal } from '../common/Modal';
import { getOperationalTodayIso, formatOperationalDateTimeBR } from '../../utils/dateUtils';
import { getErrorMessage } from '../../utils/errorUtils';
import {
  AiDocumentComparisonResult,
  serverSyncService,
} from '../../data/sync/ServerSyncService';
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
  RefreshCw,
  FolderArchive,
  Calendar,
  Sparkles,
  Loader2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface ProcessFilesPanelProps {
  process: ExportProcess;
  activeUserName: string;
  onAddFile: (processId: string, fileRecord: ProcessFileRecord) => void;
  onUpdateFileCategory: (processId: string, fileId: string, category: FileCategory) => void;
  onUpdateFile?: (processId: string, fileId: string, patch: Partial<ProcessFileRecord>) => void;
  onReplaceFileVersion?: (
    processId: string,
    targetFileId: string,
    newFile: ProcessFileRecord
  ) => void;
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
  onUpdateFile,
  onReplaceFileVersion,
  onDeleteFile,
  darkSurface = true,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<FileCategory | 'ALL'>('ALL');
  const [uploadCategory, setUploadCategory] = useState<FileCategory>('COMERCIAL');
  const [uploadDocType, setUploadDocType] = useState<string>('Proforma Invoice');
  const [uploadApproval, setUploadApproval] = useState<FileApprovalStatus>('PENDENTE');
  const [uploadExpiresAt, setUploadExpiresAt] = useState<string>('');
  const [uploadNfe, setUploadNfe] = useState('');
  const [uploadDue, setUploadDue] = useState('');
  const [uploadBl, setUploadBl] = useState('');
  const [uploadBooking, setUploadBooking] = useState(process.booking || '');
  const [uploadNotes, setUploadNotes] = useState('');

  const [searchText, setSearchText] = useState('');
  const [docTypeFilter, setDocTypeFilter] = useState<string>('ALL');
  const [approvalFilter, setApprovalFilter] = useState<FileApprovalStatus | 'ALL'>('ALL');
  const [versionFilter, setVersionFilter] = useState<'ACTIVE' | 'ALL' | 'SUPERSEDED'>('ACTIVE');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [isDragging, setIsDragging] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [isComparingAi, setIsComparingAi] = useState(false);
  const [aiComparison, setAiComparison] = useState<AiDocumentComparisonResult | null>(null);
  const [isAiPanelExpanded, setIsAiPanelExpanded] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [previewFile, setPreviewFile] = useState<{
    record: ProcessFileRecord;
    dataUrl: string | null;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const replaceTargetIdRef = useRef<string | null>(null);

  const files = process.arquivos || [];

  const categoryCounts = useMemo(
    () =>
      FILE_CATEGORIES.reduce<Record<FileCategory, number>>((acc, cat) => {
        acc[cat.id] = files.filter((f) => f.category === cat.id && !f.isSuperseded).length;
        return acc;
      }, {} as Record<FileCategory, number>),
    [files]
  );

  const activeTotalCount = useMemo(
    () => files.filter((f) => !f.isSuperseded).length,
    [files]
  );

  const supersededTotalCount = useMemo(
    () => files.filter((f) => Boolean(f.isSuperseded)).length,
    [files]
  );

  const filteredFiles = useMemo(() => {
    return files.filter((f) => {
      if (selectedCategory !== 'ALL' && f.category !== selectedCategory) return false;
      if (versionFilter === 'ACTIVE' && f.isSuperseded) return false;
      if (versionFilter === 'SUPERSEDED' && !f.isSuperseded) return false;

      const resolvedDocType = resolveFileDocType(f);
      if (docTypeFilter !== 'ALL' && resolvedDocType !== docTypeFilter) return false;

      const resolvedApproval = resolveFileApprovalStatus(f);
      if (approvalFilter !== 'ALL' && resolvedApproval !== approvalFilter) return false;

      const upIso = normalizeUploadedIso(f.uploadedAt, f.uploadedAtIso);
      if (dateFrom && (!upIso || upIso < dateFrom)) return false;
      if (dateTo && (!upIso || upIso > dateTo)) return false;

      if (searchText.trim()) {
        const q = searchText.toLowerCase().trim();
        const catLabel = FILE_CATEGORIES.find((c) => c.id === f.category)?.label.toLowerCase() || '';
        const refs = extractReferenceNumbers(f, process);
        const hay = [
          f.name,
          f.notes || '',
          f.uploadedBy || '',
          resolvedDocType,
          catLabel,
          refs.nfeNumber,
          refs.dueNumber,
          refs.blNumber,
          refs.bookingNumber,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    files,
    selectedCategory,
    versionFilter,
    docTypeFilter,
    approvalFilter,
    dateFrom,
    dateTo,
    searchText,
    process,
  ]);

  const handleFilesIngestion = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);
    setFeedback(null);

    const targetCat = selectedCategory === 'ALL' ? uploadCategory : selectedCategory;
    const todayIso = getOperationalTodayIso();
    let addedCount = 0;

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      if (file.size > 12 * 1024 * 1024) {
        setErrorMsg(`O arquivo "${file.name}" excede o limite de 12 MB para sincronização em nuvem.`);
        continue;
      }

      try {
        const dataUrl = await readFileAsDataUrl(file);
        const blobId = `blob-${process.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        await saveFileBlob(blobId, dataUrl, process.id);

        const id = `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const record: ProcessFileRecord = {
          id,
          category: targetCat,
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          sizeLabel: formatBytesLabel(file.size),
          uploadedAt: formatOperationalDateTimeBR(),
          uploadedAtIso: todayIso,
          uploadedBy: activeUserName,
          docType: uploadDocType || resolveFileDocType({
            id,
            category: targetCat,
            name: file.name,
            mimeType: file.type,
            sizeBytes: file.size,
            sizeLabel: '',
            uploadedAt: '',
            uploadedBy: activeUserName,
          }),
          nfeNumber: uploadNfe.trim() || undefined,
          dueNumber: uploadDue.trim() || undefined,
          blNumber: uploadBl.trim() || undefined,
          bookingNumber: uploadBooking.trim() || undefined,
          expiresAt: uploadExpiresAt || undefined,
          approvalStatus: uploadApproval,
          approvedBy: uploadApproval === 'APROVADO' ? activeUserName : undefined,
          approvedAt: uploadApproval === 'APROVADO' ? todayIso : undefined,
          versionNumber: 1,
          versionGroupId: `vg-${id}`,
          isSuperseded: false,
          notes: uploadNotes.trim() || undefined,
          blobId,
        };

        onAddFile(process.id, record);
        addedCount++;
      } catch (err: unknown) {
        setErrorMsg(getErrorMessage(err, `Erro ao processar "${file.name}".`));
      }
    }

    if (addedCount > 0) {
      const catLabel = FILE_CATEGORIES.find((c) => c.id === targetCat)?.label || targetCat;
      setFeedback(`${addedCount} arquivo(s) anexado(s) na pasta ${catLabel}.`);
      setUploadNotes('');
      setUploadNfe('');
      setUploadDue('');
      setUploadBl('');
    }
  };

  const handleReplaceVersionIngestion = async (fileList: FileList | null) => {
    const targetId = replaceTargetIdRef.current;
    replaceTargetIdRef.current = null;
    if (!targetId || !fileList || fileList.length === 0 || !onReplaceFileVersion) return;

    const file = fileList[0];
    if (file.size > 12 * 1024 * 1024) {
      setErrorMsg(`O arquivo "${file.name}" excede o limite de 12 MB.`);
      return;
    }

    const original = files.find((f) => f.id === targetId);
    if (!original) return;

    try {
      const dataUrl = await readFileAsDataUrl(file);
      const blobId = `blob-${process.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      await saveFileBlob(blobId, dataUrl, process.id);
      const todayIso = getOperationalTodayIso();

      const nextRecord: ProcessFileRecord = {
        id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        category: original.category,
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        sizeLabel: formatBytesLabel(file.size),
        uploadedAt: formatOperationalDateTimeBR(),
        uploadedAtIso: todayIso,
        uploadedBy: activeUserName,
        docType: original.docType || resolveFileDocType(original),
        nfeNumber: original.nfeNumber,
        dueNumber: original.dueNumber,
        blNumber: original.blNumber,
        bookingNumber: original.bookingNumber,
        expiresAt: original.expiresAt,
        approvalStatus: 'PENDENTE',
        notes: original.notes,
        blobId,
      };

      onReplaceFileVersion(process.id, targetId, nextRecord);
      setFeedback(`Nova versão de "${file.name}" registrada. Versão anterior marcada como substituída.`);
    } catch (err: unknown) {
      setErrorMsg(getErrorMessage(err, `Erro ao substituir versão.`));
    }
  };

  const handleOpenPreview = async (record: ProcessFileRecord) => {
    const dataUrl = await resolveFileDataUrl(record, process.id);
    setPreviewFile({ record, dataUrl });
  };

  const handleDownload = async (record: ProcessFileRecord) => {
    const ok = await downloadProcessFile(record, process.id);
    if (!ok) {
      setErrorMsg(
        `O arquivo "${record.name}" é um registro inicial sem binário anexado. Use "Nova Versão" para anexar o arquivo real.`
      );
    }
  };

  const handleDownloadDossierZip = async () => {
    setIsZipping(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const summary = await downloadProcessDossierZip(process, { includeSuperseded: true });
      setFeedback(
        `Dossiê "${summary.fileName}" gerado (${summary.totalFiles} documento(s) organizados em pastas por categoria).`
      );
    } catch (err: unknown) {
      setErrorMsg(getErrorMessage(err, 'Erro ao gerar o Dossiê da Exportação (ZIP).'));
    } finally {
      setIsZipping(false);
    }
  };

  const handleCompareDocumentsWithAi = async () => {
    setIsComparingAi(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const result = await serverSyncService.compareDocumentsWithAi(process.id);
      setAiComparison(result);
      setIsAiPanelExpanded(true);
    } catch (err: unknown) {
      setErrorMsg(
        getErrorMessage(
          err,
          'Não foi possível conferir divergências com IA. Verifique a chave GEMINI_API_KEY e se há documentos com binário anexado.'
        )
      );
    } finally {
      setIsComparingAi(false);
    }
  };

  const surfaceCls = darkSurface
    ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
    : 'bg-white border-slate-200 text-slate-900';

  return (
    <div className={`p-6 rounded-2xl border shadow-md space-y-5 animate-fadeIn ${surfaceCls}`}>
      <input
        ref={replaceInputRef}
        type="file"
        onChange={(e) => {
          void handleReplaceVersionIngestion(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-4">
        <div>
          <h3 className="text-base font-black text-white flex items-center gap-2">
            <FolderOpen className="w-5 h-5 text-yellow-400" />
            <span>Documentos do Processo {process.id}</span>
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
            {activeTotalCount} documento(s) vigente(s)
            {supersededTotalCount > 0 ? ` · ${supersededTotalCount} substituído(s)` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            disabled={isComparingAi || activeTotalCount === 0}
            onClick={() => void handleCompareDocumentsWithAi()}
            className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 border border-indigo-500/50 text-indigo-300 font-black text-xs inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
          >
            {isComparingAi ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4 text-yellow-400" />
            )}
            <span>
              {isComparingAi ? 'Analisando Documentos...' : 'Conferir Divergências com IA (Gemini)'}
            </span>
          </button>

          <button
            type="button"
            disabled={isZipping}
            onClick={() => void handleDownloadDossierZip()}
            className="px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-60 text-black font-black text-xs inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
          >
            <FolderArchive className="w-4 h-4" />
            <span>{isZipping ? 'Gerando ZIP...' : 'Dossiê da Exportação (ZIP)'}</span>
          </button>
        </div>
      </div>

      {/* Collapsible Gemini AI Divergence Comparison Panel */}
      {aiComparison && (
        <div
          className={`rounded-xl border overflow-hidden ${
            aiComparison.statusGeral === 'CONFORME'
              ? 'border-emerald-700/60 bg-emerald-950/30'
              : 'border-amber-500/60 bg-amber-950/25'
          }`}
        >
          <button
            type="button"
            onClick={() => setIsAiPanelExpanded((prev) => !prev)}
            className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-white/5 transition-colors"
          >
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Sparkles className="w-4 h-4 text-yellow-400 shrink-0" />
              <span className="font-black text-white">Auditoria Documental por IA (Gemini)</span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                  aiComparison.statusGeral === 'CONFORME'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                }`}
              >
                {aiComparison.statusGeral === 'CONFORME'
                  ? 'Conforme'
                  : `${aiComparison.divergencias.length} Divergência(s)`}
              </span>
              <span className="text-[11px] text-zinc-400 tabular-nums">
                · {aiComparison.arquivosAnalisados} arquivo(s) analisado(s)
              </span>
            </div>
            {isAiPanelExpanded ? (
              <ChevronUp className="w-4 h-4 text-zinc-400 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0" />
            )}
          </button>

          {isAiPanelExpanded && (
            <div className="px-4 pb-4 space-y-3 border-t border-white/10 pt-3 text-xs">
              <p className="text-zinc-200 leading-relaxed">{aiComparison.resumo}</p>

              {aiComparison.divergencias.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-zinc-800">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-zinc-900 text-zinc-400 uppercase text-[10px]">
                      <tr>
                        <th className="px-3 py-2">Severidade</th>
                        <th className="px-3 py-2">Campo</th>
                        <th className="px-3 py-2">Documento A</th>
                        <th className="px-3 py-2">Documento B</th>
                        <th className="px-3 py-2">Recomendação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800 bg-zinc-950/70">
                      {aiComparison.divergencias.map((div, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded font-black text-[10px] ${
                                div.severidade === 'ALTA'
                                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                  : div.severidade === 'MEDIA'
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                  : 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                              }`}
                            >
                              {div.severidade}
                            </span>
                          </td>
                          <td className="px-3 py-2 font-bold text-white">{div.campo}</td>
                          <td className="px-3 py-2 text-zinc-300">{div.documentoA}</td>
                          <td className="px-3 py-2 text-zinc-300">{div.documentoB}</td>
                          <td className="px-3 py-2 text-zinc-300">{div.recomendacao}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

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
            <span className="text-xs font-mono font-black tabular-nums">{activeTotalCount}</span>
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

      {/* Upload Dropzone & Structured Document Metadata */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void handleFilesIngestion(e.dataTransfer.files);
        }}
        className={`p-4 rounded-xl border-2 border-dashed transition-colors space-y-3 ${
          isDragging ? 'border-yellow-400 bg-yellow-400/10' : 'border-zinc-700 bg-zinc-900/50'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          onChange={(e) => {
            void handleFilesIngestion(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div>
            <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">
              Pasta / Categoria
            </label>
            <select
              value={selectedCategory === 'ALL' ? uploadCategory : selectedCategory}
              onChange={(e) => {
                const cat = e.target.value as FileCategory;
                setUploadCategory(cat);
                if (selectedCategory !== 'ALL') setSelectedCategory(cat);
              }}
              className="w-full px-3 py-2 bg-zinc-950 border border-zinc-700 rounded-lg text-xs font-bold text-white focus:border-yellow-400 focus:outline-none"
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
              onChange={(e) => setUploadDocType(e.target.value)}
              className="w-full px-3 py-2 bg-zinc-950 border border-zinc-700 rounded-lg text-xs font-bold text-white focus:border-yellow-400 focus:outline-none"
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
              onChange={(e) => setUploadApproval(e.target.value as FileApprovalStatus)}
              className="w-full px-3 py-2 bg-zinc-950 border border-zinc-700 rounded-lg text-xs font-bold text-white focus:border-yellow-400 focus:outline-none"
            >
              <option value="PENDENTE">Pendente</option>
              <option value="EM_ANALISE">Em Análise</option>
              <option value="APROVADO">Aprovado</option>
              <option value="REJEITADO">Rejeitado</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">
              Data de Validade (opcional)
            </label>
            <input
              type="date"
              value={uploadExpiresAt}
              onChange={(e) => setUploadExpiresAt(e.target.value)}
              className="w-full px-3 py-2 bg-zinc-950 border border-zinc-700 rounded-lg text-xs font-bold text-white focus:border-yellow-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <input
            type="text"
            value={uploadNfe}
            onChange={(e) => setUploadNfe(e.target.value)}
            placeholder="Nº NF-e"
            className="px-3 py-2 bg-zinc-950 border border-zinc-700 rounded-lg text-xs text-white placeholder:text-zinc-500 focus:border-yellow-400 focus:outline-none"
          />
          <input
            type="text"
            value={uploadDue}
            onChange={(e) => setUploadDue(e.target.value)}
            placeholder="Nº DU-E"
            className="px-3 py-2 bg-zinc-950 border border-zinc-700 rounded-lg text-xs text-white placeholder:text-zinc-500 focus:border-yellow-400 focus:outline-none"
          />
          <input
            type="text"
            value={uploadBl}
            onChange={(e) => setUploadBl(e.target.value)}
            placeholder="Nº BL / AWB"
            className="px-3 py-2 bg-zinc-950 border border-zinc-700 rounded-lg text-xs text-white placeholder:text-zinc-500 focus:border-yellow-400 focus:outline-none"
          />
          <input
            type="text"
            value={uploadBooking}
            onChange={(e) => setUploadBooking(e.target.value)}
            placeholder="Nº Booking"
            className="px-3 py-2 bg-zinc-950 border border-zinc-700 rounded-lg text-xs text-white placeholder:text-zinc-500 focus:border-yellow-400 focus:outline-none"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
          <input
            type="text"
            value={uploadNotes}
            onChange={(e) => setUploadNotes(e.target.value)}
            placeholder="Observação / Referência complementar..."
            className="flex-1 px-3 py-2 bg-zinc-950 border border-zinc-700 rounded-lg text-xs text-white placeholder:text-zinc-500 focus:border-yellow-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs inline-flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            <span>Anexar Documento(s)</span>
          </button>
        </div>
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

      {/* Search & Multi-Facet Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2">
        <div className="lg:col-span-4 relative">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Buscar nome, NF-e, DU-E, BL, Booking ou autor..."
            className="w-full pl-9 pr-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-white placeholder:text-zinc-500 focus:border-yellow-400 focus:outline-none"
          />
        </div>

        <select
          value={docTypeFilter}
          onChange={(e) => setDocTypeFilter(e.target.value)}
          className="lg:col-span-2 px-2.5 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-semibold text-zinc-200 focus:border-yellow-400 focus:outline-none"
        >
          <option value="ALL">Todos os Tipos</option>
          {DOCUMENT_TYPES.map((dt) => (
            <option key={dt} value={dt}>
              {dt}
            </option>
          ))}
        </select>

        <select
          value={approvalFilter}
          onChange={(e) => setApprovalFilter(e.target.value as FileApprovalStatus | 'ALL')}
          className="lg:col-span-2 px-2.5 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-semibold text-zinc-200 focus:border-yellow-400 focus:outline-none"
        >
          <option value="ALL">Todas Aprovações</option>
          <option value="PENDENTE">Pendente</option>
          <option value="EM_ANALISE">Em Análise</option>
          <option value="APROVADO">Aprovado</option>
          <option value="REJEITADO">Rejeitado</option>
        </select>

        <select
          value={versionFilter}
          onChange={(e) => setVersionFilter(e.target.value as 'ACTIVE' | 'ALL' | 'SUPERSEDED')}
          className="lg:col-span-2 px-2.5 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-semibold text-zinc-200 focus:border-yellow-400 focus:outline-none"
        >
          <option value="ACTIVE">Somente Vigentes</option>
          <option value="ALL">Todas as Versões</option>
          <option value="SUPERSEDED">Substituídos</option>
        </select>

        <div className="lg:col-span-2 flex items-center gap-1">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            title="Inclusão a partir de"
            className="w-1/2 px-2 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[11px] text-zinc-200 focus:border-yellow-400 focus:outline-none"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            title="Inclusão até"
            className="w-1/2 px-2 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[11px] text-zinc-200 focus:border-yellow-400 focus:outline-none"
          />
        </div>
      </div>

      {/* File List */}
      <div className="divide-y divide-zinc-800 border border-zinc-800 rounded-xl overflow-hidden bg-zinc-900/30">
        {filteredFiles.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-400 space-y-1.5">
            <FolderOpen className="w-7 h-7 text-zinc-600 mx-auto" />
            <p className="font-bold text-zinc-300">Nenhum documento encontrado com estes filtros.</p>
          </div>
        ) : (
          filteredFiles.map((file) => {
            const Icon = getFileIcon(file.mimeType, file.name);
            const catMeta = FILE_CATEGORIES.find((c) => c.id === file.category);
            const docType = resolveFileDocType(file);
            const approval = resolveFileApprovalStatus(file);
            const approvalMeta = APPROVAL_STATUS_META[approval];
            const validity = getFileValidityInfo(file.expiresAt);
            const refs = extractReferenceNumbers(file, process);
            const versionNum = file.versionNumber || 1;

            return (
              <div
                key={file.id}
                className={`p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors ${
                  file.isSuperseded ? 'bg-zinc-950/60 opacity-75' : 'hover:bg-zinc-900/70'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-yellow-400 shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={`text-xs font-extrabold truncate ${
                          file.isSuperseded ? 'text-zinc-400 line-through' : 'text-white'
                        }`}
                      >
                        {file.name}
                      </p>
                      <span className="font-mono text-[10px] font-bold text-zinc-400 tabular-nums">
                        v{versionNum}
                      </span>
                      {file.isSuperseded && (
                        <span className="text-[10px] font-bold text-rose-300">
                          · Substituído{file.replacedAt ? ` em ${file.replacedAt}` : ''}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-400 mt-0.5">
                      <span className="font-semibold text-yellow-400/90">
                        {catMeta?.label || file.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-zinc-200 font-medium">{docType}</span>
                      <span aria-hidden="true">·</span>
                      <span className={approvalMeta.dotColor === 'bg-emerald-400' ? 'text-emerald-300 font-semibold' : approvalMeta.dotColor === 'bg-rose-500' ? 'text-rose-300 font-semibold' : approvalMeta.dotColor === 'bg-sky-400' ? 'text-sky-300 font-semibold' : 'text-amber-300 font-semibold'}>
                        {approvalMeta.label}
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
                          <span>Anexado por {file.uploadedBy}</span>
                        </>
                      )}
                    </div>

                    {(refs.nfeNumber || refs.dueNumber || refs.blNumber || refs.bookingNumber || file.expiresAt) && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-zinc-400 mt-1 tabular-nums">
                        {refs.nfeNumber && <span>NF-e: <strong className="text-zinc-200">{refs.nfeNumber}</strong></span>}
                        {refs.dueNumber && <span>DU-E: <strong className="text-zinc-200">{refs.dueNumber}</strong></span>}
                        {refs.blNumber && <span>BL: <strong className="text-zinc-200">{refs.blNumber}</strong></span>}
                        {refs.bookingNumber && <span>Booking: <strong className="text-zinc-200">{refs.bookingNumber}</strong></span>}
                        {file.expiresAt && (
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              validity.state === 'EXPIRED'
                                ? 'text-rose-400'
                                : validity.state === 'EXPIRING_SOON'
                                ? 'text-amber-300'
                                : 'text-emerald-300'
                            }`}
                          >
                            <Calendar className="w-3 h-3" />
                            <span>Validade: {formatIsoToBR(file.expiresAt)} ({validity.label})</span>
                          </span>
                        )}
                      </div>
                    )}

                    {file.notes && (
                      <p className="text-[11px] text-zinc-500 mt-0.5 truncate">{file.notes}</p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0 pl-9 lg:pl-0">
                  {onUpdateFile && !file.isSuperseded && (
                    <select
                      value={approval}
                      onChange={(e) =>
                        onUpdateFile(process.id, file.id, {
                          approvalStatus: e.target.value as FileApprovalStatus,
                        })
                      }
                      className="px-2 py-1 bg-zinc-950 border border-zinc-800 rounded-lg text-[11px] font-semibold text-zinc-200 focus:outline-none cursor-pointer"
                      title="Alterar status de aprovação"
                    >
                      <option value="PENDENTE">Pendente</option>
                      <option value="EM_ANALISE">Em Análise</option>
                      <option value="APROVADO">Aprovado</option>
                      <option value="REJEITADO">Rejeitado</option>
                    </select>
                  )}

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

                  {onReplaceFileVersion && !file.isSuperseded && (
                    <button
                      type="button"
                      onClick={() => {
                        replaceTargetIdRef.current = file.id;
                        replaceInputRef.current?.click();
                      }}
                      title="Enviar nova versão e marcar esta como substituída"
                      className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <RefreshCw className="w-3 h-3 text-sky-400" />
                      <span>Nova Versão</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleOpenPreview(file)}
                    title="Visualizar arquivo"
                    className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5 text-yellow-400" />
                    <span>Visualizar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleDownload(file)}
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
            ? `${resolveFileDocType(previewFile.record)} · v${
                previewFile.record.versionNumber || 1
              } · ${previewFile.record.sizeLabel}`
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
              ) : /\.(xml|csv|txt|json)$/i.test(previewFile.record.name) ||
                previewFile.record.mimeType.includes('xml') ||
                previewFile.record.mimeType.startsWith('text/') ? (
                <pre className="p-4 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono overflow-auto max-h-[480px] whitespace-pre-wrap">
                  {decodeDataUrlAsText(previewFile.dataUrl) || 'Conteúdo indisponível.'}
                </pre>
              ) : (
                <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-3">
                  <FileText className="w-10 h-10 text-indigo-600 mx-auto" />
                  <p className="text-sm font-bold text-slate-900">
                    Pré-visualização não suportada para este formato ({previewFile.record.mimeType || 'Arquivo'}).
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleDownload(previewFile.record)}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Baixar Arquivo</span>
                  </button>
                </div>
              )
            ) : (
              <div className="p-6 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
                <p className="font-bold">Registro documental sem binário anexado:</p>
                <p>
                  Anexe o PDF/XML real usando o botão &ldquo;Nova Versão&rdquo; para habilitar a pré-visualização inline e inclusão do arquivo original no Dossiê ZIP.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 text-xs">
              <span className="text-slate-600">
                Anexado por <strong>{previewFile.record.uploadedBy}</strong> em{' '}
                {previewFile.record.uploadedAt}
              </span>
              {previewFile.dataUrl && (
                <button
                  type="button"
                  onClick={() => void handleDownload(previewFile.record)}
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
