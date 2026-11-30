import type { Request } from 'express';

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarBg: string;
  avatarUrl?: string;
  passwordHash?: string;
  passwordSalt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarBg: string;
  avatarUrl?: string;
  hasPassword: boolean;
}

export interface UserDbRow {
  id: string;
  name: string;
  email: string;
  role: string;
  avatar_bg: string;
  avatar_url: string | null;
  password_hash: string | null;
  password_salt: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuthenticatedRequest extends Request {
  authUser?: StoredUser;
  authMethod?: 'bearer' | 'cookie';
}

export interface ServerProcessFileRecord {
  id?: string;
  blobId?: string;
  dataUrl?: string;
  name?: string;
  [key: string]: unknown;
}

export interface ServerProformaFile {
  name?: string;
  dataUrl?: string;
  blobId?: string;
  [key: string]: unknown;
}

export interface ServerTimelineEvent {
  id: string;
  timestamp: string;
  title: string;
  description: string;
  author: string;
  status: string;
  type: string;
}

export interface ServerProcessRecord {
  id: string;
  uuid?: string;
  status?: string;
  cliente?: string;
  responsavel?: string;
  abertura?: string;
  updatedAt?: string;
  atualizadoPor?: string;
  moeda?: string;
  valorFOB?: number;
  valorCIF?: number;
  frete?: number;
  seguro?: number;
  freteEstimado?: number;
  seguroEstimado?: number;
  valorCIFEstimado?: number;
  freteRealizado?: number;
  seguroRealizado?: number;
  valorCIFRealizado?: number;
  arquivos?: ServerProcessFileRecord[];
  proforma?: ServerProformaFile;
  timeline?: ServerTimelineEvent[];
  deletedAt?: string;
  deletedBy?: string;
  portalToken?: string;
  [key: string]: unknown;
}

export interface ServerImporterRecord {
  id: string;
  codigoSenior?: string;
  cliente?: string;
  [key: string]: unknown;
}

export interface ServerChecklistTemplateRecord {
  id: string;
  name?: string;
  modal?: string | null;
  isModule?: boolean;
  updatedAt?: string;
  [key: string]: unknown;
}

export type ServerMasterData = Record<string, unknown>;

export interface AuditChangeEntry {
  field: string;
  label: string;
  before: string;
  after: string;
}

export interface AuditLogEntry {
  id: number;
  timestamp: string;
  actorId?: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  details?: unknown;
}

export interface BackupFileEntry {
  name: string;
  sizeBytes: number;
  createdAt: string;
  kind: 'diario' | 'manual';
}

export interface HttpStatusError extends Error {
  statusCode?: number;
}
