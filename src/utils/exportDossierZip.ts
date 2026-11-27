import JSZip from 'jszip';
import {
  DOCUMENT_TYPES,
  ExportProcess,
  FILE_CATEGORIES,
  FileApprovalStatus,
  FileCategory,
  ProcessFileRecord,
} from '../types/exportProcess';
import { resolveFileDataUrl, resolveProformaDataUrl } from '../data/storage/FileBlobStore';
import { getLocalTodayIso } from '../domain/usecases/exportUseCases';
import { diffOperationalCalendarDays, formatOperationalDateTimeBR } from './dateUtils';

export const CATEGORY_FOLDER_NAMES: Record<FileCategory, string> = {
  COMERCIAL: '01_Comercial',
  DOCUMENTACAO: '02_Documentacao',
  FISCAL: '03_Fiscal',
  ADUANEIRO: '04_Aduaneiro',
  LOGISTICA: '05_Logistica',
  CERTIFICADOS: '06_Certificados',
  FINANCEIRO: '07_Financeiro',
  OUTROS: '08_Outros',
};

export const APPROVAL_STATUS_META: Record<
  FileApprovalStatus,
  { label: string; badgeDark: string; dotColor: string }
> = {
  PENDENTE: {
    label: 'Pendente',
    badgeDark: 'text-amber-300 bg-amber-950/60 border-amber-500/40',
    dotColor: 'bg-amber-400',
  },
  EM_ANALISE: {
    label: 'Em Análise',
    badgeDark: 'text-sky-300 bg-sky-950/60 border-sky-500/40',
    dotColor: 'bg-sky-400',
  },
  APROVADO: {
    label: 'Aprovado',
    badgeDark: 'text-emerald-300 bg-emerald-950/60 border-emerald-500/40',
    dotColor: 'bg-emerald-400',
  },
  REJEITADO: {
    label: 'Rejeitado',
    badgeDark: 'text-rose-300 bg-rose-950/60 border-rose-500/40',
    dotColor: 'bg-rose-500',
  },
};

export function inferDocType(name: string, notes?: string, category?: FileCategory): string {
  const hay = `${name} ${notes || ''}`.toLowerCase();
  if (hay.includes('proforma')) return 'Proforma Invoice';
  if (hay.includes('commercial invoice') || hay.includes('invoice')) return 'Commercial Invoice';
  if (hay.includes('packing')) return 'Packing List';
  if (hay.includes('nf-e') || hay.includes('nfe') || hay.includes('danfe') || hay.endsWith('.xml')) {
    return 'NF-e / DANFE / XML';
  }
  if (hay.includes('du-e') || hay.includes('due')) return 'DU-E';
  if (hay.includes('lpco')) return 'LPCO';
  if (hay.includes('booking')) return 'Booking';
  if (hay.includes('bill of lading') || hay.includes('b/l') || /\bbl[_\-\s]/.test(hay)) {
    return 'Bill of Lading (B/L)';
  }
  if (hay.includes('awb')) return 'AWB';
  if (hay.includes('crt') || hay.includes('mic')) return 'CRT / MIC-DTA';
  if (hay.includes('origem')) return 'Certificado de Origem';
  if (
    hay.includes('certificado') ||
    hay.includes('halal') ||
    hay.includes('laudo') ||
    hay.includes('sgs') ||
    hay.includes('fitossan') ||
    hay.includes('sanit')
  ) {
    return 'Certificado Sanitário / Laudo';
  }
  if (hay.includes('contrato') || hay.includes('pedido') || hay.includes('ordem')) {
    return 'Contrato / Pedido';
  }
  if (hay.includes('cambio') || hay.includes('câmbio') || hay.includes('swift') || hay.includes('comprovante')) {
    return 'Comprovante / Câmbio / SWIFT';
  }
  if (category === 'FISCAL') return 'NF-e / DANFE / XML';
  if (category === 'ADUANEIRO') return 'DU-E';
  if (category === 'LOGISTICA') return 'Bill of Lading (B/L)';
  if (category === 'CERTIFICADOS') return 'Certificado Sanitário / Laudo';
  if (category === 'FINANCEIRO') return 'Comprovante / Câmbio / SWIFT';
  if (category === 'COMERCIAL') return 'Proforma Invoice';
  if (category === 'DOCUMENTACAO') return 'Commercial Invoice';
  return DOCUMENT_TYPES[DOCUMENT_TYPES.length - 1];
}

export function resolveFileDocType(file: ProcessFileRecord): string {
  return file.docType || inferDocType(file.name, file.notes, file.category);
}

export function normalizeUploadedIso(uploadedAt?: string, uploadedAtIso?: string): string {
  if (uploadedAtIso && /^\d{4}-\d{2}-\d{2}$/.test(uploadedAtIso)) {
    return uploadedAtIso;
  }
  if (!uploadedAt) return '';
  const isoMatch = uploadedAt.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  const brMatch = uploadedAt.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (brMatch) return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
  return '';
}

export function resolveFileApprovalStatus(file: ProcessFileRecord): FileApprovalStatus {
  if (file.approvalStatus) return file.approvalStatus;
  const hay = `${file.notes || ''} ${file.name}`.toUpperCase();
  if (hay.includes('REJEITADO')) return 'REJEITADO';
  if (hay.includes('APROVADO') || hay.includes('EMITIDO')) return 'APROVADO';
  if (hay.includes('EM_ANALISE') || hay.includes('ANÁLISE')) return 'EM_ANALISE';
  return 'PENDENTE';
}

export function extractReferenceNumbers(
  file: ProcessFileRecord,
  process?: ExportProcess
): {
  nfeNumber: string;
  dueNumber: string;
  blNumber: string;
  bookingNumber: string;
} {
  const text = `${file.name} ${file.notes || ''}`;
  let nfeNumber = file.nfeNumber || '';
  let dueNumber = file.dueNumber || '';
  let blNumber = file.blNumber || '';
  let bookingNumber = file.bookingNumber || '';

  if (!dueNumber) {
    const dueMatch = text.match(/(?:DUE|DU-E)[_\-\s:#]*([A-Z0-9]{6,})/i);
    if (dueMatch) dueNumber = dueMatch[1];
  }
  if (!nfeNumber) {
    const nfeMatch = text.match(/(?:NFE|NF-E|DANFE)[_\-\s:#]*([0-9]{4,})/i);
    if (nfeMatch) nfeNumber = nfeMatch[1];
  }
  if (!blNumber) {
    const blMatch = text.match(/(?:BL|B\/L|AWB)[_\-\s:#]*([A-Z0-9_-]{5,})/i);
    if (blMatch) blNumber = blMatch[1];
  }
  if (!bookingNumber) {
    const bkgMatch = text.match(/(?:BOOKING|BKG)[_\-\s:#]*([A-Z0-9-]{4,})/i);
    if (bkgMatch) {
      bookingNumber = bkgMatch[1];
    } else if (
      process?.booking &&
      (file.category === 'LOGISTICA' || text.toLowerCase().includes('booking'))
    ) {
      bookingNumber = process.booking;
    }
  }

  return { nfeNumber, dueNumber, blNumber, bookingNumber };
}

export interface ValidityStatusInfo {
  state: 'NONE' | 'EXPIRED' | 'EXPIRING_SOON' | 'VALID';
  label: string;
  daysLeft?: number;
}

export function getFileValidityInfo(
  expiresAt?: string,
  todayStr: string = getLocalTodayIso()
): ValidityStatusInfo {
  if (!expiresAt || !/^\d{4}-\d{2}-\d{2}$/.test(expiresAt)) {
    return { state: 'NONE', label: 'Sem validade definida' };
  }
  const diffDays = diffOperationalCalendarDays(todayStr, expiresAt);

  if (diffDays < 0) {
    const abs = Math.abs(diffDays);
    return {
      state: 'EXPIRED',
      label: abs === 1 ? 'Vencido há 1 dia' : `Vencido há ${abs} dias`,
      daysLeft: diffDays,
    };
  }
  if (diffDays === 0) {
    return { state: 'EXPIRING_SOON', label: 'Vence hoje', daysLeft: 0 };
  }
  if (diffDays <= 15) {
    return {
      state: 'EXPIRING_SOON',
      label: diffDays === 1 ? 'Vence em 1 dia' : `Vence em ${diffDays} dias`,
      daysLeft: diffDays,
    };
  }
  return {
    state: 'VALID',
    label: `Válido (${diffDays}d restantes)`,
    daysLeft: diffDays,
  };
}

export function formatIsoToBR(iso?: string): string {
  if (!iso) return '—';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const header = dataUrl.slice(0, commaIdx);
    const body = dataUrl.slice(commaIdx + 1);
    if (header.includes(';base64')) {
      const binaryString = atob(body);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      return bytes;
    }
    const decoded = decodeURIComponent(body);
    return new TextEncoder().encode(decoded);
  } catch {
    return null;
  }
}

export function decodeDataUrlAsText(dataUrl: string): string | null {
  const bytes = dataUrlToUint8Array(dataUrl);
  if (!bytes) return null;
  try {
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  } catch {
    return null;
  }
}

function sanitizeFilename(name: string): string {
  return name.replace(/[<>:"/\\|?*]+/g, '_').trim() || 'documento';
}

function ensureUniquePath(usedPaths: Set<string>, folder: string, fileName: string): string {
  const safeName = sanitizeFilename(fileName);
  let candidate = `${folder}/${safeName}`;
  if (!usedPaths.has(candidate)) {
    usedPaths.add(candidate);
    return candidate;
  }
  const dotIdx = safeName.lastIndexOf('.');
  const base = dotIdx > 0 ? safeName.slice(0, dotIdx) : safeName;
  const ext = dotIdx > 0 ? safeName.slice(dotIdx) : '';
  let n = 2;
  while (usedPaths.has(`${folder}/${base}_(${n})${ext}`)) {
    n++;
  }
  candidate = `${folder}/${base}_(${n})${ext}`;
  usedPaths.add(candidate);
  return candidate;
}

export interface DossierZipSummary {
  fileName: string;
  totalFiles: number;
  binaryCount: number;
  metadataCount: number;
}

export async function downloadProcessDossierZip(
  process: ExportProcess,
  options?: { includeSuperseded?: boolean }
): Promise<DossierZipSummary> {
  const includeSuperseded = options?.includeSuperseded ?? true;
  const zip = new JSZip();
  const rootFolderName = `Dossie_${sanitizeFilename(process.id)}`;
  const root = zip.folder(rootFolderName) || zip;

  // Always create the 8 category folders so the dossier structure is consistent
  (Object.keys(CATEGORY_FOLDER_NAMES) as FileCategory[]).forEach((cat) => {
    root.folder(CATEGORY_FOLDER_NAMES[cat]);
  });

  const usedPaths = new Set<string>();
  const files = process.arquivos || [];
  let binaryCount = 0;
  let metadataCount = 0;
  const indexLines: string[] = [
    `DOSSIÊ DA EXPORTAÇÃO — ${process.id}`,
    `====================================================================`,
    `Cliente / Importador : ${process.cliente}`,
    `País de Destino      : ${process.pais || process.paisDestino || '—'}`,
    `Produto              : ${process.produto || '—'}`,
    `Modal / Incoterm     : ${process.modal} / ${process.incoterm}`,
    `Booking              : ${process.booking || '—'}`,
    `Responsável          : ${process.responsavel}`,
    `Status Atual         : ${process.status}`,
    `Gerado em            : ${formatOperationalDateTimeBR()}`,
    ``,
    `DOCUMENTOS INCLUÍDOS NO PACOTE`,
    `--------------------------------------------------------------------`,
  ];

  // Check if process.proforma exists and isn't already represented in arquivos
  const hasProformaInArquivos =
    Boolean(process.proforma) &&
    files.some(
      (f) =>
        f.name === process.proforma?.name ||
        f.id === `file-proforma-${process.id}`
    );

  if (process.proforma && !hasProformaInArquivos) {
    const proformaDataUrl = await resolveProformaDataUrl(process.proforma, process.id);
    const folder = CATEGORY_FOLDER_NAMES.COMERCIAL;
    if (proformaDataUrl) {
      const bytes = dataUrlToUint8Array(proformaDataUrl);
      if (bytes) {
        const path = ensureUniquePath(usedPaths, folder, process.proforma.name);
        root.file(path, bytes);
        binaryCount++;
        indexLines.push(
          `[COMERCIAL] ${process.proforma.name} | Proforma Invoice | Binário incluído`
        );
      }
    }
  }

  for (const file of files) {
    if (!includeSuperseded && file.isSuperseded) continue;

    const baseCategoryFolder = CATEGORY_FOLDER_NAMES[file.category] || CATEGORY_FOLDER_NAMES.OUTROS;
    const targetFolder = file.isSuperseded
      ? `${baseCategoryFolder}/_Versoes_Substituidas`
      : baseCategoryFolder;

    const versionSuffix = file.versionNumber ? `_v${file.versionNumber}` : '';
    const dotIdx = file.name.lastIndexOf('.');
    const versionedName =
      file.versionNumber && file.versionNumber > 1 && !file.name.includes(`_v${file.versionNumber}`)
        ? dotIdx > 0
          ? `${file.name.slice(0, dotIdx)}${versionSuffix}${file.name.slice(dotIdx)}`
          : `${file.name}${versionSuffix}`
        : file.name;

    const dataUrl = await resolveFileDataUrl(file, process.id);
    const bytes = dataUrl ? dataUrlToUint8Array(dataUrl) : null;

    const docType = resolveFileDocType(file);
    const approval = APPROVAL_STATUS_META[resolveFileApprovalStatus(file)].label;
    const refs = extractReferenceNumbers(file, process);
    const refParts = [
      refs.nfeNumber ? `NF-e: ${refs.nfeNumber}` : '',
      refs.dueNumber ? `DU-E: ${refs.dueNumber}` : '',
      refs.blNumber ? `BL: ${refs.blNumber}` : '',
      refs.bookingNumber ? `Booking: ${refs.bookingNumber}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    if (bytes) {
      const path = ensureUniquePath(usedPaths, targetFolder, versionedName);
      root.file(path, bytes);
      binaryCount++;
      indexLines.push(
        `[${file.category}] ${path} | Tipo: ${docType} | Versão: v${file.versionNumber || 1}${
          file.isSuperseded ? ' (SUBSTITUÍDO)' : ''
        } | Aprovação: ${approval} | Enviado por: ${file.uploadedBy || '—'} (${
          file.uploadedAt || '—'
        })${file.expiresAt ? ` | Validade: ${formatIsoToBR(file.expiresAt)}` : ''}${
          refParts ? ` | ${refParts}` : ''
        }`
      );
    } else {
      const stubName = `${sanitizeFilename(versionedName)}.METADADO.txt`;
      const path = ensureUniquePath(usedPaths, targetFolder, stubName);
      const stubContent = [
        `Registro documental sem arquivo binário anexado no armazenamento local.`,
        `Arquivo Original : ${file.name}`,
        `Categoria        : ${FILE_CATEGORIES.find((c) => c.id === file.category)?.label || file.category}`,
        `Tipo Documento   : ${docType}`,
        `Versão           : v${file.versionNumber || 1}${file.isSuperseded ? ' (SUBSTITUÍDO)' : ''}`,
        `Status Aprovação : ${approval}`,
        `Anexado por      : ${file.uploadedBy || '—'} em ${file.uploadedAt || '—'}`,
        `Validade         : ${file.expiresAt ? formatIsoToBR(file.expiresAt) : 'Sem validade'}`,
        refParts ? `Referências      : ${refParts}` : '',
        file.notes ? `Observações      : ${file.notes}` : '',
      ]
        .filter(Boolean)
        .join('\n');
      root.file(path, stubContent);
      metadataCount++;
      indexLines.push(
        `[${file.category}] ${path} (Somente metadado — pendente upload do binário) | Tipo: ${docType} | Aprovação: ${approval}`
      );
    }
  }

  root.file(`00_Indice_Dossie_${sanitizeFilename(process.id)}.txt`, indexLines.join('\n'));

  const blob = await zip.generateAsync({ type: 'blob' });
  const zipFileName = `Dossie_Exportacao_${sanitizeFilename(process.id)}.zip`;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = zipFileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 4000);

  return {
    fileName: zipFileName,
    totalFiles: binaryCount + metadataCount,
    binaryCount,
    metadataCount,
  };
}
