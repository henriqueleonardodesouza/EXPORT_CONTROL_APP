export enum ProcessStatus {
  ABERTO = 'ABERTO',
  EM_ANALISE = 'EM_ANALISE',
  PRODUCAO = 'PRODUCAO',
  DOCUMENTACAO = 'DOCUMENTACAO',
  DESEMBARACO_EXPORTACAO = 'DESEMBARACO_EXPORTACAO',
  EMBARQUE = 'EMBARQUE',
  TRANSITO = 'TRANSITO',
  DESEMBARACO = 'DESEMBARACO',
  ENTREGUE = 'ENTREGUE',
  AGUARDANDO_RECEBIMENTO = 'AGUARDANDO_RECEBIMENTO',
  FINALIZADO = 'FINALIZADO',
  CANCELADO = 'CANCELADO',
}

export const PIPELINE_STAGE_ORDER: ProcessStatus[] = [
  ProcessStatus.ABERTO,
  ProcessStatus.PRODUCAO,
  ProcessStatus.DOCUMENTACAO,
  ProcessStatus.DESEMBARACO_EXPORTACAO,
  ProcessStatus.EMBARQUE,
  ProcessStatus.TRANSITO,
  ProcessStatus.ENTREGUE,
  ProcessStatus.AGUARDANDO_RECEBIMENTO,
  ProcessStatus.FINALIZADO,
  ProcessStatus.CANCELADO,
];

export const ACTIVE_PIPELINE_STAGE_ORDER: ProcessStatus[] = [
  ProcessStatus.ABERTO,
  ProcessStatus.PRODUCAO,
  ProcessStatus.DOCUMENTACAO,
  ProcessStatus.DESEMBARACO_EXPORTACAO,
  ProcessStatus.EMBARQUE,
  ProcessStatus.TRANSITO,
  ProcessStatus.ENTREGUE,
  ProcessStatus.AGUARDANDO_RECEBIMENTO,
  ProcessStatus.FINALIZADO,
];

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
    description: 'Pedido confirmado e processo cadastrado aguardando início operacional.',
  },
  [ProcessStatus.EM_ANALISE]: {
    key: ProcessStatus.EM_ANALISE,
    label: 'Em Análise (Legado)',
    color: '#8B5CF6', // Purple
    bgColor: 'bg-purple-50',
    borderColor: 'border-purple-200',
    textColor: 'text-purple-700',
    badgeBg: 'bg-purple-100 text-purple-800',
    iconName: 'Search',
    description: 'Análise de crédito, viabilidade e compliance de exportação.',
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
    description: 'Fabricação, embalagem, inspeção e preparação dos volumes para faturamento.',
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
    description: 'Emissão de NF-e, Commercial Invoice, Packing List, Certificados e registro da DU-E.',
  },
  [ProcessStatus.DESEMBARACO_EXPORTACAO]: {
    key: ProcessStatus.DESEMBARACO_EXPORTACAO,
    label: 'Desembaraço Exportação',
    color: '#0F766E', // Deep Teal
    bgColor: 'bg-teal-50',
    borderColor: 'border-teal-200',
    textColor: 'text-teal-800',
    badgeBg: 'bg-teal-100 text-teal-900',
    iconName: 'ShieldCheck',
    description: 'Parametrização e liberação aduaneira da DU-E na Receita Federal (Canais Verde, Amarelo, Vermelho).',
  },
  [ProcessStatus.EMBARQUE]: {
    key: ProcessStatus.EMBARQUE,
    label: 'Embarcado',
    color: '#6366F1', // Indigo
    bgColor: 'bg-indigo-50',
    borderColor: 'border-indigo-200',
    textColor: 'text-indigo-700',
    badgeBg: 'bg-indigo-100 text-indigo-800',
    iconName: 'PackageCheck',
    description: 'Carga embarcada com BL/AWB emitido e saída confirmada do território nacional.',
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
    description: 'Navio, aeronave ou veículo em deslocamento internacional rumo ao destino.',
  },
  [ProcessStatus.DESEMBARACO]: {
    key: ProcessStatus.DESEMBARACO,
    label: 'Desembaraço Destino',
    color: '#0D9488', // Teal
    bgColor: 'bg-teal-50',
    borderColor: 'border-teal-200',
    textColor: 'text-teal-700',
    badgeBg: 'bg-teal-100 text-teal-800',
    iconName: 'Building2',
    description: 'Trâmites alfandegários no destino (aplicável a DAP / DPU / DDP).',
  },
  [ProcessStatus.ENTREGUE]: {
    key: ProcessStatus.ENTREGUE,
    label: 'Entregue',
    color: '#059669', // Emerald
    bgColor: 'bg-emerald-50',
    borderColor: 'border-emerald-200',
    textColor: 'text-emerald-700',
    badgeBg: 'bg-emerald-100 text-emerald-800',
    iconName: 'MapPinCheck',
    description: 'Mercadoria entregue no local ou porto acordado no Incoterm.',
  },
  [ProcessStatus.AGUARDANDO_RECEBIMENTO]: {
    key: ProcessStatus.AGUARDANDO_RECEBIMENTO,
    label: 'Aguard. Recebimento',
    color: '#D97706', // Amber Dark
    bgColor: 'bg-amber-50',
    borderColor: 'border-amber-200',
    textColor: 'text-amber-800',
    badgeBg: 'bg-amber-100 text-amber-900',
    iconName: 'DollarSign',
    description: 'Mercadoria embarcada/entregue aguardando liquidação das parcelas e fechamento de câmbio.',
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
    description: 'Processo encerrado operacional e financeiramente.',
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

export type DueCanal = 'VERDE' | 'AMARELO' | 'VERMELHO' | 'CINZA' | '';

export interface ContainerSealItem {
  id: string;
  numero: string;
  lacre: string;
}

export interface ProcessOrderItem {
  id: string;
  codigo?: string;
  descricao: string;
  ncm?: string;
  quantidade: number;
  precoUnitario: number;
  pesoUnitarioKg?: number;
}

export interface ProcessCostBreakdown {
  custoMercadoria?: number;
  frete?: number;
  despachante?: number;
  armazenagem?: number;
  taxasPortuarias?: number;
  seguro?: number;
  outros?: number;
  moeda?: Currency;
  observacoes?: string;
}

export type FinancialOrderType = 'SML' | 'CONTRATO' | '';

export interface FinancialInstallment {
  id: string;
  numeroParcela: number;
  dataVencimento: string; // YYYY-MM-DD
  valorMoedaOriginal: number;
  valorBRLTitle?: number;
  valorUSDTitle?: number;
  tipoOrdem?: FinancialOrderType;
  dataOrdem?: string; // YYYY-MM-DD
  numeroOrdemPagamento?: string;
  dataContrato?: string; // YYYY-MM-DD
  numeroContratoBanco?: string;
  numeroContrato?: string;
  taxaContrato?: number;
  valorContratoUSD?: number;
  valorContratoBRL?: number;
  taxaCotacaoUSD?: number;
  totalDanfesBRL?: number;
  totalInvoiceBRL?: number;
  pago?: boolean;
  dataPagamento?: string; // YYYY-MM-DD
  observacao?: string;
}

export interface ProcessReceivablesInfo {
  condicaoPagamento?: string;
  paymentTermsLabel?: string;
  numeroParcelas?: number;
  intervaloDias?: number;
  padraoDias?: string;
  taxaCotacaoUSD?: number;
  totalDanfesBRL?: number;
  totalInvoiceBRL?: number;
  parcelas: FinancialInstallment[];
}

export interface FxRatesSnapshot {
  usdBrl: number;
  eurBrl: number;
  dateUsd?: string;
  dateEur?: string;
  fetchedAt?: string;
  source?: string;
}

export interface ExportProcess {
  id: string; // Format: EX-2026-001
  uuid: string;
  cliente: string;
  codigoCliente?: string;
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
  valorFOB: number;
  valorCIF: number; // vigente: realizado se informado, senão estimado
  frete?: number; // vigente
  seguro?: number; // vigente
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
  // Novos campos aduaneiros & logísticos estruturados
  dueNumero?: string;
  dueCanal?: DueCanal;
  nfeNumero?: string;
  nfeChave?: string;
  dataNf?: string; // YYYY-MM-DD
  blNumero?: string;
  navioViagemVoo?: string;
  containers?: ContainerSealItem[];
  etd?: string; // YYYY-MM-DD
  eta?: string; // YYYY-MM-DD
  // Itens do pedido para NF / Commercial Invoice / Packing List
  itensPedido?: ProcessOrderItem[];
  // Controle de Free Time & Demurrage
  dataRetiradaContainer?: string; // YYYY-MM-DD
  freeTimeDias?: number;
  custoDiarioDemurrage?: number;
  moedaDemurrage?: Currency;
  // Custos reais & Margem
  custosReais?: ProcessCostBreakdown;
  // Controle financeiro de recebimento & câmbio
  recebimento?: ProcessReceivablesInfo;
  // Token público para Portal do Cliente (somente leitura)
  portalToken?: string;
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
  tempoMedioDias: number | null;
  displayCurrency?: Currency;
  custoRealTotal?: number;
  margemMediaPercent?: number | null;
  parcelasVencidasCount?: number;
  parcelasVencidasTotal?: number;
  demurrageExpiradosCount?: number;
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
