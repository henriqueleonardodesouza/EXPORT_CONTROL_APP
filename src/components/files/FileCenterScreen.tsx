import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  DOCUMENT_TYPES,
  ExportProcess,
  FILE_CATEGORIES,
  FileApprovalStatus,
  FileCategory,
  ProcessFileRecord,
  STATUS_CONFIGS,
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
import {
  Search,
  FolderOpen,
  FileText,
  ArrowUpRight,
  Download,
  FolderSearch,
  FolderArchive,
  Upload,
  Eye,
  RefreshCw,
  Calendar,
  User as UserIcon,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  FileCode2,
  Image as ImageIcon,
  File,
  Maximize2,
  History,
  Trash2,
  X,
  Plus,
  Layers,
} from 'lucide-react';

interface FileCenterScreenProps {
  processes: ExportProcess[];
  activeUserName: string;
  onViewProcess: (id: string) => void;
  onAddFile: (processId: string, fileRecord: ProcessFileRecord) => void;
  onUpdateFileCategory: (processId: string, fileId: string, category: FileCategory) => void;
  onUpdateFile?: (processId: string, fileId: string, patch: Partial<ProcessFileRecord>) => void;
  onReplaceFileVersion?: (
    processId: string,
    targetFileId: string,
    newFile: ProcessFileRecord
  ) => void;
  onDeleteFile: (processId: string, fileId: string) => void;
}

type VaultQuickTab = 'ALL' | 'RECENT' | 'PENDING' | 'EXPIRING' | 'SUPERSEDED';
type InspectorTab = 'preview' | 'metadata';

interface FlatFileItem {
  process: ExportProcess;
  file: ProcessFileRecord;
  docType: string;
  approvalStatus: FileApprovalStatus;
  uploadedIso: string;
  refs: {
    nfeNumber: string;
    dueNumber: string;
    blNumber: string;
    bookingNumber: string;
  };
  validity: ReturnType<typeof getFileValidityInfo>;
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

export const FileCenterScreen: React.FC<FileCenterScreenProps> = ({
  processes,
  activeUserName,
  onViewProcess,
  onAddFile,
  onUpdateFileCategory,
  onUpdateFile,
  onReplaceFileVersion,
  onDeleteFile,
}) => {
  // Explorer & Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProcessId, setSelectedProcessId] = useState<string>(
    processes[0]?.id || 'ALL'
  );
  const [vaultTab, setVaultTab] = useState<VaultQuickTab>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<FileCategory | 'ALL'>('ALL');
  const [docTypeFilter, setDocTypeFilter] = useState<string>('ALL');
  const [approvalFilter, setApprovalFilter] = useState<FileApprovalStatus | 'ALL'>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [versionScope, setVersionScope] = useState<'ACTIVE' | 'ALL' | 'SUPERSEDED'>('ACTIVE');

  // Selection & Preview state
  const [selectedFileKey, setSelectedFileKey] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('preview');
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [isFullscreenPreview, setIsFullscreenPreview] = useState(false);

  // Upload & Replace state
  const [showUploadPanel, setShowUploadPanel] = useState(false);
  const [uploadProcessId, setUploadProcessId] = useState<string>(processes[0]?.id || '');
  const [uploadCategory, setUploadCategory] = useState<FileCategory>('COMERCIAL');
  const [uploadDocType, setUploadDocType] = useState<string>('Proforma Invoice');
  const [uploadApproval, setUploadApproval] = useState<FileApprovalStatus>('PENDENTE');
  const [uploadExpiresAt, setUploadExpiresAt] = useState('');
  const [uploadNfe, setUploadNfe] = useState('');
  const [uploadDue, setUploadDue] = useState('');
  const [uploadBl, setUploadBl] = useState('');
  const [uploadBooking, setUploadBooking] = useState('');
  const [uploadNotes, setUploadNotes] = useState('');

  // Inline Metadata Edit buffers for the currently selected file
  const [editNfe, setEditNfe] = useState('');
  const [editDue, setEditDue] = useState('');
  const [editBl, setEditBl] = useState('');
  const [editBooking, setEditBooking] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const [isZippingProcessId, setIsZippingProcessId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const uploadInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const replaceTargetRef = useRef<{ processId: string; fileId: string } | null>(null);

  // Build normalized flat list of all files across processes
  const allFlatFiles = useMemo<FlatFileItem[]>(() => {
    const items: FlatFileItem[] = [];
    for (const proc of processes) {
      for (const file of proc.arquivos || []) {
        items.push({
          process: proc,
          file,
          docType: resolveFileDocType(file),
          approvalStatus: resolveFileApprovalStatus(file),
          uploadedIso: normalizeUploadedIso(file.uploadedAt, file.uploadedAtIso),
          refs: extractReferenceNumbers(file, proc),
          validity: getFileValidityInfo(file.expiresAt),
        });
      }
    }
    return items;
  }, [processes]);

  const totalActiveCount = useMemo(
    () => allFlatFiles.filter((i) => !i.file.isSuperseded).length,
    [allFlatFiles]
  );

  const totalSupersededCount = useMemo(
    () => allFlatFiles.filter((i) => Boolean(i.file.isSuperseded)).length,
    [allFlatFiles]
  );

  // Processes matching global search
  const matchedProcesses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return processes;
    return processes.filter((p) => {
      const matchProc =
        p.id.toLowerCase().includes(q) ||
        p.cliente.toLowerCase().includes(q) ||
        (p.pais || p.paisDestino || '').toLowerCase().includes(q) ||
        (p.booking || '').toLowerCase().includes(q);
      if (matchProc) return true;
      return (p.arquivos || []).some((f) => {
        const refs = extractReferenceNumbers(f, p);
        const docType = resolveFileDocType(f);
        return (
          f.name.toLowerCase().includes(q) ||
          (f.notes || '').toLowerCase().includes(q) ||
          (f.uploadedBy || '').toLowerCase().includes(q) ||
          docType.toLowerCase().includes(q) ||
          refs.nfeNumber.toLowerCase().includes(q) ||
          refs.dueNumber.toLowerCase().includes(q) ||
          refs.blNumber.toLowerCase().includes(q) ||
          refs.bookingNumber.toLowerCase().includes(q)
        );
      });
    });
  }, [processes, searchQuery]);

  const activeProcess = useMemo(() => {
    if (selectedProcessId === 'ALL') return null;
    return processes.find((p) => p.id === selectedProcessId) || matchedProcesses[0] || null;
  }, [selectedProcessId, processes, matchedProcesses]);

  // Quick tab counts scoped to activeProcess (or all processes if 'ALL')
  const scopedBaseItems = useMemo(() => {
    if (selectedProcessId === 'ALL') return allFlatFiles;
    const targetId = activeProcess?.id;
    return targetId ? allFlatFiles.filter((item) => item.process.id === targetId) : [];
  }, [allFlatFiles, selectedProcessId, activeProcess]);

  const quickTabCounts = useMemo(() => {
    return {
      ALL: scopedBaseItems.filter((i) => !i.file.isSuperseded).length,
      RECENT: scopedBaseItems.filter((i) => !i.file.isSuperseded).length,
      PENDING: scopedBaseItems.filter(
        (i) =>
          !i.file.isSuperseded &&
          (i.approvalStatus === 'PENDENTE' || i.approvalStatus === 'EM_ANALISE')
      ).length,
      EXPIRING: scopedBaseItems.filter(
        (i) =>
          !i.file.isSuperseded &&
          (i.validity.state === 'EXPIRED' || i.validity.state === 'EXPIRING_SOON')
      ).length,
      SUPERSEDED: scopedBaseItems.filter((i) => Boolean(i.file.isSuperseded)).length,
    };
  }, [scopedBaseItems]);

  // Apply all filters
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    let list = scopedBaseItems.filter((item) => {
      const { process: p, file: f, docType, approvalStatus, uploadedIso, refs, validity } = item;

      // Quick tab rules
      if (vaultTab === 'PENDING') {
        if (f.isSuperseded) return false;
        if (approvalStatus !== 'PENDENTE' && approvalStatus !== 'EM_ANALISE') return false;
      } else if (vaultTab === 'EXPIRING') {
        if (f.isSuperseded) return false;
        if (validity.state !== 'EXPIRED' && validity.state !== 'EXPIRING_SOON') return false;
      } else if (vaultTab === 'SUPERSEDED') {
        if (!f.isSuperseded) return false;
      } else {
        // 'ALL' or 'RECENT' respects versionScope
        if (versionScope === 'ACTIVE' && f.isSuperseded) return false;
        if (versionScope === 'SUPERSEDED' && !f.isSuperseded) return false;
      }

      if (categoryFilter !== 'ALL' && f.category !== categoryFilter) return false;
      if (docTypeFilter !== 'ALL' && docType !== docTypeFilter) return false;
      if (approvalFilter !== 'ALL' && approvalStatus !== approvalFilter) return false;
      if (dateFrom && (!uploadedIso || uploadedIso < dateFrom)) return false;
      if (dateTo && (!uploadedIso || uploadedIso > dateTo)) return false;

      if (q) {
        const catLabel =
          FILE_CATEGORIES.find((c) => c.id === f.category)?.label.toLowerCase() || '';
        const hay = [
          p.id,
          p.cliente,
          p.pais || p.paisDestino || '',
          p.booking || '',
          f.name,
          f.notes || '',
          f.uploadedBy || '',
          docType,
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

    if (vaultTab === 'RECENT') {
      list = [...list].sort((a, b) =>
        (b.uploadedIso || '').localeCompare(a.uploadedIso || '')
      );
    }

    return list;
  }, [
    scopedBaseItems,
    vaultTab,
    versionScope,
    categoryFilter,
    docTypeFilter,
    approvalFilter,
    dateFrom,
    dateTo,
    searchQuery,
  ]);

  // Currently selected document in split-pane
  const selectedItem = useMemo<FlatFileItem | null>(() => {
    if (filteredItems.length === 0) return null;
    if (selectedFileKey) {
      const found = filteredItems.find(
        (i) => `${i.process.id}::${i.file.id}` === selectedFileKey
      );
      if (found) return found;
    }
    return filteredItems[0];
  }, [filteredItems, selectedFileKey]);

  // Sync edit buffers & load preview whenever selectedItem changes
  useEffect(() => {
    if (!selectedItem) {
      setPreviewDataUrl(null);
      return;
    }

    setEditNfe(selectedItem.refs.nfeNumber || '');
    setEditDue(selectedItem.refs.dueNumber || '');
    setEditBl(selectedItem.refs.blNumber || '');
    setEditBooking(selectedItem.refs.bookingNumber || '');
    setEditNotes(selectedItem.file.notes || '');

    let cancelled = false;
    setIsLoadingPreview(true);
    void resolveFileDataUrl(selectedItem.file, selectedItem.process.id)
      .then((url) => {
        if (!cancelled) {
          setPreviewDataUrl(url);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingPreview(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedItem?.process.id, selectedItem?.file.id, selectedItem?.file.blobId]);

  // Version history for the currently selected item
  const selectedVersionHistory = useMemo(() => {
    if (!selectedItem) return [];
    const target = selectedItem.file;
    const groupId = target.versionGroupId || `vg-${target.id}`;
    const list = (selectedItem.process.arquivos || []).filter(
      (f) =>
        (f.versionGroupId || `vg-${f.id}`) === groupId ||
        f.id === target.id ||
        f.id === target.replacesFileId ||
        f.id === target.replacedByFileId
    );
    return [...list].sort((a, b) => (b.versionNumber || 1) - (a.versionNumber || 1));
  }, [selectedItem]);

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const targetProcId =
      activeProcess?.id || uploadProcessId || processes[0]?.id;
    if (!targetProcId) return;

    setErrorMsg(null);
    setFeedback(null);
    const todayIso = getOperationalTodayIso();
    let added = 0;

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      if (file.size > 12 * 1024 * 1024) {
        setErrorMsg(`O arquivo "${file.name}" excede o limite de 12 MB.`);
        continue;
      }

      try {
        const dataUrl = await readFileAsDataUrl(file);
        const blobId = `blob-${targetProcId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        await saveFileBlob(blobId, dataUrl, targetProcId);
        const id = `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

        const record: ProcessFileRecord = {
          id,
          category: uploadCategory,
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          sizeLabel: formatBytesLabel(file.size),
          uploadedAt: formatOperationalDateTimeBR(),
          uploadedAtIso: todayIso,
          uploadedBy: activeUserName,
          docType: uploadDocType,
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

        onAddFile(targetProcId, record);
        setSelectedFileKey(`${targetProcId}::${id}`);
        added++;
      } catch (err: any) {
        setErrorMsg(err?.message || `Erro ao anexar "${file.name}".`);
      }
    }

    if (added > 0) {
      setFeedback(`${added} documento(s) anexado(s) ao processo ${targetProcId}.`);
      setUploadNfe('');
      setUploadDue('');
      setUploadBl('');
      setUploadNotes('');
      setShowUploadPanel(false);
    }
  };

  const handleReplaceVersion = async (fileList: FileList | null) => {
    const target = replaceTargetRef.current;
    replaceTargetRef.current = null;
    if (!target || !fileList || fileList.length === 0 || !onReplaceFileVersion) return;

    const file = fileList[0];
    if (file.size > 12 * 1024 * 1024) {
      setErrorMsg(`O arquivo "${file.name}" excede o limite de 12 MB.`);
      return;
    }

    const proc = processes.find((p) => p.id === target.processId);
    const original = proc?.arquivos?.find((f) => f.id === target.fileId);
    if (!proc || !original) return;

    try {
      const dataUrl = await readFileAsDataUrl(file);
      const blobId = `blob-${proc.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      await saveFileBlob(blobId, dataUrl, proc.id);
      const todayIso = getOperationalTodayIso();
      const newId = `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      const nextRecord: ProcessFileRecord = {
        id: newId,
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

      onReplaceFileVersion(proc.id, original.id, nextRecord);
      setSelectedFileKey(`${proc.id}::${newId}`);
      setFeedback(
        `Nova versão de "${file.name}" enviada em ${proc.id}; versão anterior marcada como substituída.`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao enviar nova versão.');
    }
  };

  const handleDownloadDossier = async (proc: ExportProcess) => {
    setIsZippingProcessId(proc.id);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const res = await downloadProcessDossierZip(proc, { includeSuperseded: true });
      setFeedback(
        `Dossiê "${res.fileName}" baixado com ${res.totalFiles} arquivo(s) separados por categoria.`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao gerar Dossiê da Exportação (ZIP).');
    } finally {
      setIsZippingProcessId(null);
    }
  };

  const handleSaveSelectedMetadata = () => {
    if (!selectedItem || !onUpdateFile) return;
    onUpdateFile(selectedItem.process.id, selectedItem.file.id, {
      nfeNumber: editNfe.trim() || undefined,
      dueNumber: editDue.trim() || undefined,
      blNumber: editBl.trim() || undefined,
      bookingNumber: editBooking.trim() || undefined,
      notes: editNotes.trim() || undefined,
    });
    setFeedback(`Metadados de "${selectedItem.file.name}" salvos.`);
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    categoryFilter !== 'ALL' ||
    docTypeFilter !== 'ALL' ||
    approvalFilter !== 'ALL' ||
    Boolean(dateFrom) ||
    Boolean(dateTo) ||
    versionScope !== 'ACTIVE' ||
    vaultTab !== 'ALL';

  const clearAllFilters = () => {
    setSearchQuery('');
    setCategoryFilter('ALL');
    setDocTypeFilter('ALL');
    setApprovalFilter('ALL');
    setDateFrom('');
    setDateTo('');
    setVersionScope('ACTIVE');
    setVaultTab('ALL');
  };

  const renderPreviewBody = (
    item: FlatFileItem,
    dataUrl: string | null,
    heightClass: string
  ) => {
    if (isLoadingPreview) {
      return (
        <div className={`${heightClass} flex items-center justify-center bg-zinc-900/50 rounded-xl border border-zinc-800 text-xs text-zinc-400`}>
          Carregando pré-visualização...
        </div>
      );
    }

    if (!dataUrl) {
      return (
        <div className={`${heightClass} p-6 flex flex-col items-center justify-center text-center bg-zinc-900/40 rounded-xl border border-dashed border-zinc-800 space-y-3`}>
          <FileText className="w-10 h-10 text-zinc-600" />
          <div className="space-y-1 max-w-sm">
            <p className="text-sm font-bold text-zinc-200">
              Documento registrado sem arquivo binário anexado
            </p>
            <p className="text-xs text-zinc-400">
              Este item pertence aos metadados iniciais ou foi importado sem PDF/XML. Envie o arquivo real para habilitar a pré-visualização inline e inclusão no Dossiê ZIP.
            </p>
          </div>
          {onReplaceFileVersion && !item.file.isSuperseded && (
            <button
              type="button"
              onClick={() => {
                replaceTargetRef.current = {
                  processId: item.process.id,
                  fileId: item.file.id,
                };
                replaceInputRef.current?.click();
              }}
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
      item.file.mimeType.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif)$/i.test(lower);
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
        <div className={`${heightClass} bg-zinc-900 rounded-xl border border-zinc-800 p-4 flex items-center justify-center overflow-auto`}>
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
        <pre className={`${heightClass} p-4 rounded-xl bg-black border border-zinc-800 text-zinc-200 text-xs font-mono overflow-auto whitespace-pre-wrap`}>
          {decodeDataUrlAsText(dataUrl) || 'Conteúdo textual indisponível.'}
        </pre>
      );
    }

    return (
      <div className={`${heightClass} p-6 flex flex-col items-center justify-center text-center bg-zinc-900/40 rounded-xl border border-zinc-800 space-y-3`}>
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

  return (
    <div className="space-y-5 animate-fadeIn pb-16">
      <input
        ref={replaceInputRef}
        type="file"
        onChange={(e) => {
          void handleReplaceVersion(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={uploadInputRef}
        type="file"
        multiple
        onChange={(e) => {
          void handleUploadFiles(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Top Search & Facet Filter Vault Bar */}
      <div className="bg-zinc-950 p-5 rounded-2xl border border-zinc-800 shadow-md space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
              <FolderSearch className="w-5 h-5 text-yellow-400" />
              <span>Central de Documentos &amp; Dossiês</span>
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Repositório unificado com pesquisa por NF-e, DU-E, BL e Booking, pré-visualização de PDF, controle de versões e pacote ZIP por processo.
            </p>
          </div>

          <div className="text-xs text-zinc-400 shrink-0 tabular-nums">
            <span className="font-black text-yellow-400 text-base">{totalActiveCount}</span> vigentes
            {totalSupersededCount > 0 && (
              <>
                <span className="mx-1.5 text-zinc-600">·</span>
                <span className="font-bold text-zinc-300">{totalSupersededCount}</span> substituídos
              </>
            )}
            <span className="mx-1.5 text-zinc-600">·</span>
            <span className="font-bold text-white">{processes.length}</span> processos
          </div>
        </div>

        {/* Main Search + Facets */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-yellow-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar processo, cliente, arquivo, NF-e, DU-E, BL, Booking ou autor..."
              className="w-full pl-10 pr-4 py-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-xs font-semibold text-white placeholder:text-zinc-500 focus:bg-black focus:border-yellow-400 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as FileCategory | 'ALL')}
              className="w-full px-3 py-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-xs font-bold text-white focus:border-yellow-400 focus:outline-none cursor-pointer"
            >
              <option value="ALL">Todas Categorias</option>
              {FILE_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={docTypeFilter}
              onChange={(e) => setDocTypeFilter(e.target.value)}
              className="w-full px-3 py-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-xs font-bold text-white focus:border-yellow-400 focus:outline-none cursor-pointer"
            >
              <option value="ALL">Todos os Tipos de Documento</option>
              {DOCUMENT_TYPES.map((dt) => (
                <option key={dt} value={dt}>
                  {dt}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={approvalFilter}
              onChange={(e) => setApprovalFilter(e.target.value as FileApprovalStatus | 'ALL')}
              className="w-full px-3 py-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-xs font-bold text-white focus:border-yellow-400 focus:outline-none cursor-pointer"
            >
              <option value="ALL">Qualquer Aprovação</option>
              <option value="PENDENTE">Pendente</option>
              <option value="EM_ANALISE">Em Análise</option>
              <option value="APROVADO">Aprovado</option>
              <option value="REJEITADO">Rejeitado</option>
            </select>
          </div>
        </div>

        {/* Second Filter Row: Upload Date Range + Version Scope + Reset */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-800/80 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-zinc-400">Inclusão de:</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-zinc-200 focus:border-yellow-400 focus:outline-none"
              />
              <span className="text-[11px] font-bold text-zinc-400">até:</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-zinc-200 focus:border-yellow-400 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-zinc-400">Versões:</span>
              <select
                value={versionScope}
                onChange={(e) => setVersionScope(e.target.value as 'ACTIVE' | 'ALL' | 'SUPERSEDED')}
                className="px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-bold text-zinc-200 focus:border-yellow-400 focus:outline-none cursor-pointer"
              >
                <option value="ACTIVE">Somente Vigentes</option>
                <option value="ALL">Incluir Substituídos</option>
                <option value="SUPERSEDED">Somente Substituídos</option>
              </select>
            </div>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-bold text-zinc-200 hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Limpar filtros</span>
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-700/60 text-emerald-300 text-xs font-bold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-emerald-300/80 hover:text-emerald-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-700/60 text-rose-300 text-xs font-bold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-300/80 hover:text-rose-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Explorer Layout: Left Process Rail + Right Split-Pane Vault */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Process Selector */}
        <div className="lg:col-span-3 bg-zinc-950 rounded-2xl border border-zinc-800 overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
            <span className="text-xs font-black text-white uppercase tracking-wider">
              Processos ({matchedProcesses.length})
            </span>
          </div>

          <div className="divide-y divide-zinc-800/80 max-h-[760px] overflow-y-auto">
            {/* Global "All Processes" Option */}
            <button
              type="button"
              onClick={() => setSelectedProcessId('ALL')}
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
                      onClick={() => {
                        setSelectedProcessId(proc.id);
                        setUploadProcessId(proc.id);
                        setUploadBooking(proc.booking || '');
                      }}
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
                      onClick={() => void handleDownloadDossier(proc)}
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

        {/* Right Area: Active Process Bar + Split-Pane M-Files Explorer */}
        <div className="lg:col-span-9 space-y-4">
          {/* Active Process Dossier Action Bar */}
          <div className="bg-zinc-950 px-5 py-3.5 rounded-2xl border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {activeProcess ? (
              <div className="text-xs text-zinc-300 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-black text-yellow-400 text-sm">
                    {activeProcess.id}
                  </span>
                  <strong className="text-white text-sm truncate">{activeProcess.cliente}</strong>
                  <span className="text-zinc-500">·</span>
                  <span>{activeProcess.pais || activeProcess.paisDestino}</span>
                  {activeProcess.booking && (
                    <>
                      <span className="text-zinc-500">·</span>
                      <span className="font-mono text-zinc-200">
                        Booking: {activeProcess.booking}
                      </span>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="text-xs text-zinc-300">
                <strong className="text-white text-sm">Visão Global de Documentos</strong>
                <span className="mx-2 text-zinc-600">·</span>
                <span>Selecione um processo à esquerda para baixar seu Dossiê ZIP completo.</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (activeProcess) {
                    setUploadProcessId(activeProcess.id);
                    setUploadBooking(activeProcess.booking || '');
                  }
                  setShowUploadPanel((prev) => !prev);
                }}
                className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 text-yellow-400" />
                <span>Anexar Documento</span>
              </button>

              {activeProcess && (
                <>
                  <button
                    type="button"
                    disabled={isZippingProcessId === activeProcess.id}
                    onClick={() => void handleDownloadDossier(activeProcess)}
                    className="px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 disabled:opacity-60 text-black font-black text-xs inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <FolderArchive className="w-4 h-4" />
                    <span>
                      {isZippingProcessId === activeProcess.id
                        ? 'Gerando ZIP...'
                        : 'Dossiê da Exportação (ZIP)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onViewProcess(activeProcess.id)}
                    className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-bold text-zinc-200 hover:text-yellow-400 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <span>Abrir Processo</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Expandable Upload Panel */}
          {showUploadPanel && (
            <div className="bg-zinc-950 p-5 rounded-2xl border border-yellow-400/50 space-y-3 animate-fadeIn">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-wider text-yellow-400">
                  Novo Documento para {activeProcess?.id || uploadProcessId}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowUploadPanel(false)}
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
                      onChange={(e) => setUploadProcessId(e.target.value)}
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
                    onChange={(e) => setUploadCategory(e.target.value as FileCategory)}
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
                    onChange={(e) => setUploadDocType(e.target.value)}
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
                    onChange={(e) => setUploadApproval(e.target.value as FileApprovalStatus)}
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
                    onChange={(e) => setUploadExpiresAt(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs font-bold text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <input
                  type="text"
                  value={uploadNfe}
                  onChange={(e) => setUploadNfe(e.target.value)}
                  placeholder="Nº NF-e"
                  className="px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-white placeholder:text-zinc-500"
                />
                <input
                  type="text"
                  value={uploadDue}
                  onChange={(e) => setUploadDue(e.target.value)}
                  placeholder="Nº DU-E"
                  className="px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-white placeholder:text-zinc-500"
                />
                <input
                  type="text"
                  value={uploadBl}
                  onChange={(e) => setUploadBl(e.target.value)}
                  placeholder="Nº BL / AWB"
                  className="px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-white placeholder:text-zinc-500"
                />
                <input
                  type="text"
                  value={uploadBooking}
                  onChange={(e) => setUploadBooking(e.target.value)}
                  placeholder="Nº Booking"
                  className="px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-white placeholder:text-zinc-500"
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={uploadNotes}
                  onChange={(e) => setUploadNotes(e.target.value)}
                  placeholder="Observações..."
                  className="flex-1 px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-white placeholder:text-zinc-500"
                />
                <button
                  type="button"
                  onClick={() => uploadInputRef.current?.click()}
                  className="px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-4 h-4" />
                  <span>Selecionar Arquivo(s)</span>
                </button>
              </div>
            </div>
          )}

          {/* M-Files Inspired Vault Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(
              [
                { id: 'ALL', label: 'Todos Vigentes', count: quickTabCounts.ALL },
                { id: 'RECENT', label: 'Recentes', count: quickTabCounts.RECENT },
                { id: 'PENDING', label: 'Pendentes Aprovação', count: quickTabCounts.PENDING },
                { id: 'EXPIRING', label: 'Validade Crítica', count: quickTabCounts.EXPIRING },
                { id: 'SUPERSEDED', label: 'Substituídos', count: quickTabCounts.SUPERSEDED },
              ] as const
            ).map((tab) => {
              const active = vaultTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setVaultTab(tab.id)}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold whitespace-nowrap transition-colors cursor-pointer inline-flex items-center gap-2 ${
                    active
                      ? 'bg-yellow-400 text-black border-yellow-400 font-black'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono text-[11px] tabular-nums opacity-80">
                    ({tab.count})
                  </span>
                </button>
              );
            })}
          </div>

          {/* M-Files Split-Pane Workspace: Document List (Left) + Preview & Metadata Inspector (Right) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
            {/* Document List Pane */}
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
                    const { process: proc, file, docType, approvalStatus, uploadedIso, refs, validity } = item;
                    const key = `${proc.id}::${file.id}`;
                    const isSelected =
                      selectedItem &&
                      `${selectedItem.process.id}::${selectedItem.file.id}` === key;
                    const Icon = getFileIcon(file.mimeType, file.name);
                    const catLabel =
                      FILE_CATEGORIES.find((c) => c.id === file.category)?.label || file.category;
                    const apprMeta = APPROVAL_STATUS_META[approvalStatus];

                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSelectedFileKey(key)}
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

            {/* Right Inspector Pane: Live Preview + Metadata & Versioning */}
            <div className="xl:col-span-6 bg-zinc-950 rounded-2xl border border-zinc-800 overflow-hidden flex flex-col">
              {selectedItem ? (
                <>
                  {/* Inspector Header & Tabs */}
                  <div className="px-4 py-3 border-b border-zinc-800 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-black text-white truncate">
                            {selectedItem.file.name}
                          </h3>
                          <span className="font-mono text-[11px] font-black text-yellow-400 shrink-0 tabular-nums">
                            v{selectedItem.file.versionNumber || 1}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                          {selectedItem.process.id} · {selectedItem.process.cliente} ·{' '}
                          {selectedItem.file.sizeLabel}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setIsFullscreenPreview(true)}
                          title="Expandir pré-visualização"
                          className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-yellow-400 cursor-pointer"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void downloadProcessFile(selectedItem.file, selectedItem.process.id)
                          }
                          title="Baixar arquivo"
                          className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-emerald-400 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onDeleteFile(selectedItem.process.id, selectedItem.file.id)
                          }
                          title="Remover documento"
                          className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center bg-zinc-900 p-1 rounded-xl border border-zinc-800">
                        <button
                          type="button"
                          onClick={() => setInspectorTab('preview')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            inspectorTab === 'preview'
                              ? 'bg-yellow-400 text-black font-black'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Pré-visualização</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setInspectorTab('metadata')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            inspectorTab === 'metadata'
                              ? 'bg-yellow-400 text-black font-black'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          <History className="w-3.5 h-3.5" />
                          <span>Metadados &amp; Versões ({selectedVersionHistory.length})</span>
                        </button>
                      </div>

                      {onReplaceFileVersion && !selectedItem.file.isSuperseded && (
                        <button
                          type="button"
                          onClick={() => {
                            replaceTargetRef.current = {
                              processId: selectedItem.process.id,
                              fileId: selectedItem.file.id,
                            };
                            replaceInputRef.current?.click();
                          }}
                          className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-sky-300 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Nova Versão</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Inspector Body */}
                  <div className="p-4 flex-1 overflow-y-auto max-h-[590px]">
                    {inspectorTab === 'preview' ? (
                      renderPreviewBody(selectedItem, previewDataUrl, 'h-[520px]')
                    ) : (
                      <div className="space-y-4 text-xs">
                        {/* Superseded Banner */}
                        {selectedItem.file.isSuperseded && (
                          <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-rose-200 font-semibold">
                            Documento marcado como <strong>Substituído</strong>
                            {selectedItem.file.replacedBy
                              ? ` por ${selectedItem.file.replacedBy}`
                              : ''}
                            {selectedItem.file.replacedAt
                              ? ` em ${selectedItem.file.replacedAt}`
                              : ''}
                            .
                          </div>
                        )}

                        {/* Approval Workflow */}
                        <div className="space-y-1.5">
                          <label className="block text-[10px] font-black uppercase tracking-wider text-zinc-400">
                            Status de Aprovação
                          </label>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                            {(
                              ['PENDENTE', 'EM_ANALISE', 'APROVADO', 'REJEITADO'] as FileApprovalStatus[]
                            ).map((st) => {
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
                            })}
                          </div>
                          {selectedItem.file.approvedBy && (
                            <p className="text-[11px] text-zinc-400">
                              Última decisão por <strong className="text-zinc-200">{selectedItem.file.approvedBy}</strong>
                              {selectedItem.file.approvedAt
                                ? ` em ${formatIsoToBR(selectedItem.file.approvedAt)}`
                                : ''}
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
                              {selectedItem.file.uploadedAt ||
                                formatIsoToBR(selectedItem.uploadedIso)}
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

                        {/* Reference Numbers (NF-e, DU-E, BL, Booking) + Notes */}
                        <div className="space-y-2.5 p-3 rounded-xl bg-zinc-900/50 border border-zinc-800">
                          <span className="block text-[10px] font-black uppercase tracking-wider text-zinc-400">
                            Referências Aduaneiras &amp; Logísticas
                          </span>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[10px] text-zinc-400 mb-0.5">
                                Nº NF-e
                              </label>
                              <input
                                type="text"
                                value={editNfe}
                                onChange={(e) => setEditNfe(e.target.value)}
                                className="w-full px-2.5 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-zinc-400 mb-0.5">
                                Nº DU-E
                              </label>
                              <input
                                type="text"
                                value={editDue}
                                onChange={(e) => setEditDue(e.target.value)}
                                className="w-full px-2.5 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-zinc-400 mb-0.5">
                                Nº BL / AWB
                              </label>
                              <input
                                type="text"
                                value={editBl}
                                onChange={(e) => setEditBl(e.target.value)}
                                className="w-full px-2.5 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-zinc-400 mb-0.5">
                                Nº Booking
                              </label>
                              <input
                                type="text"
                                value={editBooking}
                                onChange={(e) => setEditBooking(e.target.value)}
                                className="w-full px-2.5 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-white"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-[10px] text-zinc-400 mb-0.5">
                              Observações
                            </label>
                            <input
                              type="text"
                              value={editNotes}
                              onChange={(e) => setEditNotes(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-white"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={handleSaveSelectedMetadata}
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
                                onClick={() =>
                                  setSelectedFileKey(`${selectedItem.process.id}::${ver.id}`)
                                }
                                role="button"
                                tabIndex={0}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    setSelectedFileKey(`${selectedItem.process.id}::${ver.id}`);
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
                                    <span className="font-bold text-white truncate">
                                      {ver.name}
                                    </span>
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
                    )}
                  </div>
                </>
              ) : (
                <div className="flex-1 p-10 flex flex-col items-center justify-center text-center text-xs text-zinc-400 space-y-2 min-h-[420px]">
                  <FileText className="w-10 h-10 text-zinc-700" />
                  <p className="font-bold text-zinc-300">
                    Nenhum documento selecionado
                  </p>
                  <p className="text-zinc-500">
                    Escolha um item na lista ao lado para abrir sua pré-visualização, aprovar, definir validade ou enviar nova versão.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Fullscreen Preview Modal */}
      <Modal
        isOpen={isFullscreenPreview && Boolean(selectedItem)}
        onClose={() => setIsFullscreenPreview(false)}
        title={selectedItem?.file.name || 'Pré-visualização'}
        subtitle={
          selectedItem
            ? `${selectedItem.process.id} · ${selectedItem.docType} · v${
                selectedItem.file.versionNumber || 1
              } · Anexado por ${selectedItem.file.uploadedBy}`
            : ''
        }
        maxWidth="max-w-5xl"
      >
        {selectedItem && renderPreviewBody(selectedItem, previewDataUrl, 'h-[640px]')}
      </Modal>
    </div>
  );
};
