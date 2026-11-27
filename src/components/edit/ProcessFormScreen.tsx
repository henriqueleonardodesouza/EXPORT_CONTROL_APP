import React, { useState, useRef, useEffect } from 'react';
import {
  ExportProcess,
  ProcessStatus,
  Incoterm,
  TransportModal,
  Currency,
  FormValidationResult,
  ProformaFile,
  ChecklistTemplate,
} from '../../types/exportProcess';
import { validateExportProcess, calculateCIF, resolveProcessFinancials } from '../../domain/usecases/exportUseCases';
import { importerRepository, ImporterRecord } from '../../data/repository/ImporterRepository';
import { masterDataRepository, MasterDataStore } from '../../data/repository/MasterDataRepository';
import { checklistTemplateRepository } from '../../data/repository/ChecklistTemplateRepository';
import { userRepository, User } from '../../data/repository/UserRepository';
import { PrimaryButton, OutlinedButton } from '../common/Buttons';
import { DatePickerInput } from '../common/DatePickerInput';
import { FormattedNumberInput, OptionalFormattedNumberInput } from '../common/FormattedNumberInput';
import { MasterSelectInput, MasterSelectOption } from '../common/MasterSelectInput';
import { downloadProformaRecord } from '../../utils/pdfDownload';
import { getOperationalTodayIso, formatOperationalDateTimeBR } from '../../utils/dateUtils';
import {
  ArrowLeft,
  Save,
  AlertTriangle,
  Building2,
  Ship,
  DollarSign,
  Calendar,
  CheckCircle2,
  Layers,
  Container,
  Package,
  FileText,
  Upload,
  Download,
  X,
  UserCheck,
  UserCog,
  ChevronDown,
  Database,
  Trash2,
  ListChecks,
  History,
} from 'lucide-react';

interface ProcessFormScreenProps {
  initialProcess?: Partial<ExportProcess>;
  isEditing?: boolean;
  activeUserName: string;
  onSave: (process: Omit<ExportProcess, 'createdAt' | 'updatedAt'> | ExportProcess, financialNote?: string) => Promise<void> | void;
  onQuickSaveProforma?: (processId: string, proforma: ProformaFile) => void;
  onCancel: () => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ProcessFormScreen: React.FC<ProcessFormScreenProps> = ({
  initialProcess,
  isEditing = false,
  activeUserName,
  onSave,
  onQuickSaveProforma,
  onCancel,
}) => {
  const initialFinancials = resolveProcessFinancials(
    initialProcess
      ? { ...initialProcess, valorFOB: initialProcess.valorFOB ?? 50000 }
      : { valorFOB: 50000, freteEstimado: 0, seguroEstimado: 0 }
  );

  const [formData, setFormData] = useState<Partial<ExportProcess>>({
    id: initialProcess?.id || 'AUTO',
    uuid: initialProcess?.uuid || '',
    cliente: initialProcess?.cliente || '',
    pais: initialProcess?.pais || initialProcess?.paisDestino || '',
    nomeContato: initialProcess?.nomeContato || '',
    numeroContato: initialProcess?.numeroContato || '',
    emailContato: initialProcess?.emailContato || '',
    empresa: initialProcess?.empresa || 'Marlon Bonilha Ltda',
    proforma: initialProcess?.proforma,
    produto: initialProcess?.produto || '',
    descricao: initialProcess?.descricao || '',
    cargas: initialProcess?.cargas || '',
    paisDestino: initialProcess?.paisDestino || initialProcess?.pais || '',
    portoOrigem: initialProcess?.portoOrigem || 'Porto de Santos - SP',
    portoEmbarque: initialProcess?.portoEmbarque || '',
    portoDestino: initialProcess?.portoDestino || '',
    booking: initialProcess?.booking || '',
    freeTime: initialProcess?.freeTime || '',
    modal: initialProcess?.modal || 'MARITIMO',
    incoterm: initialProcess?.incoterm || 'FOB',
    responsavel: initialProcess?.responsavel || activeUserName,
    criadoPor: initialProcess?.criadoPor || (isEditing ? initialProcess?.responsavel : activeUserName),
    atualizadoPor: initialProcess?.atualizadoPor || '',
    status: initialProcess?.status || ProcessStatus.ABERTO,
    peso: initialProcess?.peso || 1000,
    totalPrevistoM3: initialProcess?.totalPrevistoM3 || '',
    equipamentoQtd: initialProcess?.equipamentoQtd || '',
    equipamentoTamanho: initialProcess?.equipamentoTamanho || '',
    equipamentoTipo: initialProcess?.equipamentoTipo || '',
    valorFOB: initialFinancials.valorFOB,
    freteEstimado: initialFinancials.freteEstimado,
    seguroEstimado: initialFinancials.seguroEstimado,
    valorCIFEstimado: initialFinancials.valorCIFEstimado,
    freteRealizado: initialFinancials.freteRealizado,
    seguroRealizado: initialFinancials.seguroRealizado,
    valorCIFRealizado: initialFinancials.valorCIFRealizado,
    frete: initialFinancials.freteVigente,
    seguro: initialFinancials.seguroVigente,
    valorCIF: initialFinancials.valorCIFVigente,
    historicoFinanceiro: initialProcess?.historicoFinanceiro || [],
    moeda: initialProcess?.moeda || 'USD',
    despachante: initialProcess?.despachante || 'Comex Alpha Despachos Alfandegários',
    forwarder: initialProcess?.forwarder || 'Maersk Logistics Line',
    transportadora: initialProcess?.transportadora || '',
    abertura: initialProcess?.abertura || getOperationalTodayIso(),
    horaAbertura: initialProcess?.horaAbertura || '09:00',
    embarque: initialProcess?.embarque || '',
    horaEmbarque: initialProcess?.horaEmbarque || '',
    previsao: initialProcess?.previsao || '',
    horaPrevisao: initialProcess?.horaPrevisao || '',
    previsaoEmbarque: initialProcess?.previsaoEmbarque || '',
    dataEmbarqueEfetiva: initialProcess?.dataEmbarqueEfetiva || '',
    horaEmbarqueEfetiva: initialProcess?.horaEmbarqueEfetiva || '',
    dataProducao: initialProcess?.dataProducao || '',
    dataAprovacao: initialProcess?.dataAprovacao || '',
    dataInstrucao: initialProcess?.dataInstrucao || '',
    observacoes: initialProcess?.observacoes || '',
    checklist: initialProcess?.checklist,
    checklistTemplateId: initialProcess?.checklistTemplateId,
    documentacao: initialProcess?.documentacao || [
      { id: 'doc-auto-1', type: 'Commercial Invoice', name: 'Commercial Invoice.pdf', status: 'PENDENTE' },
      { id: 'doc-auto-2', type: 'Packing List', name: 'Packing List.pdf', status: 'PENDENTE' },
      { id: 'doc-auto-3', type: 'DU-E', name: 'Declaração Única de Exportação.pdf', status: 'PENDENTE' },
    ],
    timeline: initialProcess?.timeline || [],
    anexos: initialProcess?.anexos || [],
    arquivos: initialProcess?.arquivos,
  });

  const [financialNote, setFinancialNote] = useState('');
  const [activeStep, setActiveStep] = useState<number>(0);
  const [validationResult, setValidationResult] = useState<FormValidationResult>({ isValid: true, errors: {} });
  const [proformaError, setProformaError] = useState<string | null>(null);
  const [proformaFeedback, setProformaFeedback] = useState<string | null>(null);

  // Importer Base & Cadastro Único (Master Data)
  const [importers, setImporters] = useState<ImporterRecord[]>(() => importerRepository.getAll());
  const [masterStore, setMasterStore] = useState<MasterDataStore>(() => masterDataRepository.getStore());
  const [usersList, setUsersList] = useState<User[]>(() => userRepository.getUsers());
  const [templates, setTemplates] = useState<ChecklistTemplate[]>(() => checklistTemplateRepository.getAll());
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    () =>
      initialProcess?.checklistTemplateId ||
      checklistTemplateRepository.getTemplateForModal((initialProcess?.modal || 'MARITIMO') as TransportModal).id
  );
  const [templateManuallyPicked, setTemplateManuallyPicked] = useState(Boolean(initialProcess?.checklistTemplateId));
  const [selectedModuleIds, setSelectedModuleIds] = useState<string[]>([]);

  const [isImporterDropdownOpen, setIsImporterDropdownOpen] = useState(false);
  const [showAllImporters, setShowAllImporters] = useState(false);
  const [autoFilledNotice, setAutoFilledNotice] = useState<string | null>(null);

  const proformaInputRef = useRef<HTMLInputElement>(null);
  const importerDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubscribeImporters = importerRepository.subscribe((list) => {
      setImporters(list);
    });
    const unsubscribeMaster = masterDataRepository.subscribe((store) => {
      setMasterStore(store);
    });
    const unsubscribeUsers = userRepository.subscribe((users) => {
      setUsersList(users);
    });
    const unsubscribeTemplates = checklistTemplateRepository.subscribe((list) => {
      setTemplates(list);
    });
    return () => {
      unsubscribeImporters();
      unsubscribeMaster();
      unsubscribeUsers();
      unsubscribeTemplates();
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (importerDropdownRef.current && !importerDropdownRef.current.contains(e.target as Node)) {
        setIsImporterDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsImporterDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleSelectImporter = (importer: ImporterRecord) => {
    setFormData((prev) => {
      const nextPais = importer.pais || '';
      const shouldSyncDestino = !prev.paisDestino || prev.paisDestino === prev.pais;
      return {
        ...prev,
        cliente: importer.cliente,
        pais: nextPais,
        paisDestino: shouldSyncDestino && nextPais ? nextPais : prev.paisDestino,
        nomeContato: importer.nomeContato || '',
        numeroContato: importer.numeroContato || '',
        emailContato: importer.emailContato || '',
      };
    });

    setValidationResult((prev) => {
      if (!prev.errors.cliente && !prev.errors.paisDestino) return prev;
      const newErrors = { ...prev.errors };
      delete newErrors.cliente;
      if (importer.pais) delete newErrors.paisDestino;
      return { isValid: Object.keys(newErrors).length === 0, errors: newErrors };
    });

    setAutoFilledNotice(`Dados de "${importer.cliente}" preenchidos pela base`);
    setIsImporterDropdownOpen(false);
    setShowAllImporters(false);
  };

  const handleDeleteImporter = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    importerRepository.delete(id);
  };

  const filteredImporters = React.useMemo(() => {
    const q = (formData.cliente || '').trim().toLowerCase();
    if (showAllImporters || !q) return importers;
    return importers.filter(
      (imp) =>
        (imp.codigoSenior || '').toLowerCase().includes(q) ||
        imp.cliente.toLowerCase().includes(q) ||
        (imp.nomeFantasia || '').toLowerCase().includes(q) ||
        imp.pais.toLowerCase().includes(q) ||
        imp.nomeContato.toLowerCase().includes(q)
    );
  }, [importers, formData.cliente, showAllImporters]);

  const handleFieldChange = (field: keyof ExportProcess, value: any) => {
    setFormData((prev) => {
      const updated = { ...prev, [field]: value };

      if (field === 'pais') {
        if (!prev.paisDestino || prev.paisDestino === prev.pais) {
          updated.paisDestino = value;
        }
      }

      if (
        field === 'valorFOB' ||
        field === 'freteEstimado' ||
        field === 'seguroEstimado' ||
        field === 'freteRealizado' ||
        field === 'seguroRealizado' ||
        field === 'frete' ||
        field === 'seguro'
      ) {
        const fin = resolveProcessFinancials(updated);
        updated.valorFOB = fin.valorFOB;
        updated.freteEstimado = fin.freteEstimado;
        updated.seguroEstimado = fin.seguroEstimado;
        updated.valorCIFEstimado = fin.valorCIFEstimado;
        updated.freteRealizado = fin.freteRealizado;
        updated.seguroRealizado = fin.seguroRealizado;
        updated.valorCIFRealizado = fin.valorCIFRealizado;
        updated.frete = fin.freteVigente;
        updated.seguro = fin.seguroVigente;
        updated.valorCIF = fin.valorCIFVigente;
      }

      if (field === 'modal') {
        if (value !== 'MARITIMO') {
          updated.equipamentoQtd = '';
          updated.equipamentoTamanho = '';
          updated.equipamentoTipo = '';
        }
        if (!isEditing && !templateManuallyPicked) {
          const matchedTpl = checklistTemplateRepository.getTemplateForModal(value as TransportModal);
          setSelectedTemplateId(matchedTpl.id);
        }
      }

      return updated;
    });

    if (validationResult.errors[field]) {
      setValidationResult((prev) => {
        const newErrors = { ...prev.errors };
        delete newErrors[field];
        return { isValid: Object.keys(newErrors).length === 0, errors: newErrors };
      });
    }
  };

  // Master Data select options
  const productOptions: MasterSelectOption[] = React.useMemo(
    () =>
      masterStore.produtos.map((p) => ({
        id: p.id,
        label: p.nome,
        subtitle: [p.codigo ? `Cód: ${p.codigo}` : '', p.ncm ? `NCM: ${p.ncm}` : '', p.descricao]
          .filter(Boolean)
          .join(' • '),
        tag: p.ncm || p.codigo,
        payload: p,
      })),
    [masterStore.produtos]
  );

  const countryOptions: MasterSelectOption[] = React.useMemo(
    () =>
      masterStore.paises.map((c) => ({
        id: c.id,
        label: c.nome,
        subtitle: c.exigenciasComuns || 'País cadastrado para exportação',
        tag: c.moedaPadrao || c.codigoIso,
        payload: c,
      })),
    [masterStore.paises]
  );

  const portOptions: MasterSelectOption[] = React.useMemo(
    () =>
      masterStore.portos.map((pt) => ({
        id: pt.id,
        label: pt.nome,
        subtitle: `${pt.pais} • ${pt.modal}`,
        tag: pt.codigo || pt.modal,
        payload: pt,
      })),
    [masterStore.portos]
  );

  const forwarderOptions: MasterSelectOption[] = React.useMemo(
    () =>
      masterStore.agentesCarga.map((a) => ({
        id: a.id,
        label: a.nome,
        subtitle: [a.contato, a.email, a.telefone].filter(Boolean).join(' • '),
        tag: a.pracaOuModal,
        payload: a,
      })),
    [masterStore.agentesCarga]
  );

  const carrierOptions: MasterSelectOption[] = React.useMemo(
    () =>
      masterStore.transportadoras.map((t) => ({
        id: t.id,
        label: t.nome,
        subtitle: [t.contato, t.email, t.telefone].filter(Boolean).join(' • '),
        tag: t.pracaOuModal,
        payload: t,
      })),
    [masterStore.transportadoras]
  );

  const brokerOptions: MasterSelectOption[] = React.useMemo(
    () =>
      masterStore.despachantes.map((d) => ({
        id: d.id,
        label: d.nome,
        subtitle: [d.contato, d.email, d.telefone].filter(Boolean).join(' • '),
        tag: d.pracaOuModal,
        payload: d,
      })),
    [masterStore.despachantes]
  );

  const handleProformaFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setProformaError(null);
    setProformaFeedback(null);

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setProformaError('Por favor, selecione um arquivo no formato PDF.');
      return;
    }

    if (file.size > 4 * 1024 * 1024) {
      setProformaError('O arquivo PDF excede o limite de 4 MB para armazenamento local.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        const uploaded: ProformaFile = {
          name: file.name,
          dataUrl: reader.result,
          size: formatFileSize(file.size),
          uploadedAt: formatOperationalDateTimeBR(),
          saved: false,
        };
        setFormData((prev) => ({ ...prev, proforma: uploaded }));
      }
    };
    reader.readAsDataURL(file);

    // Reset input value so re-uploading same file triggers onChange
    e.target.value = '';
  };

  const handleSaveProforma = () => {
    if (!formData.proforma) {
      setProformaError('Anexe um arquivo PDF de Proforma antes de salvar.');
      return;
    }

    const savedProforma: ProformaFile = {
      ...formData.proforma,
      saved: true,
    };

    setFormData((prev) => ({
      ...prev,
      proforma: savedProforma,
      ...(isEditing ? { atualizadoPor: activeUserName } : {}),
    }));

    if (isEditing && formData.id && formData.id !== 'AUTO' && onQuickSaveProforma) {
      onQuickSaveProforma(formData.id, savedProforma);
    }

    setProformaError(null);
    setProformaFeedback('Arquivo PROFORMA salvo com sucesso!');
  };

  const handleRemoveProforma = () => {
    setFormData((prev) => ({ ...prev, proforma: undefined }));
    setProformaError(null);
    setProformaFeedback(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = validateExportProcess(formData);
    setValidationResult(result);

    if (!result.isValid) {
      return;
    }

    let initialChecklist = formData.checklist;
    if (!isEditing && (!initialChecklist || initialChecklist.length === 0)) {
      const baseChecklist = checklistTemplateRepository.instantiateChecklist(
        selectedTemplateId,
        formData.responsavel || activeUserName,
        formData.embarque || formData.previsao
      );
      const moduleItems = selectedModuleIds.flatMap((modId) =>
        checklistTemplateRepository.instantiateChecklist(
          modId,
          formData.responsavel || activeUserName,
          formData.embarque || formData.previsao
        )
      );
      const existingTitles = new Set(baseChecklist.map((i) => i.title.trim().toLowerCase()));
      initialChecklist = [
        ...baseChecklist,
        ...moduleItems.filter((m) => !existingTitles.has(m.title.trim().toLowerCase())),
      ];
    }

    const isMaritimo = (formData.modal || 'MARITIMO') === 'MARITIMO';
    const fin = resolveProcessFinancials(formData);
    const payload: Partial<ExportProcess> = {
      ...formData,
      equipamentoQtd: isMaritimo ? formData.equipamentoQtd : '',
      equipamentoTamanho: isMaritimo ? formData.equipamentoTamanho : '',
      equipamentoTipo: isMaritimo ? formData.equipamentoTipo : '',
      valorFOB: fin.valorFOB,
      freteEstimado: fin.freteEstimado,
      seguroEstimado: fin.seguroEstimado,
      valorCIFEstimado: fin.valorCIFEstimado,
      freteRealizado: fin.freteRealizado,
      seguroRealizado: fin.seguroRealizado,
      valorCIFRealizado: fin.valorCIFRealizado,
      frete: fin.freteVigente,
      seguro: fin.seguroVigente,
      valorCIF: fin.valorCIFVigente,
      proforma: formData.proforma ? { ...formData.proforma, saved: true } : undefined,
      checklist: initialChecklist,
      checklistTemplateId: selectedTemplateId,
    };

    onSave(payload as ExportProcess, financialNote.trim() || undefined);
  };

  const showStep1 = activeStep === 1 || activeStep === 0;
  const showStep2 = activeStep === 2 || activeStep === 0;
  const showStep3 = activeStep === 3 || activeStep === 0;
  const showStep4 = activeStep === 4 || activeStep === 0;

  const equipmentSummary = [
    formData.equipamentoQtd ? `${formData.equipamentoQtd}x` : '',
    formData.equipamentoTamanho ? (formData.equipamentoTamanho === 'LCL' ? 'LCL' : `${formData.equipamentoTamanho}'`) : '',
    formData.equipamentoTipo || '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="space-y-6 animate-fadeIn pb-16">
      {/* Top Header */}
      <div className="bg-zinc-950 p-5 rounded-2xl border border-zinc-800 shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <button
            onClick={onCancel}
            className="p-2.5 rounded-xl text-zinc-400 hover:text-yellow-400 hover:bg-zinc-900 transition-colors cursor-pointer border border-zinc-800"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-xl font-black text-white tracking-tight">
              {isEditing ? `Editar Processo ${formData.id}` : 'Novo Processo de Exportação'}
            </h2>
            <p className="text-xs text-zinc-400">
              Preencha os dados operacionais, Proforma, cargas, equipamentos e prazos do processo
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-3 w-full sm:w-auto justify-end">
          <OutlinedButton onClick={onCancel} className="!border-zinc-700 !text-zinc-300 hover:!border-zinc-500">
            Cancelar
          </OutlinedButton>
          <PrimaryButton icon={<Save className="w-4 h-4" />} onClick={handleSubmit}>
            {isEditing ? 'Salvar Alterações' : 'Cadastrar Processo'}
          </PrimaryButton>
        </div>
      </div>

      {/* Validation Errors Alert */}
      {!validationResult.isValid && (
        <div className="p-4 bg-rose-950/80 border border-rose-600/80 rounded-2xl text-rose-200 text-xs space-y-2.5 animate-slideUp">
          <div className="flex items-center space-x-2 font-black uppercase text-rose-400">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>Erros de Validação Encontrados:</span>
          </div>
          <ul className="list-disc list-inside space-y-1 text-rose-300 font-semibold pl-2">
            {Object.values(validationResult.errors).map((err, idx) => (
              <li key={idx}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Multi-Step Wizard Tabs + All Fields View */}
      <div className="flex items-center justify-between bg-zinc-950 p-2 rounded-2xl border border-zinc-800 shadow-sm text-xs font-bold gap-1.5 overflow-x-auto">
        {[
          { step: 0, label: 'Todos os Campos', icon: Layers },
          { step: 1, label: '1. Identificação & Proforma', icon: Building2 },
          { step: 2, label: '2. Logística & Equipamentos', icon: Ship },
          { step: 3, label: '3. Valoração FOB & CIF', icon: DollarSign },
          { step: 4, label: '4. Datas & Prazos', icon: Calendar },
        ].map((s) => {
          const Icon = s.icon;
          const isActive = activeStep === s.step;
          return (
            <button
              key={s.step}
              type="button"
              onClick={() => setActiveStep(s.step)}
              className={`flex-1 flex items-center justify-center space-x-2 py-3 px-3 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-yellow-400 text-black font-black shadow-md'
                  : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{s.label}</span>
              <span className="sm:hidden">{s.step === 0 ? 'Tudo' : s.step}</span>
            </button>
          );
        })}
      </div>

      {/* Form Steps Container */}
      <form onSubmit={handleSubmit} className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 shadow-md space-y-8 text-xs">
        {/* STEP 1: IDENTIFICAÇÃO DO CLIENTE, PROFORMA, CARGA(S) & RESPONSÁVEIS */}
        {showStep1 && (
          <div className="space-y-4 animate-fadeIn">
            <h3 className="text-sm font-black text-yellow-400 uppercase tracking-wider border-b border-zinc-800 pb-2">
              1. Identificação do Cliente, Proforma e Carga(s)
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block font-black text-zinc-200 uppercase text-[11px] tracking-wider mb-1.5">
                  ID / Nome Personalizado do Processo *
                </label>
                <input
                  type="text"
                  value={formData.id === 'AUTO' ? '' : formData.id || ''}
                  onChange={(e) => handleFieldChange('id', e.target.value)}
                  placeholder="Ex: EX-2026-001 ou LOTE-JAPAO-2026"
                  className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-extrabold text-yellow-400 placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
                />
                <p className="text-[11px] text-zinc-400 mt-1">
                  Campo editável e personalizado. Deixe em branco para que o sistema gere um código automático.
                </p>
              </div>

              <div ref={importerDropdownRef} className="relative">
                <div className="flex items-center justify-between mb-1.5 gap-2">
                  <label className="block font-black text-zinc-200 uppercase text-[11px] tracking-wider">
                    Cliente Importador *
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAllImporters(true);
                      setIsImporterDropdownOpen((prev) => !prev);
                    }}
                    className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-yellow-400/15 hover:bg-yellow-400/25 border border-yellow-400/30 text-yellow-400 font-black text-[10px] uppercase tracking-wider cursor-pointer transition-colors"
                  >
                    <Database className="w-3 h-3" />
                    <span>Base ({importers.length})</span>
                    <ChevronDown
                      className={`w-3 h-3 transition-transform ${isImporterDropdownOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                </div>

                <div className="relative">
                  <input
                    type="text"
                    value={formData.cliente || ''}
                    onFocus={() => {
                      if (importers.length > 0 && !formData.cliente) {
                        setShowAllImporters(true);
                        setIsImporterDropdownOpen(true);
                      }
                    }}
                    onChange={(e) => {
                      handleFieldChange('cliente', e.target.value);
                      setShowAllImporters(false);
                      setAutoFilledNotice(null);
                      if (importers.length > 0) {
                        setIsImporterDropdownOpen(true);
                      }
                    }}
                    placeholder="Digite novo importador ou selecione da base..."
                    className={`w-full p-3 pr-10 bg-zinc-900 border rounded-xl font-bold text-white placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all ${
                      validationResult.errors.cliente ? 'border-rose-500 ring-1 ring-rose-500' : 'border-zinc-700'
                    }`}
                  />
                  <button
                    type="button"
                    title="Abrir lista da base de importadores"
                    onClick={() => {
                      setShowAllImporters(true);
                      setIsImporterDropdownOpen((prev) => !prev);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-zinc-400 hover:text-yellow-400 hover:bg-zinc-800 transition-colors cursor-pointer"
                  >
                    <ChevronDown
                      className={`w-4 h-4 transition-transform ${isImporterDropdownOpen ? 'rotate-180 text-yellow-400' : ''}`}
                    />
                  </button>
                </div>

                {autoFilledNotice ? (
                  <p className="text-[11px] text-emerald-400 font-bold mt-1 flex items-center space-x-1">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{autoFilledNotice}</span>
                  </p>
                ) : (
                  <p className="text-[10px] text-zinc-400 mt-1">
                    Selecione um cliente da base para preencher País e Contatos automaticamente, ou digite um novo para salvar ao cadastrar.
                  </p>
                )}

                {isImporterDropdownOpen && (
                  <div className="absolute left-0 right-0 z-40 mt-1.5 bg-zinc-950 border border-yellow-400/50 rounded-2xl shadow-2xl overflow-hidden">
                    <div className="px-3.5 py-2 bg-black border-b border-zinc-800 flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black text-yellow-400 uppercase tracking-wider flex items-center space-x-1.5">
                        <Database className="w-3.5 h-3.5" />
                        <span>Base de Importadores ({filteredImporters.length})</span>
                      </span>
                      {!showAllImporters && formData.cliente && importers.length > filteredImporters.length && (
                        <button
                          type="button"
                          onClick={() => setShowAllImporters(true)}
                          className="text-[10px] font-bold text-zinc-300 hover:text-yellow-400 underline cursor-pointer"
                        >
                          Ver todos ({importers.length})
                        </button>
                      )}
                    </div>

                    {filteredImporters.length === 0 ? (
                      <div className="p-4 text-center space-y-1">
                        <p className="text-xs font-bold text-zinc-300">
                          Nenhum importador encontrado na base para &ldquo;{formData.cliente}&rdquo;.
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          Continue digitando e preencha País e Contatos: ele será salvo automaticamente na base ao salvar o processo.
                        </p>
                      </div>
                    ) : (
                      <div className="max-h-64 overflow-y-auto divide-y divide-zinc-800/80">
                        {filteredImporters.map((imp) => (
                          <div
                            key={imp.id}
                            onClick={() => handleSelectImporter(imp)}
                            className="px-3.5 py-2.5 hover:bg-zinc-900 cursor-pointer transition-colors flex items-start justify-between gap-2 group"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center space-x-2 flex-wrap">
                                {imp.codigoSenior && (
                                  <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-700 text-zinc-300 font-mono font-bold text-[10px]">
                                    Senior: {imp.codigoSenior}
                                  </span>
                                )}
                                <span className="font-black text-white group-hover:text-yellow-400 text-xs transition-colors">
                                  {imp.cliente}
                                </span>
                                {imp.nomeFantasia && (
                                  <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-700 text-zinc-300 font-bold text-[10px]">
                                    {imp.nomeFantasia}
                                  </span>
                                )}
                                {imp.tipoPessoa && (
                                  <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-700 text-zinc-200 font-black text-[10px]">
                                    {imp.tipoPessoa}
                                  </span>
                                )}
                                {imp.pais && (
                                  <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-yellow-400 font-bold text-[10px]">
                                    {imp.pais}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-zinc-400 truncate">
                                {[imp.nomeContato, imp.numeroContato, imp.emailContato]
                                  .filter(Boolean)
                                  .join(' • ') || 'Sem dados de contato salvos'}
                              </p>
                            </div>

                            <button
                              type="button"
                              title="Remover importador da base"
                              onClick={(e) => handleDeleteImporter(e, imp.id)}
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 transition-colors shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block font-black text-zinc-200 uppercase text-[11px] tracking-wider mb-1.5">
                  Empresa Exportadora *
                </label>
                <input
                  type="text"
                  value={formData.empresa || ''}
                  onChange={(e) => handleFieldChange('empresa', e.target.value)}
                  placeholder="Ex: Marlon Bonilha Ltda"
                  className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
                />
              </div>

              <MasterSelectInput
                label="País"
                accentLabel
                value={formData.pais || ''}
                onChangeText={(val) => handleFieldChange('pais', val)}
                onSelectOption={(opt) => {
                  const c = opt.payload;
                  setFormData((prev) => ({
                    ...prev,
                    pais: c.nome,
                    paisDestino: !prev.paisDestino || prev.paisDestino === prev.pais ? c.nome : prev.paisDestino,
                    moeda: c.moedaPadrao || prev.moeda,
                  }));
                }}
                options={countryOptions}
                placeholder="Ex: Japão, Estados Unidos, Alemanha..."
              />

              <div>
                <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
                  Nome do Contato
                </label>
                <input
                  type="text"
                  value={formData.nomeContato || ''}
                  onChange={(e) => handleFieldChange('nomeContato', e.target.value)}
                  placeholder="Ex: Kenji Takahashi"
                  className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
                />
              </div>

              <div>
                <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
                  N° de Contato
                </label>
                <input
                  type="text"
                  value={formData.numeroContato || ''}
                  onChange={(e) => handleFieldChange('numeroContato', e.target.value)}
                  placeholder="Ex: +81 3-1234-5678 / (43) 99999-9999"
                  className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
                />
              </div>

              <div>
                <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
                  E-mail
                </label>
                <input
                  type="email"
                  value={formData.emailContato || ''}
                  onChange={(e) => handleFieldChange('emailContato', e.target.value)}
                  placeholder="Ex: contato@cliente.com"
                  className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
                />
              </div>

              {/* PROFORMA (PDF UPLOAD, SAVE & IN-APP VIEWER) */}
              <div className="md:col-span-2 p-4 rounded-2xl bg-zinc-900/80 border border-zinc-800 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label className="flex items-center space-x-2 font-black text-yellow-400 uppercase text-[11px] tracking-wider">
                    <FileText className="w-4 h-4" />
                    <span>PROFORMA (Orçamento em PDF)</span>
                  </label>

                  {formData.proforma && (
                    <span
                      className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                        formData.proforma.saved
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-yellow-400/15 text-yellow-300 border border-yellow-400/30'
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>{formData.proforma.saved ? 'Salvo no Processo' : 'Arquivo Anexado (Clique em Salvar)'}</span>
                    </span>
                  )}
                </div>

                <input
                  ref={proformaInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={handleProformaFileChange}
                  className="hidden"
                />

                {formData.proforma ? (
                  <div className="p-3.5 rounded-xl bg-black border border-zinc-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center space-x-3 min-w-0">
                      <div className="p-2.5 rounded-xl bg-yellow-400/15 text-yellow-400 shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-extrabold text-white text-xs truncate">{formData.proforma.name}</p>
                        <p className="text-[11px] text-zinc-400">
                          PDF {formData.proforma.size ? `• ${formData.proforma.size}` : ''}{' '}
                          {formData.proforma.uploadedAt ? `• Enviado em ${formData.proforma.uploadedAt}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => proformaInputRef.current?.click()}
                        className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-bold flex items-center space-x-1.5 cursor-pointer text-xs transition-colors"
                      >
                        <Upload className="w-3.5 h-3.5 text-yellow-400" />
                        <span>Substituir</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleSaveProforma}
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black flex items-center space-x-1.5 cursor-pointer text-xs transition-colors shadow-sm"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Salvar</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void downloadProformaRecord(formData.proforma!, formData.id)}
                        className="px-3 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-black flex items-center space-x-1.5 cursor-pointer text-xs transition-colors shadow-sm"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Baixar PDF</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleRemoveProforma}
                        title="Remover Proforma"
                        className="p-2 rounded-xl text-zinc-400 hover:text-rose-400 hover:bg-zinc-900 transition-colors cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-5 rounded-xl border-2 border-dashed border-zinc-700 bg-zinc-950/60 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="text-center sm:text-left">
                      <p className="font-bold text-zinc-200 text-xs">
                        Nenhum arquivo PROFORMA anexado a este processo
                      </p>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        Faça o upload do orçamento em PDF para salvar e baixar quando precisar.
                      </p>
                    </div>

                    <div className="flex items-center space-x-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => proformaInputRef.current?.click()}
                        className="px-4 py-2.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-black flex items-center space-x-2 cursor-pointer text-xs uppercase tracking-wider shadow-sm transition-colors"
                      >
                        <Upload className="w-4 h-4" />
                        <span>Anexar Arquivo PDF</span>
                      </button>
                    </div>
                  </div>
                )}

                {proformaError && (
                  <p className="text-[11px] text-rose-400 font-bold flex items-center space-x-1">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{proformaError}</span>
                  </p>
                )}

                {proformaFeedback && (
                  <p className="text-[11px] text-emerald-400 font-bold flex items-center space-x-1">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{proformaFeedback}</span>
                  </p>
                )}
              </div>

              {/* PRODUTO PRINCIPAL (AUTO-FILL DO CADASTRO ÚNICO) */}
              <div className="md:col-span-2">
                <MasterSelectInput
                  label="Produto Principal"
                  accentLabel
                  value={formData.produto || ''}
                  onChangeText={(val) => handleFieldChange('produto', val)}
                  onSelectOption={(opt) => {
                    const prod = opt.payload;
                    setFormData((prev) => ({
                      ...prev,
                      produto: prod.nome,
                      descricao: prod.descricao || prev.descricao,
                      cargas: prev.cargas ? prev.cargas : prod.nome,
                    }));
                  }}
                  options={productOptions}
                  placeholder="Selecione um produto cadastrado ou digite um novo..."
                  helperText="Selecione um item do Cadastro Único para preencher produto e descrição automaticamente."
                />
              </div>

              {/* CARGA(S) */}
              <div className="md:col-span-2">
                <label className="flex items-center space-x-1.5 font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
                  <Package className="w-3.5 h-3.5" />
                  <span>Carga(s)</span>
                </label>
                <textarea
                  rows={3}
                  value={formData.cargas || ''}
                  onChange={(e) => handleFieldChange('cargas', e.target.value)}
                  placeholder={'Ex: Carga 01 - Capacetes Evolution G8 / Carga 02 - Escapamentos V3\nOu liste uma carga por linha dentro deste mesmo quadro...'}
                  className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-medium text-white placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all leading-relaxed"
                />
                <p className="text-[11px] text-zinc-400 mt-1">
                  Insira todas as cargas juntas neste mesmo quadro, na frente ou na linha abaixo.
                </p>
              </div>

              <div>
                <label className="block font-black text-zinc-200 uppercase text-[11px] tracking-wider mb-1.5">
                  Peso Bruto Total (Kg) *
                </label>
                <FormattedNumberInput
                  value={formData.peso ?? 0}
                  onChange={(val) => handleFieldChange('peso', val)}
                  decimals={3}
                  placeholder="Ex: 1.000,000"
                  className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-black text-yellow-400 placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
                />
              </div>

              <div>
                <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
                  Total Previsto de M³
                </label>
                <input
                  type="text"
                  value={formData.totalPrevistoM3 || ''}
                  onChange={(e) => handleFieldChange('totalPrevistoM3', e.target.value)}
                  placeholder="Ex: 68,50 m³"
                  className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
                />
              </div>

              {/* ANALISTA RESPONSÁVEL - RESPONSÁVEL SELECIONÁVEL + RASTREABILIDADE */}
              <div className="md:col-span-2 p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-3">
                <span className="block font-black text-zinc-200 uppercase text-[11px] tracking-wider">
                  Analista Responsável & Rastreabilidade Automática
                </span>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="flex items-center space-x-1.5 font-black text-yellow-400 uppercase text-[10px] tracking-wider mb-1.5">
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Responsável pelo Processo *</span>
                    </label>
                    <select
                      value={formData.responsavel || activeUserName}
                      onChange={(e) => handleFieldChange('responsavel', e.target.value)}
                      className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all cursor-pointer"
                    >
                      {usersList.map((u) => (
                        <option key={u.id} value={u.name} className="bg-zinc-900 text-white">
                          {u.name} ({u.role})
                        </option>
                      ))}
                      {formData.responsavel &&
                        !usersList.some((u) => u.name === formData.responsavel) && (
                          <option value={formData.responsavel} className="bg-zinc-900 text-white">
                            {formData.responsavel}
                          </option>
                        )}
                    </select>
                    <p className="text-[10px] text-zinc-400 mt-1">
                      Analista exibido no Kanban e responsável pelas entregas.
                    </p>
                  </div>

                  <div>
                    <label className="flex items-center space-x-1.5 font-black text-zinc-300 uppercase text-[10px] tracking-wider mb-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-yellow-400" />
                      <span>Usuário de Criação</span>
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={isEditing ? formData.criadoPor || formData.responsavel || activeUserName : activeUserName}
                      className="w-full p-3 bg-black/70 border border-zinc-700 rounded-xl font-bold text-yellow-400 cursor-not-allowed text-xs"
                    />
                    <p className="text-[10px] text-zinc-400 mt-1">
                      {isEditing
                        ? 'Autor original do cadastro.'
                        : `Registrado automaticamente como ${activeUserName}.`}
                    </p>
                  </div>

                  <div>
                    <label className="flex items-center space-x-1.5 font-black text-zinc-300 uppercase text-[10px] tracking-wider mb-1.5">
                      <UserCog className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Última Alteração</span>
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={
                        isEditing
                          ? formData.atualizadoPor || 'Nenhuma alteração anterior'
                          : 'Será registrado após alterações'
                      }
                      className="w-full p-3 bg-black/70 border border-zinc-700 rounded-xl font-bold text-zinc-200 cursor-not-allowed text-xs"
                    />
                    <p className="text-[10px] text-zinc-400 mt-1">
                      {isEditing
                        ? `Atualizado para ${activeUserName} ao salvar.`
                        : 'Atualizado automaticamente em cada edição.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: LOGÍSTICA, MODAL, EQUIPAMENTOS & ROTAS */}
        {showStep2 && (
          <div className="space-y-4 animate-fadeIn">
            <h3 className="text-sm font-black text-yellow-400 uppercase tracking-wider border-b border-zinc-800 pb-2">
              2. Rota Internacional, Modal, Equipamentos & Booking
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <MasterSelectInput
                label="País de Destino"
                required
                value={formData.paisDestino || ''}
                onChangeText={(val) => handleFieldChange('paisDestino', val)}
                onSelectOption={(opt) => {
                  const c = opt.payload;
                  setFormData((prev) => ({
                    ...prev,
                    paisDestino: c.nome,
                    pais: prev.pais || c.nome,
                    moeda: c.moedaPadrao || prev.moeda,
                  }));
                  setValidationResult((prev) => {
                    if (!prev.errors.paisDestino) return prev;
                    const nextErrors = { ...prev.errors };
                    delete nextErrors.paisDestino;
                    return { isValid: Object.keys(nextErrors).length === 0, errors: nextErrors };
                  });
                }}
                options={countryOptions}
                hasError={Boolean(validationResult.errors.paisDestino)}
                placeholder="Ex: Japão, Alemanha, Estados Unidos, China..."
              />

              {/* MODAL (MARÍTIMO, AÉREO, RODOVIÁRIO) */}
              <div>
                <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
                  Modal *
                </label>
                <select
                  value={formData.modal || 'MARITIMO'}
                  onChange={(e) => handleFieldChange('modal', e.target.value as TransportModal)}
                  className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-black text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all cursor-pointer"
                >
                  <option value="MARITIMO" className="bg-zinc-900 text-white">MARÍTIMO</option>
                  <option value="AERO" className="bg-zinc-900 text-white">AÉREO</option>
                  <option value="RODOVIARIO" className="bg-zinc-900 text-white">RODOVIÁRIO</option>
                </select>
              </div>

              {/* EQUIPAMENTO(S) - EXIBIDO APENAS QUANDO O MODAL FOR MARÍTIMO */}
              {(formData.modal || 'MARITIMO') === 'MARITIMO' && (
                <div className="md:col-span-2 p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center space-x-1.5 font-black text-yellow-400 uppercase text-[11px] tracking-wider">
                      <Container className="w-3.5 h-3.5" />
                      <span>Equipamento(s)</span>
                    </label>
                    {equipmentSummary && (
                      <span className="px-2.5 py-0.5 rounded-md bg-yellow-400 text-black font-black text-[11px]">
                        {equipmentSummary}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <span className="block text-[10px] font-bold text-zinc-400 uppercase mb-1">
                        Quantidade (1 a 10)
                      </span>
                      <select
                        value={formData.equipamentoQtd || ''}
                        onChange={(e) => handleFieldChange('equipamentoQtd', e.target.value)}
                        className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all cursor-pointer"
                      >
                        <option value="" className="bg-zinc-900 text-zinc-400">Selecione (1 a 10)</option>
                        {Array.from({ length: 10 }, (_, idx) => String(idx + 1)).map((num) => (
                          <option key={num} value={num} className="bg-zinc-900 text-white">
                            {num}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <span className="block text-[10px] font-bold text-zinc-400 uppercase mb-1">
                        Modalidade / Tamanho
                      </span>
                      <select
                        value={formData.equipamentoTamanho || ''}
                        onChange={(e) => handleFieldChange('equipamentoTamanho', e.target.value)}
                        className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all cursor-pointer"
                      >
                        <option value="" className="bg-zinc-900 text-zinc-400">Selecione (LCL / 20 / 40)</option>
                        <option value="LCL" className="bg-zinc-900 text-white">LCL</option>
                        <option value="20" className="bg-zinc-900 text-white">20</option>
                        <option value="40" className="bg-zinc-900 text-white">40</option>
                      </select>
                    </div>

                    <div>
                      <span className="block text-[10px] font-bold text-zinc-400 uppercase mb-1">
                        Tipo de Equipamento
                      </span>
                      <select
                        value={formData.equipamentoTipo || ''}
                        onChange={(e) => handleFieldChange('equipamentoTipo', e.target.value)}
                        className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all cursor-pointer"
                      >
                        <option value="" className="bg-zinc-900 text-zinc-400">Selecione (DRY / HC)</option>
                        <option value="DRY" className="bg-zinc-900 text-white">DRY</option>
                        <option value="HC" className="bg-zinc-900 text-white">HC</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              <MasterSelectInput
                label="Porto / Local de Origem"
                required
                value={formData.portoOrigem || ''}
                onChangeText={(val) => handleFieldChange('portoOrigem', val)}
                onSelectOption={(opt) => handleFieldChange('portoOrigem', opt.payload.nome)}
                options={portOptions}
                placeholder="Ex: Porto de Santos - SP"
              />

              <MasterSelectInput
                label="Porto de Embarque"
                accentLabel
                value={formData.portoEmbarque || ''}
                onChangeText={(val) => handleFieldChange('portoEmbarque', val)}
                onSelectOption={(opt) => handleFieldChange('portoEmbarque', opt.payload.nome)}
                options={portOptions}
                placeholder="Ex: Porto de Paranaguá - PR / Terminal TCP"
              />

              <MasterSelectInput
                label="Porto / Local de Destino"
                required
                value={formData.portoDestino || ''}
                onChangeText={(val) => handleFieldChange('portoDestino', val)}
                onSelectOption={(opt) => handleFieldChange('portoDestino', opt.payload.nome)}
                options={portOptions}
                placeholder="Ex: Porto de Yokohama"
              />

              <div>
                <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
                  Booking
                </label>
                <input
                  type="text"
                  value={formData.booking || ''}
                  onChange={(e) => handleFieldChange('booking', e.target.value)}
                  placeholder="Ex: BKG-MAEU-9948210"
                  className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
                />
              </div>

              <div>
                <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
                  Free Time
                </label>
                <input
                  type="text"
                  value={formData.freeTime || ''}
                  onChange={(e) => handleFieldChange('freeTime', e.target.value)}
                  placeholder="Ex: 14 dias (Demurrage / Detention)"
                  className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
                />
              </div>

              <MasterSelectInput
                label="Despachante Alfandegário"
                value={formData.despachante || ''}
                onChangeText={(val) => handleFieldChange('despachante', val)}
                onSelectOption={(opt) => handleFieldChange('despachante', opt.payload.nome)}
                options={brokerOptions}
                placeholder="Ex: Comex Alpha Despachos"
              />

              <MasterSelectInput
                label="Agente de Carga (Forwarder)"
                value={formData.forwarder || ''}
                onChangeText={(val) => handleFieldChange('forwarder', val)}
                onSelectOption={(opt) => handleFieldChange('forwarder', opt.payload.nome)}
                options={forwarderOptions}
                placeholder="Ex: Maersk Logistics Line"
              />

              <MasterSelectInput
                label="Transportadora Rodoviária / Coleta"
                accentLabel
                value={formData.transportadora || ''}
                onChangeText={(val) => handleFieldChange('transportadora', val)}
                onSelectOption={(opt) => handleFieldChange('transportadora', opt.payload.nome)}
                options={carrierOptions}
                placeholder="Ex: Expresso Mercosul Logística"
              />
            </div>
          </div>
        )}

        {/* STEP 3: VALORAÇÃO FINANCEIRA (FOB, FRETE/SEGURO ESTIMADOS & REALIZADOS, CIF AUTOMÁTICO) */}
        {showStep3 && (() => {
          const fin = resolveProcessFinancials(formData);
          const currencyCode = formData.moeda || 'USD';
          const formatCurr = (val: number) => {
            try {
              return new Intl.NumberFormat('pt-BR', {
                style: 'currency',
                currency: currencyCode,
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              }).format(val || 0);
            } catch {
              return `${currencyCode} ${(val || 0).toFixed(2)}`;
            }
          };
          const desvioCIF =
            fin.valorCIFRealizado !== undefined
              ? fin.valorCIFRealizado - fin.valorCIFEstimado
              : 0;

          return (
            <div className="space-y-5 animate-fadeIn">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-800 pb-2">
                <h3 className="text-sm font-black text-yellow-400 uppercase tracking-wider">
                  3. Composição de Preço, Frete, Seguro &amp; CIF Automático
                </h3>
                <span className="text-[11px] text-zinc-400">
                  Cálculo automático: CIF = FOB + Frete + Seguro
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block font-black text-zinc-200 uppercase text-[11px] tracking-wider mb-1.5">
                    Incoterm *
                  </label>
                  <select
                    value={formData.incoterm || 'FOB'}
                    onChange={(e) => handleFieldChange('incoterm', e.target.value as Incoterm)}
                    className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-black text-yellow-400 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all cursor-pointer"
                  >
                    {masterStore.incoterms.map((inc) => (
                      <option key={inc.id} value={inc.codigo} className="bg-zinc-900 text-white">
                        {inc.codigo} — {inc.nome}
                      </option>
                    ))}
                  </select>
                  {(() => {
                    const activeInc = masterStore.incoterms.find((i) => i.codigo === formData.incoterm);
                    return activeInc ? (
                      <p className="text-[10px] text-zinc-400 mt-1">{activeInc.resumo}</p>
                    ) : null;
                  })()}
                </div>

                <div>
                  <label className="block font-black text-zinc-200 uppercase text-[11px] tracking-wider mb-1.5">
                    Moeda *
                  </label>
                  <select
                    value={currencyCode}
                    onChange={(e) => handleFieldChange('moeda', e.target.value as Currency)}
                    className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-black text-yellow-400 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all cursor-pointer"
                  >
                    <option value="USD" className="bg-zinc-900 text-white">USD ($ - Dólar Norte-Americano)</option>
                    <option value="EUR" className="bg-zinc-900 text-white">EUR (€ - Euro)</option>
                    <option value="BRL" className="bg-zinc-900 text-white">BRL (R$ - Real Brasileiro)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
                    Valor FOB ({currencyCode}) *
                  </label>
                  <FormattedNumberInput
                    value={formData.valorFOB ?? 0}
                    onChange={(val) => handleFieldChange('valorFOB', val)}
                    decimals={2}
                    placeholder="Ex: 50.000,00"
                    className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-black text-yellow-400 placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
                  />
                </div>
              </div>

              {/* Previsto (Estimado) vs Realizado (Efetivo) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Previsto / Estimado */}
                <div className="p-4 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-3">
                  <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                    <span className="font-black text-amber-300 uppercase text-[11px] tracking-wider">
                      1. Valores Previstos (Estimados)
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-black uppercase">
                      Planejamento
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-zinc-300 text-[11px] mb-1">
                        Frete Estimado ({currencyCode})
                      </label>
                      <FormattedNumberInput
                        value={formData.freteEstimado ?? 0}
                        onChange={(val) => handleFieldChange('freteEstimado', val)}
                        decimals={2}
                        placeholder="Ex: 3.500,00"
                        className="w-full p-2.5 bg-zinc-950 border border-zinc-700 rounded-xl font-bold text-white focus:border-yellow-400 text-xs"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-zinc-300 text-[11px] mb-1">
                        Seguro Estimado ({currencyCode})
                      </label>
                      <FormattedNumberInput
                        value={formData.seguroEstimado ?? 0}
                        onChange={(val) => handleFieldChange('seguroEstimado', val)}
                        decimals={2}
                        placeholder="Ex: 450,00"
                        className="w-full p-2.5 bg-zinc-950 border border-zinc-700 rounded-xl font-bold text-white focus:border-yellow-400 text-xs"
                      />
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-black/70 border border-zinc-800 flex items-center justify-between">
                    <div>
                      <span className="block text-[10px] font-bold uppercase text-zinc-400">
                        Valor CIF Previsto (Automático)
                      </span>
                      <span className="text-[10px] text-zinc-500">
                        FOB + Frete Estimado + Seguro Estimado
                      </span>
                    </div>
                    <span className="text-sm font-black text-amber-300 tabular-nums">
                      {formatCurr(
                        calculateCIF(
                          fin.valorFOB,
                          fin.freteEstimado,
                          fin.seguroEstimado
                        )
                      )}
                    </span>
                  </div>
                </div>

                {/* Realizado / Efetivo */}
                <div className="p-4 rounded-2xl bg-zinc-900/70 border border-emerald-500/30 space-y-3">
                  <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                    <span className="font-black text-emerald-300 uppercase text-[11px] tracking-wider">
                      2. Valores Realizados (Efetivos)
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-black uppercase">
                      {fin.hasRealizado ? 'Lançado' : 'Opcional / Pendente'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block font-bold text-zinc-300 text-[11px]">
                          Frete Realizado ({currencyCode})
                        </label>
                        {formData.freteRealizado !== undefined && (
                          <button
                            type="button"
                            onClick={() => handleFieldChange('freteRealizado', undefined)}
                            className="text-[10px] text-zinc-400 hover:text-rose-400 cursor-pointer"
                          >
                            Limpar
                          </button>
                        )}
                      </div>
                      <OptionalFormattedNumberInput
                        value={formData.freteRealizado}
                        onChange={(val) => handleFieldChange('freteRealizado', val)}
                        decimals={2}
                        placeholder="Opcional — ainda não fechado"
                        className="w-full p-2.5 bg-zinc-950 border border-zinc-700 rounded-xl font-bold text-emerald-300 placeholder:text-zinc-500 focus:border-emerald-400 text-xs"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block font-bold text-zinc-300 text-[11px]">
                          Seguro Realizado ({currencyCode})
                        </label>
                        {formData.seguroRealizado !== undefined && (
                          <button
                            type="button"
                            onClick={() => handleFieldChange('seguroRealizado', undefined)}
                            className="text-[10px] text-zinc-400 hover:text-rose-400 cursor-pointer"
                          >
                            Limpar
                          </button>
                        )}
                      </div>
                      <OptionalFormattedNumberInput
                        value={formData.seguroRealizado}
                        onChange={(val) => handleFieldChange('seguroRealizado', val)}
                        decimals={2}
                        placeholder="Opcional — ainda não fechado"
                        className="w-full p-2.5 bg-zinc-950 border border-zinc-700 rounded-xl font-bold text-emerald-300 placeholder:text-zinc-500 focus:border-emerald-400 text-xs"
                      />
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-black/70 border border-zinc-800 flex items-center justify-between gap-2">
                    <div>
                      <span className="block text-[10px] font-bold uppercase text-zinc-400">
                        Valor CIF Realizado (Automático)
                      </span>
                      <span className="text-[10px] text-zinc-500">
                        {fin.hasRealizado
                          ? `Desvio vs. Previsto: ${desvioCIF >= 0 ? '+' : ''}${formatCurr(desvioCIF)}`
                          : 'Preencha Frete ou Seguro realizado ao fechar os custos'}
                      </span>
                    </div>
                    <span
                      className={`text-sm font-black tabular-nums ${
                        fin.valorCIFRealizado !== undefined
                          ? 'text-emerald-300'
                          : 'text-zinc-500'
                      }`}
                    >
                      {fin.valorCIFRealizado !== undefined
                        ? formatCurr(fin.valorCIFRealizado)
                        : '—'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Resumo Vigente + Motivo da Alteração */}
              <div className="p-4 rounded-2xl bg-black border border-yellow-400/35 space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="block text-[10px] uppercase font-bold text-zinc-400">
                      FOB Informado
                    </span>
                    <span className="font-black text-white tabular-nums">
                      {formatCurr(fin.valorFOB)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase font-bold text-zinc-400">
                      Frete Vigente ({fin.freteRealizado !== undefined ? 'Realizado' : 'Estimado'})
                    </span>
                    <span className="font-black text-white tabular-nums">
                      {formatCurr(fin.freteVigente)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase font-bold text-zinc-400">
                      Seguro Vigente ({fin.seguroRealizado !== undefined ? 'Realizado' : 'Estimado'})
                    </span>
                    <span className="font-black text-white tabular-nums">
                      {formatCurr(fin.seguroVigente)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase font-bold text-yellow-400">
                      Valor CIF Vigente ({fin.hasRealizado ? 'Realizado' : 'Previsto'})
                    </span>
                    <span className="text-base font-black text-yellow-400 tabular-nums">
                      {formatCurr(fin.valorCIFVigente)}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-zinc-800">
                  <label className="block font-bold text-zinc-300 text-[11px] mb-1">
                    Observação / Motivo da Atualização Financeira (opcional — salvo no histórico)
                  </label>
                  <input
                    type="text"
                    value={financialNote}
                    onChange={(e) => setFinancialNote(e.target.value)}
                    placeholder="Ex: Cotação fechada com armador Maersk / Ajuste de apólice de seguro"
                    className="w-full p-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-white placeholder:text-zinc-500 text-xs"
                  />
                </div>
              </div>

              {/* Histórico Financeiro preservado */}
              {isEditing &&
                formData.historicoFinanceiro &&
                formData.historicoFinanceiro.length > 0 && (
                  <div className="p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-black text-zinc-200 uppercase text-[11px] tracking-wider flex items-center gap-1.5">
                        <History className="w-3.5 h-3.5 text-yellow-400" />
                        <span>Histórico de Alterações Financeiras ({formData.historicoFinanceiro.length})</span>
                      </span>
                      <span className="text-[10px] text-zinc-400">
                        Novas alterações são adicionadas sem apagar registros anteriores
                      </span>
                    </div>

                    <div className="max-h-44 overflow-y-auto divide-y divide-zinc-800/80 rounded-xl border border-zinc-800 bg-zinc-950">
                      {formData.historicoFinanceiro.map((entry) => (
                        <div key={entry.id} className="p-3 text-[11px] space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                                  entry.kind === 'REALIZADO'
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : entry.kind === 'INICIAL'
                                    ? 'bg-zinc-800 text-zinc-300'
                                    : 'bg-amber-500/20 text-amber-300'
                                }`}
                              >
                                {entry.kind}
                              </span>
                              <span className="font-bold text-white">{entry.author}</span>
                            </div>
                            <span className="text-zinc-400 font-mono">
                              {formatOperationalDateTimeBR(entry.timestamp)}
                            </span>
                          </div>
                          <p className="text-zinc-300 tabular-nums">
                            FOB: {entry.moeda} {entry.valorFOB.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} • Frete Est.: {entry.freteEstimado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            {entry.freteRealizado !== undefined
                              ? ` (Real.: ${entry.freteRealizado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`
                              : ''}{' '}
                            • Seguro Est.: {entry.seguroEstimado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            {entry.seguroRealizado !== undefined
                              ? ` (Real.: ${entry.seguroRealizado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`
                              : ''}{' '}
                            • CIF: <strong className="text-yellow-400">{entry.moeda} {entry.valorCIF.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
                          </p>
                          {entry.observacao && (
                            <p className="text-zinc-400 italic">{entry.observacao}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </div>
          );
        })()}

        {/* STEP 4: DATAS, PRAZOS, DEADLINES & OBS */}
        {showStep4 && (
          <div className="space-y-4 animate-fadeIn">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-800 pb-2">
              <h3 className="text-sm font-black text-yellow-400 uppercase tracking-wider">
                4. Status, Deadlines & Cronograma de Datas
              </h3>
              <span className="text-[11px] text-zinc-400">
                Digite no formato DD/MM/AAAA ou clique no ícone do calendário
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-black text-zinc-200 uppercase text-[11px] tracking-wider mb-1.5">
                  Status do Processo *
                </label>
                <select
                  value={formData.status || ProcessStatus.ABERTO}
                  onChange={(e) => handleFieldChange('status', e.target.value as ProcessStatus)}
                  className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all cursor-pointer"
                >
                  {Object.values(ProcessStatus).map((st) => (
                    <option key={st} value={st} className="bg-zinc-900 text-white">
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-black text-zinc-200 uppercase text-[11px] tracking-wider mb-1.5">
                  Data de Abertura *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <DatePickerInput
                    value={formData.abertura || ''}
                    onChange={(val) => handleFieldChange('abertura', val)}
                    hasError={Boolean(validationResult.errors.abertura)}
                    className="col-span-2"
                  />
                  <input
                    type="time"
                    value={formData.horaAbertura || '09:00'}
                    onChange={(e) => handleFieldChange('horaAbertura', e.target.value)}
                    className="p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
                  Data de Produção
                </label>
                <DatePickerInput
                  value={formData.dataProducao || ''}
                  onChange={(val) => handleFieldChange('dataProducao', val)}
                />
              </div>

              <div>
                <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
                  Data de Aprovação
                </label>
                <DatePickerInput
                  value={formData.dataAprovacao || ''}
                  onChange={(val) => handleFieldChange('dataAprovacao', val)}
                />
              </div>

              <div>
                <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
                  Data da Instrução
                </label>
                <DatePickerInput
                  value={formData.dataInstrucao || ''}
                  onChange={(val) => handleFieldChange('dataInstrucao', val)}
                />
              </div>

              <div>
                <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
                  Deadline Draft
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <DatePickerInput
                    value={formData.embarque || ''}
                    onChange={(val) => handleFieldChange('embarque', val)}
                    className="col-span-2"
                  />
                  <input
                    type="time"
                    value={formData.horaEmbarque || ''}
                    onChange={(e) => handleFieldChange('horaEmbarque', e.target.value)}
                    className="p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block font-black text-yellow-400 uppercase text-[11px] tracking-wider mb-1.5">
                  Deadline Carga
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <DatePickerInput
                    value={formData.previsao || ''}
                    onChange={(val) => handleFieldChange('previsao', val)}
                    className="col-span-2"
                  />
                  <input
                    type="time"
                    value={formData.horaPrevisao || ''}
                    onChange={(e) => handleFieldChange('horaPrevisao', e.target.value)}
                    className="p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
                  />
                </div>
              </div>

              {/* Previsão de Embarque vs Embarque Confirmado (Efetivo) — preservando ambas as datas */}
              <div className="md:col-span-2 p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="font-black text-sky-400 uppercase text-[11px] tracking-wider">
                    Planejamento vs. Realização de Embarque
                  </span>
                  <span className="text-[11px] text-zinc-400">
                    Ao confirmar a data efetiva, a previsão original permanece preservada no histórico e no calendário.
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-black text-sky-300 uppercase text-[11px] tracking-wider mb-1.5">
                      Previsão de Embarque (Planejada)
                    </label>
                    <DatePickerInput
                      value={formData.previsaoEmbarque || ''}
                      onChange={(val) => handleFieldChange('previsaoEmbarque', val)}
                    />
                  </div>

                  <div>
                    <label className="block font-black text-emerald-300 uppercase text-[11px] tracking-wider mb-1.5">
                      Embarque Confirmado (Data Efetiva)
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      <DatePickerInput
                        value={formData.dataEmbarqueEfetiva || ''}
                        onChange={(val) => handleFieldChange('dataEmbarqueEfetiva', val)}
                        className="col-span-2"
                      />
                      <input
                        type="time"
                        value={formData.horaEmbarqueEfetiva || ''}
                        onChange={(e) => handleFieldChange('horaEmbarqueEfetiva', e.target.value)}
                        className="p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-bold text-white focus:bg-black focus:ring-2 focus:ring-emerald-400 focus:border-emerald-400 text-xs transition-all"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {!isEditing && (
                <div className="md:col-span-2 p-4 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <label className="flex items-center space-x-2 font-black text-yellow-400 uppercase text-[11px] tracking-wider">
                      <ListChecks className="w-4 h-4" />
                      <span>Modelo de Checklist de Pendências Inicial</span>
                    </label>
                    <span className="text-[11px] text-zinc-400">
                      Selecionado automaticamente conforme o modal ({formData.modal || 'MARITIMO'})
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[10px] font-bold text-zinc-400 uppercase mb-1">
                        Modelo Base da Operação
                      </span>
                      <select
                        value={selectedTemplateId}
                        onChange={(e) => {
                          setSelectedTemplateId(e.target.value);
                          setTemplateManuallyPicked(true);
                        }}
                        className="w-full p-3 bg-zinc-950 border border-zinc-700 rounded-xl font-bold text-white focus:border-yellow-400 text-xs cursor-pointer"
                      >
                        {templates
                          .filter((t) => !t.isModule)
                          .map((t) => (
                            <option key={t.id} value={t.id} className="bg-zinc-900 text-white">
                              {t.name} ({t.items.length} tarefas)
                            </option>
                          ))}
                      </select>
                    </div>

                    <div>
                      <span className="block text-[10px] font-bold text-zinc-400 uppercase mb-1">
                        Módulos / Exigências Adicionais
                      </span>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {templates
                          .filter((t) => t.isModule)
                          .map((mod) => {
                            const checked = selectedModuleIds.includes(mod.id);
                            return (
                              <label
                                key={mod.id}
                                className={`inline-flex items-center space-x-2 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                                  checked
                                    ? 'bg-yellow-400/15 border-yellow-400/50 text-yellow-300'
                                    : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setSelectedModuleIds((prev) =>
                                      prev.includes(mod.id)
                                        ? prev.filter((id) => id !== mod.id)
                                        : [...prev, mod.id]
                                    )
                                  }
                                  className="accent-yellow-400"
                                />
                                <span>{mod.name}</span>
                              </label>
                            );
                          })}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="md:col-span-2">
                <label className="block font-black text-zinc-200 uppercase text-[11px] tracking-wider mb-1.5">
                  Observações Internas
                </label>
                <textarea
                  rows={4}
                  value={formData.observacoes || ''}
                  onChange={(e) => handleFieldChange('observacoes', e.target.value)}
                  placeholder="Anotações adicionais de compliance, câmbio, carta de crédito..."
                  className="w-full p-3 bg-zinc-900 border border-zinc-700 rounded-xl font-medium text-white placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all"
                />
              </div>
            </div>
          </div>
        )}

        {/* Form Wizard Navigation Buttons */}
        <div className="flex items-center justify-between pt-4 border-t border-zinc-800">
          <div>
            {activeStep > 1 && (
              <OutlinedButton
                type="button"
                onClick={() => setActiveStep(activeStep - 1)}
                className="!border-zinc-700 !text-zinc-300"
              >
                Etapa Anterior
              </OutlinedButton>
            )}
          </div>

          <div className="flex items-center space-x-2">
            {activeStep >= 1 && activeStep < 4 ? (
              <PrimaryButton type="button" onClick={() => setActiveStep(activeStep + 1)}>
                Próxima Etapa
              </PrimaryButton>
            ) : (
              <PrimaryButton type="submit" icon={<CheckCircle2 className="w-4 h-4" />}>
                {isEditing ? 'Salvar Processo' : 'Concluir Cadastro'}
              </PrimaryButton>
            )}
          </div>
        </div>
      </form>
    </div>
  );
};
