export enum ProcessStatus {
  ABERTO = 'ABERTO',
  EM_ANALISE = 'EM_ANALISE',
  DOCUMENTACAO = 'DOCUMENTACAO',
  PRODUCAO = 'PRODUCAO',
  EMBARQUE = 'EMBARQUE',
  TRANSITO = 'TRANSITO',
  DESEMBARACO = 'DESEMBARACO',
  FINALIZADO = 'FINALIZADO',
  CANCELADO = 'CANCELADO',
}

export interface StatusConfig {
  key: ProcessStatus;
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  textColor: string;
  badgeBg: string;
  iconName: string;
  description: string;
}

export const STATUS_CONFIGS: Record<ProcessStatus, StatusConfig> = {
  [ProcessStatus.ABERTO]: {
    key: ProcessStatus.ABERTO,
    label: 'Aberto',
    color: '#3B82F6', // Blue
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-200',
    textColor: 'text-blue-700',
    badgeBg: 'bg-blue-100 text-blue-800',
    iconName: 'FolderPlus',
    description: 'Processo recém-criado aguardando análise inicial.',
  },
  [ProcessStatus.EM_ANALISE]: {
    key: ProcessStatus.EM_ANALISE,
    label: 'Em Análise',
    color: '#8B5CF6', // Purple
    bgColor: 'bg-purple-50',
    borderColor: 'border-purple-200',
    textColor: 'text-purple-700',
    badgeBg: 'bg-purple-100 text-purple-800',
    iconName: 'Search',
    description: 'Análise de crédito, viabilidade e compliance de exportação.',
  },
  [ProcessStatus.DOCUMENTACAO]: {
    key: ProcessStatus.DOCUMENTACAO,
    label: 'Documentação',
    color: '#F59E0B', // Amber
    bgColor: 'bg-amber-50',
    borderColor: 'border-amber-200',
    textColor: 'text-amber-700',
    badgeBg: 'bg-amber-100 text-amber-800',
    iconName: 'FileText',
    description: 'Emissão de Commercial Invoice, Packing List, Certificate & DU-E.',
  },
  [ProcessStatus.PRODUCAO]: {
    key: ProcessStatus.PRODUCAO,
    label: 'Produção',
    color: '#06B6D4', // Cyan
    bgColor: 'bg-cyan-50',
    borderColor: 'border-cyan-200',
    textColor: 'text-cyan-700',
    badgeBg: 'bg-cyan-100 text-cyan-800',
    iconName: 'Factory',
    description: 'Fabricação, embalagem e inspeção de qualidade dos produtos.',
  },
  [ProcessStatus.EMBARQUE]: {
    key: ProcessStatus.EMBARQUE,
    label: 'Pronto p/ Embarque',
    color: '#6366F1', // Indigo
    bgColor: 'bg-indigo-50',
    borderColor: 'border-indigo-200',
    textColor: 'text-indigo-700',
    badgeBg: 'bg-indigo-100 text-indigo-800',
    iconName: 'PackageCheck',
    description: 'Carga consolidada no recinto alfandegado aguardando parametrização.',
  },
  [ProcessStatus.TRANSITO]: {
    key: ProcessStatus.TRANSITO,
    label: 'Em Trânsito',
    color: '#1E40AF', // Dark Blue
    bgColor: 'bg-sky-50',
    borderColor: 'border-sky-200',
    textColor: 'text-sky-800',
    badgeBg: 'bg-sky-100 text-sky-900',
    iconName: 'Ship',
    description: 'Navio, aeronave ou veículo em deslocamento internacional para o destino.',
  },
  [ProcessStatus.DESEMBARACO]: {
    key: ProcessStatus.DESEMBARACO,
    label: 'Desembaraço',
    color: '#0D9488', // Teal
    bgColor: 'bg-teal-50',
    borderColor: 'border-teal-200',
    textColor: 'text-teal-700',
    badgeBg: 'bg-teal-100 text-teal-800',
    iconName: 'Building2',
    description: 'Trâmites alfandegários no porto/aeroporto de destino.',
  },
  [ProcessStatus.FINALIZADO]: {
    key: ProcessStatus.FINALIZADO,
    label: 'Finalizado',
    color: '#10B981', // Green
    bgColor: 'bg-emerald-50',
    borderColor: 'border-emerald-200',
    textColor: 'text-emerald-700',
    badgeBg: 'bg-emerald-100 text-emerald-800',
    iconName: 'CheckCircle2',
    description: 'Processo concluído com sucesso e mercadoria entregue.',
  },
  [ProcessStatus.CANCELADO]: {
    key: ProcessStatus.CANCELADO,
    label: 'Cancelado',
    color: '#EF4444', // Red
    bgColor: 'bg-rose-50',
    borderColor: 'border-rose-200',
    textColor: 'text-rose-700',
    badgeBg: 'bg-rose-100 text-rose-800',
    iconName: 'XCircle',
    description: 'Processo cancelado por razões comerciais ou operacionais.',
  },
};

export type Incoterm = 
  | 'EXW' 
  | 'FCA' 
  | 'CPT' 
  | 'CIP' 
  | 'DAP' 
  | 'DPU' 
  | 'DDP' 
  | 'FAS' 
  | 'FOB' 
  | 'CFR' 
  | 'CIF';

export type TransportModal = 'MARITIMO' | 'AERO' | 'RODOVIARIO' | 'FERROVIARIO' | 'MULTIMODAL';

export type Currency = 'USD' | 'EUR' | 'BRL';

export type DocumentStatus = 'PENDENTE' | 'EM_ANALISE' | 'EMITIDO' | 'APROVADO' | 'REJEITADO';

export interface DocumentItem {
  id: string;
  type: string; // Commercial Invoice, Packing List, Bill of Lading, DU-E, LPCO, Certificate of Origin, etc.
  name: string;
  status: DocumentStatus;
  date?: string;
  notes?: string;
  fileUrl?: string;
}

export interface TimelineEvent {
  id: string;
  timestamp: string;
  title: string;
  description: string;
  author: string;
  status: ProcessStatus;
  type:
    | 'STATUS_CHANGE'
    | 'DOCUMENT_UPLOAD'
    | 'NOTE'
    | 'LOGISTICS_UPDATE'
    | 'FINANCIAL_UPDATE'
    | 'CHECKLIST_UPDATE';
}

export interface FinancialHistoryEntry {
  id: string;
  timestamp: string;
  author: string;
  kind: 'INICIAL' | 'ESTIMADO' | 'REALIZADO';
  valorFOB: number;
  freteEstimado: number;
  seguroEstimado: number;
  valorCIFEstimado: number;
  freteRealizado?: number;
  seguroRealizado?: number;
  valorCIFRealizado?: number;
  frete: number;
  seguro: number;
  valorCIF: number;
  moeda: Currency;
  observacao?: string;
}

export interface Attachment {
  id: string;
  name: string;
  size: string;
  type: string;
  uploadDate: string;
  url?: string;
}

export interface ProformaFile {
  name: string;
  dataUrl: string;
  blobId?: string;
  size?: string;
  uploadedAt?: string;
  saved?: boolean;
}

// ==========================================
// CHECKLIST & PENDÊNCIAS
// ==========================================
export interface ChecklistItem {
  id: string;
  title: string;
  completed: boolean;
  responsavel?: string;
  prazo?: string; // YYYY-MM-DD
  categoria?: string;
  completedAt?: string;
  completedBy?: string;
}

export interface ChecklistTemplateItem {
  title: string;
  categoria?: string;
}

export interface ChecklistTemplate {
  id: string;
  name: string;
  description: string;
  modal?: TransportModal | 'ALL';
  isModule?: boolean;
  items: ChecklistTemplateItem[];
  updatedAt: string;
}

// ==========================================
// CENTRAL DE DOCUMENTOS / ARQUIVOS
// ==========================================
export type FileCategory =
  | 'COMERCIAL'
  | 'DOCUMENTACAO'
  | 'FISCAL'
  | 'ADUANEIRO'
  | 'LOGISTICA'
  | 'CERTIFICADOS'
  | 'FINANCEIRO'
  | 'OUTROS';

export interface FileCategoryMeta {
  id: FileCategory;
  label: string;
  examples: string;
  description: string;
}

export const FILE_CATEGORIES: FileCategoryMeta[] = [
  {
    id: 'COMERCIAL',
    label: 'Comercial',
    examples: 'Pedido, Proforma Invoice',
    description: 'Pedidos de venda, cotações e Proforma Invoices aprovadas.',
  },
  {
    id: 'DOCUMENTACAO',
    label: 'Documentação',
    examples: 'Commercial Invoice, Packing List',
    description: 'Documentos comerciais de embarque e romaneios de carga.',
  },
  {
    id: 'FISCAL',
    label: 'Fiscal',
    examples: 'NF-e, XML, DANFE',
    description: 'Notas fiscais eletrônicas de exportação, XMLs e DANFEs.',
  },
  {
    id: 'ADUANEIRO',
    label: 'Aduaneiro',
    examples: 'DU-E, LPCO',
    description: 'Declaração Única de Exportação, LPCO e registros Siscomex.',
  },
  {
    id: 'LOGISTICA',
    label: 'Logística',
    examples: 'Booking, BL, AWB, CRT',
    description: 'Reservas de praça, conhecimentos de embarque e manifestos.',
  },
  {
    id: 'CERTIFICADOS',
    label: 'Certificados',
    examples: 'Origem, qualidade e outros',
    description: 'Certificados de origem, fitossanitários, Halal e laudos.',
  },
  {
    id: 'FINANCEIRO',
    label: 'Financeiro',
    examples: 'Comprovantes e fechamento de câmbio',
    description: 'Contratos de câmbio, SWIFT, L/C e comprovantes bancários.',
  },
  {
    id: 'OUTROS',
    label: 'Outros',
    examples: 'E-mails e arquivos complementares',
    description: 'Trocas de e-mail, instruções, fotos de carga e avulsos.',
  },
];

export type FileApprovalStatus = 'PENDENTE' | 'EM_ANALISE' | 'APROVADO' | 'REJEITADO';

export const DOCUMENT_TYPES: string[] = [
  'Proforma Invoice',
  'Commercial Invoice',
  'Packing List',
  'NF-e / DANFE / XML',
  'DU-E',
  'LPCO',
  'Booking',
  'Bill of Lading (B/L)',
  'AWB',
  'CRT / MIC-DTA',
  'Certificado de Origem',
  'Certificado Sanitário / Laudo',
  'Contrato / Pedido',
  'Comprovante / Câmbio / SWIFT',
  'E-mail / Outros',
];

export interface ProcessFileRecord {
  id: string;
  category: FileCategory;
  name: string;
  mimeType: string;
  sizeBytes: number;
  sizeLabel: string;
  uploadedAt: string;
  uploadedAtIso?: string; // YYYY-MM-DD
  uploadedBy: string;
  docType?: string;
  nfeNumber?: string;
  dueNumber?: string;
  blNumber?: string;
  bookingNumber?: string;
  expiresAt?: string; // YYYY-MM-DD
  approvalStatus?: FileApprovalStatus;
  approvedBy?: string;
  approvedAt?: string;
  versionNumber?: number;
  versionGroupId?: string;
  isSuperseded?: boolean;
  replacesFileId?: string;
  replacedByFileId?: string;
  replacedAt?: string;
  replacedBy?: string;
  notes?: string;
  blobId?: string;
  dataUrl?: string;
}

export interface ExportProcess {
  id: string; // Format: EX-2026-001
  uuid: string;
  cliente: string;
  pais?: string;
  nomeContato?: string;
  numeroContato?: string;
  emailContato?: string;
  empresa: string;
  produto?: string;
  descricao?: string;
  proforma?: ProformaFile;
  paisDestino: string;
  portoOrigem: string;
  portoDestino: string;
  modal: TransportModal;
  incoterm: Incoterm;
  responsavel: string;
  criadoPor?: string;
  atualizadoPor?: string;
  status: ProcessStatus;
  quantidade?: number;
  peso: number; // in Kg
  volume?: number; // in m3
  valorFOB: number; // USD
  valorCIF: number; // USD (vigente: realizado se informado, senão estimado)
  frete?: number; // USD (vigente)
  seguro?: number; // USD (vigente)
  freteEstimado?: number;
  seguroEstimado?: number;
  valorCIFEstimado?: number;
  freteRealizado?: number;
  seguroRealizado?: number;
  valorCIFRealizado?: number;
  historicoFinanceiro?: FinancialHistoryEntry[];
  moeda: Currency;
  despachante: string;
  forwarder: string;
  transportadora?: string;
  abertura: string; // YYYY-MM-DD
  horaAbertura?: string; // HH:mm
  embarque: string; // YYYY-MM-DD (Deadline Draft)
  horaEmbarque?: string; // HH:mm
  previsao: string; // YYYY-MM-DD (Deadline Carga)
  horaPrevisao?: string; // HH:mm
  previsaoEmbarque?: string; // YYYY-MM-DD (Data prevista de embarque preservada)
  dataEmbarqueEfetiva?: string; // YYYY-MM-DD (Data efetiva/confirmada do embarque)
  horaEmbarqueEfetiva?: string; // HH:mm
  conclusao?: string; // YYYY-MM-DD
  cargas?: string;
  booking?: string;
  freeTime?: string;
  portoEmbarque?: string;
  dataProducao?: string; // YYYY-MM-DD
  deadlineDraft?: string; // YYYY-MM-DD
  deadlineCarga?: string; // YYYY-MM-DD
  dataAprovacao?: string; // YYYY-MM-DD
  dataInstrucao?: string; // YYYY-MM-DD
  equipamentoQtd?: string;
  equipamentoTamanho?: 'LCL' | '20' | '40' | '';
  equipamentoTipo?: 'DRY' | 'HC' | '';
  totalPrevistoM3?: string;
  observacoes: string;
  documentacao: DocumentItem[];
  timeline: TimelineEvent[];
  anexos: Attachment[];
  checklist?: ChecklistItem[];
  checklistTemplateId?: string;
  arquivos?: ProcessFileRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface ProcessFilter {
  cliente: string;
  pais: string;
  status: string; // 'ALL' or ProcessStatus
  incoterm: string; // 'ALL' or Incoterm
  responsavel: string;
  modal: string; // 'ALL' or TransportModal
  deadlineFilter?:
    | 'ALL'
    | 'COM_PRAZO'
    | 'ATRASADOS'
    | 'HOJE'
    | 'PROXIMOS_7D'
    | 'PROXIMOS_30D'
    | 'SEM_PRAZO';
  embarqueFrom?: string;
  embarqueTo?: string;
  pendencyFilter?: 'ALL' | 'COM_PENDENCIAS' | 'SEM_PENDENCIAS' | 'TAREFAS_ATRASADAS';
  onlyAlerts?: boolean;
  dateFrom: string;
  dateTo: string;
  search: string;
}

export type SortOption = 
  | 'prazo_proximo'
  | 'deadline_draft'
  | 'deadline_carga'
  | 'recente' 
  | 'antigo' 
  | 'maior_valor' 
  | 'menor_valor' 
  | 'cliente_az' 
  | 'cliente_za' 
  | 'status';

export interface KPIStats {
  totalProcessos: number;
  processosAtivos: number;
  concluidos: number;
  cancelados: number;
  emAtraso: number;
  valorFOBTotal: number;
  valorCIFTotal: number;
  freteTotal: number;
  seguroTotal: number;
  freteEstimadoTotal: number;
  seguroEstimadoTotal: number;
  valorCIFEstimadoTotal: number;
  freteRealizadoTotal: number;
  seguroRealizadoTotal: number;
  valorCIFRealizadoTotal: number;
  processosComRealizado: number;
  tempoMedioDias: number;
  clientesAtivos: number;
  paisesAtendidos: number;
  ticketMedioFOB: number;
  proporcaoModais: Record<TransportModal, number>;
  topClientes: { cliente: string; totalFOB: number; count: number }[];
  topPaises: { pais: string; totalFOB: number; count: number }[];
  monthlyTrends: { month: string; valueFOB: number; count: number }[];
}

export interface ValidationError {
  field: string;
  message: string;
}

export interface FormValidationResult {
  isValid: boolean;
  errors: Record<string, string>;
}
