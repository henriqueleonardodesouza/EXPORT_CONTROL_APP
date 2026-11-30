import {
  ExportProcess,
  FileApprovalStatus,
  ProcessFileRecord,
} from '../../../types/exportProcess';
import { getFileValidityInfo } from '../../../utils/exportDossierZip';
import {
  File,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
} from 'lucide-react';

export type VaultQuickTab = 'ALL' | 'RECENT' | 'PENDING' | 'EXPIRING' | 'SUPERSEDED';
export type InspectorTab = 'preview' | 'metadata';

export interface FlatFileItem {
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

export function getFileIcon(mime: string, name: string) {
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
