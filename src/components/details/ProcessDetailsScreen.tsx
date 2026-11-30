import React, { useState } from 'react';
import {
  ExportProcess,
  FxRatesSnapshot,
  PIPELINE_STAGE_ORDER,
  ProcessStatus,
  STATUS_CONFIGS,
  Currency,
  ChecklistItem,
  ProcessFileRecord,
  FileCategory,
} from '../../types/exportProcess';
import { StatusBadge, IncotermBadge, ModalBadge } from '../common/Badge';
import { PrimaryButton, OutlinedButton } from '../common/Buttons';
import { Modal } from '../common/Modal';
import { ShipmentPrintModal } from './ShipmentPrintModal';
import { ProcessChecklistPanel, ChecklistTemplatesModal } from '../process/ChecklistManager';
import { ProcessFilesPanel } from '../files/ProcessFilesPanel';
import { ClientPortalScreen } from '../portal/ClientPortalScreen';
import { formatIsoToBR } from '../common/DatePickerInput';
import { resolveProcessFinancials } from '../../domain/usecases/exportUseCases';
import { convertCurrency, DEFAULT_FX_RATES } from '../../domain/usecases/ptaxUseCases';
import {
  calculateDemurrageStatus,
  calculateProcessMargin,
  validateStageTransition,
} from '../../domain/usecases/operationalRulesUseCases';
import { downloadProformaRecord } from '../../utils/pdfDownload';
import { generateShipmentDetailsPdf } from '../../utils/shipmentPdfGenerator';
import {
  generateCommercialInvoicePdf,
  generatePackingListPdf,
} from '../../utils/commercialPdfGenerator';
import { formatOperationalDateTimeBR } from '../../utils/dateUtils';
import {
  ArrowLeft,
  Edit3,
  Copy,
  Trash2,
  Printer,
  Building2,
  Ship,
  DollarSign,
  FileText,
  Clock,
  Paperclip,
  AlertCircle,
  AlertTriangle,
  ChevronRight,
  Send,
  Download,
  FileDown,
  ListChecks,
  FolderOpen,
  History,
  Share2,
  Check,
  Package,
  Anchor,
} from 'lucide-react';

interface ProcessDetailsScreenProps {
  process: ExportProcess;
  currency: Currency;
  fxRates?: FxRatesSnapshot;
  activeUserName: string;
  onBack: () => void;
  onEdit: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  canDelete?: boolean;
  onUpdateStatus: (id: string, newStatus: ProcessStatus, note?: string) => void;
  onToggleChecklistItem: (processId: string, itemId: string) => void;
  onAddChecklistItem: (
    processId: string,
    item: { title: string; responsavel?: string; prazo?: string; categoria?: string }
  ) => void;
  onUpdateChecklistItem: (processId: string, itemId: string, patch: Partial<ChecklistItem>) => void;
  onDeleteChecklistItem: (processId: string, itemId: string) => void;
  onApplyChecklistTemplate: (processId: string, templateId: string, mode: 'replace' | 'merge') => void;
  onRecalculateChecklistDeadlines?: (processId: string) => void;
  onUpdateProcessPatch?: (
    processId: string,
    patch: Partial<ExportProcess>,
    timelineNote?: string
  ) => void;
  onAddProcessFile: (processId: string, fileRecord: ProcessFileRecord) => void;
  onUpdateProcessFileCategory: (processId: string, fileId: string, category: FileCategory) => void;
  onUpdateProcessFile?: (processId: string, fileId: string, patch: Partial<ProcessFileRecord>) => void;
  onReplaceProcessFileVersion?: (
    processId: string,
    targetFileId: string,
    newFile: ProcessFileRecord
  ) => void;
  onDeleteProcessFile: (processId: string, fileId: string) => void;
}

export const ProcessDetailsScreen: React.FC<ProcessDetailsScreenProps> = ({
  process,
  currency,
  fxRates = DEFAULT_FX_RATES,
  activeUserName,
  onBack,
  onEdit,
  onDuplicate,
  onDelete,
  canDelete = true,
  onUpdateStatus,
  onToggleChecklistItem,
  onAddChecklistItem,
  onUpdateChecklistItem,
  onDeleteChecklistItem,
  onApplyChecklistTemplate,
  onRecalculateChecklistDeadlines,
  onUpdateProcessPatch,
  onAddProcessFile,
  onUpdateProcessFileCategory,
  onUpdateProcessFile,
  onReplaceProcessFileVersion,
  onDeleteProcessFile,
}) => {
  const [activeSection, setActiveSection] = useState<
    'geral' | 'checklist' | 'arquivos' | 'financeiro' | 'logistica' | 'documentos' | 'timeline' | 'anexos'
  >('geral');
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [isPrintPreviewOpen, setIsPrintPreviewOpen] = useState(false);
  const [isTemplatesModalOpen, setIsTemplatesModalOpen] = useState(false);
  const [isPortalModalOpen, setIsPortalModalOpen] = useState(false);
  const [isPortalPreviewOpen, setIsPortalPreviewOpen] = useState(false);
  const [portalCopied, setPortalCopied] = useState(false);
  const [targetStatus, setTargetStatus] = useState<ProcessStatus>(process.status);
  const [statusNote, setStatusNote] = useState('');

  const checklist = process.checklist || [];
  const doneCount = checklist.filter((i) => i.completed).length;
  const filesCount = process.arquivos?.length || 0;

  const formatMoney = (val: number, customCurrency?: Currency) => {
    const curr = customCurrency || currency;
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: curr,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val || 0);
  };

  const formatConverted = (valInProcessCurrency: number) => {
    const converted = convertCurrency(
      valInProcessCurrency || 0,
      process.moeda || 'USD',
      currency,
      fxRates
    );
    return formatMoney(converted, currency);
  };

  const handleStatusSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateStatus(process.id, targetStatus, statusNote);
    setIsStatusModalOpen(false);
    setStatusNote('');
  };

  const handlePrint = () => {
    setIsPrintPreviewOpen(true);
  };

  const handleOpenPortalModal = () => {
    if (!process.portalToken && onUpdateProcessPatch) {
      const token = `pt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      onUpdateProcessPatch(
        process.id,
        { portalToken: token },
        'Link do Portal do Cliente gerado para acompanhamento somente leitura.'
      );
    }
    setPortalCopied(false);
    setIsPortalPreviewOpen(false);
    setIsPortalModalOpen(true);
  };

  const portalShareUrl = process.portalToken
    ? `${window.location.origin}/?portal=${encodeURIComponent(process.portalToken)}`
    : '';

  const handleCopyPortalLink = async () => {
    if (!portalShareUrl) return;
    try {
      await navigator.clipboard.writeText(portalShareUrl);
      setPortalCopied(true);
      setTimeout(() => setPortalCopied(false), 2500);
    } catch {
      setPortalCopied(false);
    }
  };

  const demurrage = calculateDemurrageStatus(process);
  const marginInfo = calculateProcessMargin(process, currency, fxRates);
  const transitionGate = validateStageTransition(process, targetStatus);

  return (
    <div className="space-y-6 animate-fadeIn pb-16">
      <div className={isPrintPreviewOpen ? 'print:hidden space-y-6' : 'space-y-6'}>
      {/* Top Header & Actions */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <button
              onClick={onBack}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xs font-mono font-extrabold text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-md border border-indigo-100">
                  {process.id}
                </span>
                <StatusBadge status={process.status} size="md" />
                <IncotermBadge incoterm={process.incoterm} />
              </div>
              <h2 className="text-xl font-extrabold text-slate-900 mt-1">{process.cliente}</h2>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            <PrimaryButton
              size="sm"
              icon={<ChevronRight className="w-4 h-4" />}
              onClick={() => setIsStatusModalOpen(true)}
            >
              Alterar Status
            </PrimaryButton>

            <OutlinedButton size="sm" icon={<Edit3 className="w-4 h-4" />} onClick={() => onEdit(process.id)}>
              Editar
            </OutlinedButton>

            <OutlinedButton size="sm" icon={<Copy className="w-4 h-4" />} onClick={() => onDuplicate(process.id)}>
              Duplicar
            </OutlinedButton>

            <OutlinedButton
              size="sm"
              icon={<FileDown className="w-4 h-4" />}
              onClick={() => generateShipmentDetailsPdf(process)}
              className="!border-amber-400 !bg-amber-50 !text-amber-900 hover:!bg-amber-100 font-extrabold"
            >
              PDF Embarque
            </OutlinedButton>

            <OutlinedButton
              size="sm"
              icon={<FileText className="w-4 h-4" />}
              onClick={() => generateCommercialInvoicePdf(process)}
            >
              Invoice (PDF)
            </OutlinedButton>

            <OutlinedButton
              size="sm"
              icon={<Package className="w-4 h-4" />}
              onClick={() => generatePackingListPdf(process)}
            >
              Packing List (PDF)
            </OutlinedButton>

            <OutlinedButton
              size="sm"
              icon={<Share2 className="w-4 h-4" />}
              onClick={handleOpenPortalModal}
            >
              Portal do Cliente
            </OutlinedButton>

            <OutlinedButton size="sm" icon={<Printer className="w-4 h-4" />} onClick={handlePrint}>
              Imprimir
            </OutlinedButton>

            {canDelete && (
              <button
                onClick={() => onDelete(process.id)}
                className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                title="Arquivar Processo na Lixeira"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Section Navigation Tabs */}
        <div className="flex items-center space-x-1 border-t border-slate-100 pt-3 overflow-x-auto text-xs font-bold text-slate-500">
          {([
            { id: 'geral', label: 'Informações Gerais', icon: Building2 },
            { id: 'checklist', label: `Checklist (${doneCount}/${checklist.length})`, icon: ListChecks },
            { id: 'arquivos', label: `Arquivos (${filesCount})`, icon: FolderOpen },
            { id: 'financeiro', label: 'Dados Financeiros (FOB / CIF)', icon: DollarSign },
            { id: 'logistica', label: 'Logística & Modais', icon: Ship },
            { id: 'documentos', label: `Docs. Lista (${process.documentacao?.length || 0})`, icon: FileText },
            { id: 'timeline', label: `Timeline (${process.timeline?.length || 0})`, icon: Clock },
            { id: 'anexos', label: `Anexos (${process.anexos?.length || 0})`, icon: Paperclip },
          ] as const).map((sec) => {
            const Icon = sec.icon;
            const isActive = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                onClick={() => setActiveSection(sec.id)}
                className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-indigo-600 text-white font-bold shadow-xs'
                    : 'hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{sec.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Details Body */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 cols) - Dynamic Section Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* SECTION 1: INFORMAÇÕES GERAIS */}
          {activeSection === 'geral' && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6 animate-fadeIn">
              <div className="border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-slate-900">Visão Geral da Operação</h3>
                <p className="text-xs text-slate-500">Dados do produto, cliente e especificações técnicas</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Cliente Importador</span>
                  <p className="text-sm font-extrabold text-slate-900">
                    {process.codigoCliente ? (
                      <span className="font-mono text-indigo-700 mr-1.5">[{process.codigoCliente}]</span>
                    ) : null}
                    {process.cliente}
                  </p>
                  <p className="text-slate-500">{process.pais || process.paisDestino}</p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Empresa Exportadora</span>
                  <p className="text-sm font-extrabold text-slate-900">{process.empresa}</p>
                  <p className="text-slate-500">CNPJ Registrado no Siscomex</p>
                </div>

                {(process.pais || process.nomeContato || process.numeroContato || process.emailContato) && (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 md:col-span-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">País</span>
                      <p className="text-xs font-bold text-slate-900 mt-0.5">{process.pais || process.paisDestino || 'Não informado'}</p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">Nome do Contato</span>
                      <p className="text-xs font-bold text-slate-900 mt-0.5">{process.nomeContato || 'Não informado'}</p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">N° de Contato</span>
                      <p className="text-xs font-bold text-slate-900 mt-0.5">{process.numeroContato || 'Não informado'}</p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">E-mail</span>
                      <p className="text-xs font-bold text-slate-900 mt-0.5 break-all">{process.emailContato || 'Não informado'}</p>
                    </div>
                  </div>
                )}

                {/* PROFORMA PDF CARD */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 md:col-span-2">
                  <span className="text-[10px] font-bold uppercase text-slate-400">PROFORMA (Orçamento PDF)</span>
                  {process.proforma ? (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-0.5">
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <FileText className="w-5 h-5 text-indigo-600 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold text-slate-900 truncate">{process.proforma.name}</p>
                          <p className="text-[11px] text-slate-500">
                            {process.proforma.size || 'PDF'} {process.proforma.uploadedAt ? `• ${process.proforma.uploadedAt}` : ''}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void downloadProformaRecord(process.proforma!, process.id)}
                        className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer shrink-0 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Baixar PDF</span>
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 italic">
                      {process.produto ? process.produto : 'Nenhum arquivo Proforma anexado.'}
                    </p>
                  )}
                </div>

                {process.cargas && (
                  <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/70 space-y-1 md:col-span-2">
                    <span className="text-[10px] font-bold uppercase text-amber-700">Carga(s)</span>
                    <p className="text-sm font-bold text-slate-900 whitespace-pre-line leading-relaxed">{process.cargas}</p>
                  </div>
                )}

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Peso Bruto Total</span>
                  <p className="text-sm font-bold text-slate-900">
                    {(process.peso / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} Toneladas ({(process.peso || 0).toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} kg)
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Total Previsto de M³</span>
                  <p className="text-sm font-bold text-slate-900">{process.totalPrevistoM3 || 'Não informado'}</p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Equipamento(s)</span>
                  <p className="text-sm font-bold text-slate-900">
                    {[
                      process.equipamentoQtd ? `${process.equipamentoQtd}x` : '',
                      process.equipamentoTamanho ? (process.equipamentoTamanho === 'LCL' ? 'LCL' : `${process.equipamentoTamanho}'`) : '',
                      process.equipamentoTipo || '',
                    ].filter(Boolean).join(' ') || 'Não informado'}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Moeda da Operação</span>
                  <p className="text-sm font-bold text-slate-900">{process.moeda}</p>
                </div>

                {/* Customs & Fiscal Snapshot */}
                {(process.dueNumero || process.nfeNumero || process.nfeChave || process.dataNf) && (
                  <div className="p-3.5 rounded-xl bg-indigo-50/50 border border-indigo-200/70 grid grid-cols-1 sm:grid-cols-3 gap-3 md:col-span-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-indigo-600 block">DU-E &amp; Canal</span>
                      <p className="text-xs font-mono font-bold text-slate-900 mt-0.5">
                        {process.dueNumero || 'Não informado'}
                        {process.dueCanal && (
                          <span
                            className={`ml-2 px-1.5 py-0.5 rounded text-[10px] font-black uppercase ${
                              process.dueCanal === 'VERDE'
                                ? 'bg-emerald-100 text-emerald-800'
                                : process.dueCanal === 'AMARELO'
                                ? 'bg-amber-100 text-amber-800'
                                : process.dueCanal === 'VERMELHO'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-slate-200 text-slate-800'
                            }`}
                          >
                            {process.dueCanal}
                          </span>
                        )}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-indigo-600 block">NF-e / Data NF</span>
                      <p className="text-xs font-mono font-bold text-slate-900 mt-0.5">
                        {process.nfeNumero || '—'}
                        {process.dataNf ? ` (${formatIsoToBR(process.dataNf)})` : ''}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-indigo-600 block">Chave NF-e</span>
                      <p className="text-[11px] font-mono text-slate-700 mt-0.5 break-all">
                        {process.nfeChave || 'Não informada'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Order Items Preview */}
                {Array.isArray(process.itensPedido) && process.itensPedido.length > 0 && (
                  <div className="md:col-span-2 rounded-xl border border-slate-200 overflow-hidden">
                    <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                      <span className="text-[11px] font-extrabold uppercase text-slate-700">
                        Itens do Pedido ({process.itensPedido.length})
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
                        Moeda: {process.moeda}
                      </span>
                    </div>
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50/60 text-slate-500 text-[10px] uppercase">
                        <tr>
                          <th className="px-3 py-2">Cód / NCM</th>
                          <th className="px-3 py-2">Descrição</th>
                          <th className="px-3 py-2 text-right">Qtd.</th>
                          <th className="px-3 py-2 text-right">Unit.</th>
                          <th className="px-3 py-2 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {process.itensPedido.map((item) => (
                          <tr key={item.id}>
                            <td className="px-3 py-2 font-mono text-[11px] text-slate-600">
                              {item.codigo || '—'}
                              {item.ncm ? ` / ${item.ncm}` : ''}
                            </td>
                            <td className="px-3 py-2 font-semibold text-slate-900">{item.descricao}</td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums">{item.quantidade}</td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums">
                              {formatMoney(item.precoUnitario, process.moeda)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-bold tabular-nums">
                              {formatMoney(item.quantidade * item.precoUnitario, process.moeda)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {process.observacoes && (
                <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200/60 space-y-1 text-xs">
                  <span className="font-bold text-amber-900 flex items-center space-x-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>Observações Operacionais</span>
                  </span>
                  <p className="text-amber-800 leading-relaxed">{process.observacoes}</p>
                </div>
              )}
            </div>
          )}

          {/* SECTION: CHECKLIST & PENDÊNCIAS */}
          {activeSection === 'checklist' && (
            <ProcessChecklistPanel
              process={process}
              activeUserName={activeUserName}
              onToggleItem={onToggleChecklistItem}
              onAddItem={onAddChecklistItem}
              onUpdateItem={onUpdateChecklistItem}
              onDeleteItem={onDeleteChecklistItem}
              onApplyTemplate={onApplyChecklistTemplate}
              onRecalculateDeadlines={onRecalculateChecklistDeadlines}
              onOpenTemplatesModal={() => setIsTemplatesModalOpen(true)}
            />
          )}

          {/* SECTION: ARQUIVOS ORGANIZADOS (8 CATEGORIAS) */}
          {activeSection === 'arquivos' && (
            <ProcessFilesPanel
              process={process}
              activeUserName={activeUserName}
              onAddFile={onAddProcessFile}
              onUpdateFileCategory={onUpdateProcessFileCategory}
              onUpdateFile={onUpdateProcessFile}
              onReplaceFileVersion={onReplaceProcessFileVersion}
              onDeleteFile={onDeleteProcessFile}
            />
          )}

          {/* SECTION 2: DADOS FINANCEIROS */}
          {activeSection === 'financeiro' && (() => {
            const fin = resolveProcessFinancials(process);
            const desvioFrete =
              fin.freteRealizado !== undefined ? fin.freteRealizado - fin.freteEstimado : null;
            const desvioSeguro =
              fin.seguroRealizado !== undefined ? fin.seguroRealizado - fin.seguroEstimado : null;
            const desvioCIF =
              fin.valorCIFRealizado !== undefined
                ? fin.valorCIFRealizado - fin.valorCIFEstimado
                : null;
            const historyList = process.historicoFinanceiro || [];

            return (
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6 animate-fadeIn">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Composição de Preço, Frete, Seguro &amp; CIF
                    </h3>
                    <p className="text-xs text-slate-500">
                      Diferenciação entre valores previstos (estimados) e realizados, com histórico preservado
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider self-start sm:self-auto ${
                      fin.hasRealizado
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {fin.hasRealizado ? 'Com Custos Realizados' : 'Somente Estimado'}
                  </span>
                </div>

                {/* Top KPIs */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-100 space-y-1">
                    <span className="text-[11px] font-bold uppercase text-indigo-600">
                      Valor FOB ({currency})
                    </span>
                    <p className="text-2xl font-extrabold text-indigo-950 tabular-nums">
                      {formatConverted(fin.valorFOB)}
                    </p>
                    <p className="text-[11px] text-indigo-700 tabular-nums">
                      {process.moeda !== currency
                        ? `Origem (${process.moeda}): ${formatMoney(fin.valorFOB, process.moeda)}`
                        : 'Mercadoria no embarque'}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1">
                    <span className="text-[11px] font-bold uppercase text-emerald-700">
                      Valor CIF Vigente ({fin.hasRealizado ? 'Realizado' : 'Previsto'})
                    </span>
                    <p className="text-2xl font-extrabold text-emerald-950 tabular-nums">
                      {formatConverted(fin.valorCIFVigente)}
                    </p>
                    <p className="text-[11px] text-emerald-700 tabular-nums">
                      FOB + Frete ({formatConverted(fin.freteVigente)}) + Seguro ({formatConverted(fin.seguroVigente)})
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400">Incoterm</span>
                      <p className="text-lg font-extrabold text-slate-900">{process.incoterm}</p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400">Moeda Original</span>
                      <p className="text-sm font-bold text-slate-800">{process.moeda}</p>
                    </div>
                  </div>
                </div>

                {/* Custos Reais & Margem Líquida Card */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase text-slate-700">
                      Custos Reais &amp; Margem Líquida ({currency})
                    </span>
                    {marginInfo.hasCosts ? (
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-black ${
                          (marginInfo.netMarginPct || 0) >= 15
                            ? 'bg-emerald-100 text-emerald-800'
                            : (marginInfo.netMarginPct || 0) >= 0
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        Margem: {marginInfo.netMarginPct !== null ? `${marginInfo.netMarginPct}%` : '—'}
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-500">Sem custos reais cadastrados</span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Receita FOB</span>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        {formatMoney(marginInfo.receitaFOB, currency)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Custo Mercadoria</span>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        {formatMoney(marginInfo.custoMercadoria, currency)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        Logística ({marginInfo.logisticsPctOfFob}% FOB)
                      </span>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        {formatMoney(marginInfo.custoLogistico, currency)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Margem Líquida</span>
                      <span
                        className={`font-mono font-extrabold tabular-nums ${
                          marginInfo.netMarginValue >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {marginInfo.hasCosts ? formatMoney(marginInfo.netMarginValue, currency) : '—'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Previsto vs Realizado Comparison Table */}
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3">Componente</th>
                        <th className="px-4 py-3 text-right">Previsto (Estimado)</th>
                        <th className="px-4 py-3 text-right">Realizado (Efetivo)</th>
                        <th className="px-4 py-3 text-right">Desvio</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-semibold text-slate-800">
                      <tr>
                        <td className="px-4 py-3">Frete Internacional</td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {formatConverted(fin.freteEstimado)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-emerald-700">
                          {fin.freteRealizado !== undefined
                            ? formatConverted(fin.freteRealizado)
                            : 'Pendente'}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {desvioFrete !== null ? (
                            <span
                              className={
                                desvioFrete > 0
                                  ? 'text-rose-600'
                                  : desvioFrete < 0
                                  ? 'text-emerald-600'
                                  : 'text-slate-500'
                              }
                            >
                              {desvioFrete > 0 ? '+' : ''}
                              {formatConverted(desvioFrete)}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3">Seguro Internacional</td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {formatConverted(fin.seguroEstimado)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-emerald-700">
                          {fin.seguroRealizado !== undefined
                            ? formatConverted(fin.seguroRealizado)
                            : 'Pendente'}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {desvioSeguro !== null ? (
                            <span
                              className={
                                desvioSeguro > 0
                                  ? 'text-rose-600'
                                  : desvioSeguro < 0
                                  ? 'text-emerald-600'
                                  : 'text-slate-500'
                              }
                            >
                              {desvioSeguro > 0 ? '+' : ''}
                              {formatConverted(desvioSeguro)}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                      <tr className="bg-slate-50/80 font-extrabold text-slate-900">
                        <td className="px-4 py-3">Valor CIF Total (FOB + Frete + Seguro)</td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {formatConverted(fin.valorCIFEstimado)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-emerald-700">
                          {fin.valorCIFRealizado !== undefined
                            ? formatConverted(fin.valorCIFRealizado)
                            : 'Pendente'}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {desvioCIF !== null ? (
                            <span
                              className={
                                desvioCIF > 0
                                  ? 'text-rose-600'
                                  : desvioCIF < 0
                                  ? 'text-emerald-600'
                                  : 'text-slate-500'
                              }
                            >
                              {desvioCIF > 0 ? '+' : ''}
                              {formatConverted(desvioCIF)}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Histórico Financeiro */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <History className="w-4 h-4 text-indigo-600" />
                      <span>Histórico de Alterações Financeiras ({historyList.length})</span>
                    </h4>
                  </div>

                  {historyList.length > 0 ? (
                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/50">
                      {historyList.map((entry) => (
                        <div key={entry.id} className="p-3.5 text-xs space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  entry.kind === 'REALIZADO'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : entry.kind === 'INICIAL'
                                    ? 'bg-slate-200 text-slate-700'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {entry.kind}
                              </span>
                              <span className="font-bold text-slate-900">{entry.author}</span>
                            </div>
                            <span className="text-[11px] text-slate-500 font-mono">
                              {formatOperationalDateTimeBR(entry.timestamp)}
                            </span>
                          </div>
                          <p className="text-slate-700 tabular-nums">
                            FOB: <strong>{formatMoney(entry.valorFOB, entry.moeda || process.moeda)}</strong> • Frete Est.:{' '}
                            {formatMoney(entry.freteEstimado, entry.moeda || process.moeda)}
                            {entry.freteRealizado !== undefined
                              ? ` / Real.: ${formatMoney(entry.freteRealizado, entry.moeda || process.moeda)}`
                              : ''}{' '}
                            • Seguro Est.: {formatMoney(entry.seguroEstimado, entry.moeda || process.moeda)}
                            {entry.seguroRealizado !== undefined
                              ? ` / Real.: ${formatMoney(entry.seguroRealizado, entry.moeda || process.moeda)}`
                              : ''}{' '}
                            • CIF: <strong className="text-indigo-700">{formatMoney(entry.valorCIF, entry.moeda || process.moeda)}</strong>
                          </p>
                          {entry.observacao && (
                            <p className="text-[11px] text-slate-500 italic">{entry.observacao}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic">
                      Nenhuma alteração financeira posterior registrada até o momento. Atualizações futuras serão registradas aqui sem perder os valores anteriores.
                    </p>
                  )}
                </div>
              </div>
            );
          })()}

          {/* SECTION 3: LOGÍSTICA */}
          {activeSection === 'logistica' && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6 animate-fadeIn">
              <div className="border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-slate-900">Rota e Agentes Logísticos</h3>
                <p className="text-xs text-slate-500">Origem, destino e operadores da cadeia de suprimentos</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Porto / Recinto de Origem</span>
                  <p className="text-sm font-bold text-slate-900">{process.portoOrigem}</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Porto de Embarque</span>
                  <p className="text-sm font-bold text-slate-900">{process.portoEmbarque || 'Não informado'}</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Porto / Recinto de Destino</span>
                  <p className="text-sm font-bold text-slate-900">{process.portoDestino}</p>
                  <p className="text-slate-500">{process.paisDestino}</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Modal de Transporte</span>
                  <div className="pt-1"><ModalBadge modal={process.modal} /></div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Booking</span>
                  <p className="text-sm font-bold text-slate-900">{process.booking || 'Não informado'}</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Free Time</span>
                  <p className="text-sm font-bold text-slate-900">{process.freeTime || 'Não informado'}</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Equipamento(s)</span>
                  <p className="text-sm font-bold text-slate-900">
                    {[
                      process.equipamentoQtd ? `${process.equipamentoQtd}x` : '',
                      process.equipamentoTamanho ? (process.equipamentoTamanho === 'LCL' ? 'LCL' : `${process.equipamentoTamanho}'`) : '',
                      process.equipamentoTipo || '',
                    ].filter(Boolean).join(' ') || 'Não informado'}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Despachante Alfandegário</span>
                  <p className="text-sm font-bold text-slate-900">{process.despachante || 'Não informado'}</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Agente de Carga (Forwarder)</span>
                  <p className="text-sm font-bold text-slate-900">{process.forwarder || 'Não informado'}</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Transportadora</span>
                  <p className="text-sm font-bold text-slate-900">{process.transportadora || 'Não informado'}</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">BL / AWB / Conhecimento</span>
                  <p className="text-sm font-mono font-bold text-slate-900">{process.blNumero || 'Não informado'}</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Navio / Viagem / Voo</span>
                  <p className="text-sm font-bold text-slate-900">{process.navioViagemVoo || 'Não informado'}</p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">ETD / ETA Previstos</span>
                  <p className="text-sm font-bold text-slate-900">
                    ETD: {process.etd ? formatIsoToBR(process.etd) : '—'} · ETA:{' '}
                    {process.eta ? formatIsoToBR(process.eta) : '—'}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400">DU-E &amp; Canal</span>
                  <p className="text-sm font-mono font-bold text-slate-900">
                    {process.dueNumero || 'Não informado'}{' '}
                    {process.dueCanal ? `(${process.dueCanal})` : ''}
                  </p>
                </div>

                {/* Containers & Lacres */}
                {Array.isArray(process.containers) && process.containers.length > 0 && (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 md:col-span-2">
                    <span className="text-[10px] font-bold uppercase text-slate-500">
                      Containers &amp; Lacres ({process.containers.length})
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {process.containers.map((c) => (
                        <div
                          key={c.id}
                          className="px-3 py-2 rounded-lg bg-white border border-slate-200 flex items-center justify-between text-xs font-mono"
                        >
                          <span className="font-bold text-slate-900">{c.numero}</span>
                          <span className="text-slate-500">Lacre: {c.lacre || '—'}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Free Time & Demurrage Widget */}
                {demurrage.hasConfig && (
                  <div
                    className={`p-4 rounded-xl border md:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      demurrage.isExpired
                        ? 'bg-rose-50 border-rose-300 text-rose-900'
                        : demurrage.isNearExpiry
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5">
                        <Anchor className="w-3.5 h-3.5" />
                        <span>Controle de Free Time &amp; Demurrage</span>
                      </span>
                      <p className="text-sm font-extrabold">
                        {demurrage.isExpired
                          ? `Free Time vencido há ${demurrage.expiredDays} dia(s)`
                          : `${demurrage.remainingDays} dia(s) restante(s) de Free Time`}
                      </p>
                      <p className="text-[11px] opacity-80">
                        Retirada: {formatIsoToBR(demurrage.dataRetirada)} · Limite:{' '}
                        {formatIsoToBR(demurrage.dataLimite)} ({demurrage.freeTimeDias} dias ·{' '}
                        {demurrage.containerCount} container(s))
                      </p>
                    </div>
                    {demurrage.isExpired && demurrage.estimatedCost > 0 && (
                      <div className="text-right shrink-0">
                        <span className="text-[10px] font-bold uppercase block opacity-75">
                          Custo Estimado Acumulado
                        </span>
                        <span className="text-lg font-mono font-black">
                          {formatMoney(demurrage.estimatedCost, demurrage.moeda)}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 4: DOCUMENTOS */}
          {activeSection === 'documentos' && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6 animate-fadeIn">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Documentação do Processo</h3>
                  <p className="text-xs text-slate-500">Invoices, Packing List, DU-E, B/L e Licenças de Exportação</p>
                </div>
              </div>

              <div className="space-y-3">
                {process.documentacao && process.documentacao.length > 0 ? (
                  process.documentacao.map((doc) => (
                    <div
                      key={doc.id}
                      className="p-4 rounded-xl border border-slate-200 hover:border-indigo-300 transition-colors flex items-center justify-between gap-4 text-xs"
                    >
                      <div className="flex items-start space-x-3">
                        <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-600 shrink-0">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 text-sm">{doc.name}</p>
                          <p className="text-slate-500 mt-0.5">{doc.type} • {doc.date || 'Sem data'}</p>
                        </div>
                      </div>

                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                          doc.status === 'APROVADO' ? 'bg-emerald-100 text-emerald-800' :
                          doc.status === 'EMITIDO' ? 'bg-blue-100 text-blue-800' :
                          doc.status === 'EM_ANALISE' ? 'bg-purple-100 text-purple-800' :
                          'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {doc.status}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 italic">Nenhum documento anexado a este processo.</p>
                )}
              </div>
            </div>
          )}

          {/* SECTION 5: TIMELINE */}
          {activeSection === 'timeline' && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6 animate-fadeIn">
              <div className="border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-slate-900">Timeline & Histórico de Eventos</h3>
                <p className="text-xs text-slate-500">Rastreabilidade completa das alterações de status e marcos</p>
              </div>

              <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                {process.timeline && process.timeline.map((evt, idx) => {
                  const badgeMeta: Record<string, { label: string; badgeClass: string; dotClass: string }> = {
                    CHECKLIST_UPDATE: { label: 'Checklist', badgeClass: 'bg-amber-100 text-amber-800', dotClass: 'bg-amber-500' },
                    FINANCIAL_UPDATE: { label: 'Financeiro', badgeClass: 'bg-emerald-100 text-emerald-800', dotClass: 'bg-emerald-600' },
                    DOCUMENT_UPLOAD: { label: 'Documentos', badgeClass: 'bg-sky-100 text-sky-800', dotClass: 'bg-sky-600' },
                    STATUS_CHANGE: { label: 'Etapa', badgeClass: 'bg-indigo-100 text-indigo-800', dotClass: 'bg-indigo-600' },
                    LOGISTICS_UPDATE: { label: 'Logística', badgeClass: 'bg-purple-100 text-purple-800', dotClass: 'bg-purple-600' },
                    NOTE: { label: 'Registro', badgeClass: 'bg-slate-200 text-slate-700', dotClass: 'bg-slate-500' },
                  };
                  const meta = badgeMeta[evt.type] || badgeMeta.NOTE;
                  return (
                    <div key={evt.id || idx} className="relative group">
                      <div className={`absolute -left-6 top-1 w-5 h-5 rounded-full ${meta.dotClass} border-4 border-white shadow-xs`} />
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${meta.badgeClass}`}>
                              {meta.label}
                            </span>
                            <span className="font-extrabold text-slate-900">{evt.title}</span>
                          </div>
                          <span className="text-[11px] text-slate-400 font-mono">
                            {formatOperationalDateTimeBR(evt.timestamp)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">{evt.description}</p>
                        <p className="text-[10px] text-slate-400 pt-1">Autor: {evt.author}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SECTION 6: ANEXOS */}
          {activeSection === 'anexos' && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6 animate-fadeIn">
              <div className="border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-slate-900">Anexos & Arquivos Adicionais</h3>
                <p className="text-xs text-slate-500">Laudos técnicos, contratos e comprovações de entrega</p>
              </div>

              <div className="space-y-3">
                {process.anexos && process.anexos.length > 0 ? (
                  process.anexos.map((att) => (
                    <div key={att.id} className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                      <div className="flex items-center space-x-3">
                        <Paperclip className="w-4 h-4 text-slate-400" />
                        <div>
                          <p className="font-bold text-slate-900">{att.name}</p>
                          <p className="text-slate-400">{att.size} • Enviado em {att.uploadDate}</p>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 italic">Nenhum anexo adicional registrado.</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Column (1 col) - Key Sidebar Metadata */}
        <div className="space-y-6">
          {/* Status Box */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Status Atual do Processo</h4>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
              <div>
                <StatusBadge status={process.status} size="lg" />
                <p className="text-xs text-slate-500 mt-2">
                  {STATUS_CONFIGS[process.status].description}
                </p>
              </div>
            </div>

            <PrimaryButton
              className="w-full"
              icon={<ChevronRight className="w-4 h-4" />}
              onClick={() => setIsStatusModalOpen(true)}
            >
              Avançar de Etapa
            </PrimaryButton>
          </div>

          {/* Checklist Quick Summary Box */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Checklist & Pendências
              </h4>
              <span className="font-mono font-extrabold text-indigo-700 tabular-nums">
                {doneCount}/{checklist.length}
              </span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${
                  checklist.length > 0 && doneCount === checklist.length
                    ? 'bg-emerald-500'
                    : 'bg-indigo-600'
                }`}
                style={{
                  width: `${
                    checklist.length > 0 ? Math.round((doneCount / checklist.length) * 100) : 0
                  }%`,
                }}
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setActiveSection('checklist')}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
              >
                Gerenciar Checklist ({checklist.length - doneCount} pend.) →
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('arquivos')}
                className="text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Arquivos ({filesCount}) →
              </button>
            </div>
          </div>

          {/* Dates & Prazos */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2.5 text-xs">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Prazos & Datas Chave</h4>

            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50">
              <span className="text-slate-500 font-medium">Abertura:</span>
              <span className="font-bold text-slate-900">{formatIsoToBR(process.abertura)}</span>
            </div>

            {process.dataProducao && (
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50">
                <span className="text-slate-500 font-medium">Data de Produção:</span>
                <span className="font-bold text-slate-900">{formatIsoToBR(process.dataProducao)}</span>
              </div>
            )}

            {process.dataAprovacao && (
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50">
                <span className="text-slate-500 font-medium">Data de Aprovação:</span>
                <span className="font-bold text-slate-900">{formatIsoToBR(process.dataAprovacao)}</span>
              </div>
            )}

            {process.dataInstrucao && (
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50">
                <span className="text-slate-500 font-medium">Data da Instrução:</span>
                <span className="font-bold text-slate-900">{formatIsoToBR(process.dataInstrucao)}</span>
              </div>
            )}

            <div className="flex items-center justify-between p-2.5 rounded-lg bg-sky-50 border border-sky-100">
              <span className="text-sky-700 font-semibold">Previsão de Embarque:</span>
              <span className="font-bold text-sky-900">
                {process.previsaoEmbarque
                  ? formatIsoToBR(process.previsaoEmbarque)
                  : process.embarque || process.previsao
                  ? `${formatIsoToBR(process.embarque || process.previsao)} (via deadline)`
                  : 'A definir'}
              </span>
            </div>

            {process.dataEmbarqueEfetiva && (
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
                <span className="text-emerald-700 font-semibold">Embarque Confirmado (Efetivo):</span>
                <span className="font-bold text-emerald-900">
                  {formatIsoToBR(process.dataEmbarqueEfetiva)}
                  {process.horaEmbarqueEfetiva ? ` • ${process.horaEmbarqueEfetiva}` : ''}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between p-2.5 rounded-lg bg-amber-50 border border-amber-100">
              <span className="text-amber-700 font-semibold">Deadline Draft:</span>
              <span className="font-bold text-amber-900">
                {process.embarque ? (
                  <>
                    {formatIsoToBR(process.embarque)}
                    {process.horaEmbarque ? ` • ${process.horaEmbarque}` : ''}
                  </>
                ) : (
                  'A definir'
                )}
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-lg bg-amber-50 border border-amber-100">
              <span className="text-amber-700 font-semibold">Deadline Carga:</span>
              <span className="font-bold text-amber-900">
                {process.previsao ? (
                  <>
                    {formatIsoToBR(process.previsao)}
                    {process.horaPrevisao ? ` • ${process.horaPrevisao}` : ''}
                  </>
                ) : (
                  'A definir'
                )}
              </span>
            </div>

            {process.conclusao && (
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-emerald-50 text-emerald-800 font-bold">
                <span>Concluído em:</span>
                <span>{formatIsoToBR(process.conclusao)}</span>
              </div>
            )}
          </div>

          {/* Responsible Info */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3 text-xs">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Analista Responsável</h4>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
              <span className="text-[10px] font-bold uppercase text-slate-400">Criação do Processo</span>
              <div className="flex items-center space-x-2.5 pt-0.5">
                <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-[11px] shrink-0">
                  {(process.criadoPor || process.responsavel).substring(0, 2).toUpperCase()}
                </div>
                <p className="font-bold text-slate-900 text-sm">{process.criadoPor || process.responsavel}</p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
              <span className="text-[10px] font-bold uppercase text-slate-400">Última Alteração</span>
              <p className="font-bold text-slate-900 text-xs">
                {process.atualizadoPor || 'Nenhuma alteração posterior'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Change Status Modal */}
      <Modal
        isOpen={isStatusModalOpen}
        onClose={() => setIsStatusModalOpen(false)}
        title="Alterar Status do Processo"
        subtitle={`Processo ${process.id} - ${process.cliente}`}
      >
        <form onSubmit={handleStatusSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Selecione o Novo Status</label>
            <select
              value={targetStatus}
              onChange={(e) => setTargetStatus(e.target.value as ProcessStatus)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500 text-xs"
            >
              {PIPELINE_STAGE_ORDER.map((st) => (
                <option key={st} value={st}>
                  {STATUS_CONFIGS[st].label} - {STATUS_CONFIGS[st].description}
                </option>
              ))}
              {!PIPELINE_STAGE_ORDER.includes(process.status) && (
                <option value={process.status}>
                  {STATUS_CONFIGS[process.status].label} - {STATUS_CONFIGS[process.status].description}
                </option>
              )}
            </select>
          </div>

          {transitionGate.warnings.length > 0 && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 space-y-1.5">
              <p className="font-extrabold flex items-center gap-1.5 text-xs">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Pendências detectadas antes do avanço para {STATUS_CONFIGS[targetStatus]?.label}:</span>
              </p>
              <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
                {transitionGate.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <label className="block font-bold text-slate-700 mb-1">Nota para o Histórico / Timeline (Opcional)</label>
            <textarea
              rows={3}
              value={statusNote}
              onChange={(e) => setStatusNote(e.target.value)}
              placeholder="Descreva o motivo da mudança de status ou adicione observações de rastreio..."
              className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-500 text-xs"
            />
          </div>

          <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100">
            <OutlinedButton type="button" onClick={() => setIsStatusModalOpen(false)}>
              Cancelar
            </OutlinedButton>
            <PrimaryButton type="submit" icon={<Send className="w-3.5 h-3.5" />}>
              Confirmar Alteração
            </PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Client Portal Share Modal */}
      <Modal
        isOpen={isPortalModalOpen}
        onClose={() => {
          setIsPortalModalOpen(false);
          setIsPortalPreviewOpen(false);
        }}
        title="Portal de Rastreamento do Cliente"
        subtitle={`Acesso público somente leitura para ${process.cliente} (${process.id})`}
        maxWidth={isPortalPreviewOpen ? 'max-w-5xl' : 'max-w-xl'}
      >
        <div className="space-y-4 text-xs">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <p className="text-slate-700 leading-relaxed">
              Este link exibe apenas etapa do processo, rota, datas ETD/ETA, números dos containers (sem lacres), linha do tempo operacional e documentos marcados como <strong>APROVADO</strong>. Custos internos, margens e câmbio nunca são exibidos.
            </p>
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <input
                type="text"
                readOnly
                value={portalShareUrl || 'Gerando token de acesso...'}
                className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono text-[11px] text-slate-800"
              />
              <button
                type="button"
                onClick={() => void handleCopyPortalLink()}
                disabled={!portalShareUrl}
                className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                {portalCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{portalCopied ? 'Copiado!' : 'Copiar Link'}</span>
              </button>
              <button
                type="button"
                disabled={!process.portalToken}
                onClick={() => setIsPortalPreviewOpen((prev) => !prev)}
                className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer shrink-0"
              >
                {isPortalPreviewOpen ? 'Ocultar Prévia' : 'Visualizar Prévia'}
              </button>
            </div>
          </div>

          {isPortalPreviewOpen && process.portalToken && (
            <div className="rounded-2xl overflow-hidden border border-slate-300 max-h-[65vh] overflow-y-auto">
              <ClientPortalScreen token={process.portalToken} />
            </div>
          )}
        </div>
      </Modal>
      </div>

      {/* Printable Preview Modal (ESC-safe) */}
      <ShipmentPrintModal
        isOpen={isPrintPreviewOpen}
        process={process}
        onClose={() => setIsPrintPreviewOpen(false)}
      />

      {/* Configurable Checklist Templates Modal */}
      <ChecklistTemplatesModal
        isOpen={isTemplatesModalOpen}
        onClose={() => setIsTemplatesModalOpen(false)}
      />
    </div>
  );
};
