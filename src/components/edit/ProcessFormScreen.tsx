import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  ExportProcess,
  TransportModal,
  FormValidationResult,
  ProformaFile,
  ChecklistTemplate,
  ChecklistTemplateItem,
  ContainerSealItem,
  ProcessOrderItem,
} from '../../types/exportProcess';
import {
  validateExportProcess,
  resolveProcessFinancials,
} from '../../domain/usecases/exportUseCases';
import { generateSmartChecklistForProcess } from '../../domain/usecases/operationalRulesUseCases';
import { serverSyncService } from '../../data/sync/ServerSyncService';
import { readFileAsDataUrl } from '../../data/storage/FileBlobStore';
import { getErrorMessage } from '../../utils/errorUtils';
import { importerRepository, ImporterRecord } from '../../data/repository/ImporterRepository';
import {
  CountryMasterRecord,
  masterDataRepository,
  MasterDataStore,
  PartnerMasterRecord,
  PortMasterRecord,
  ProductMasterRecord,
} from '../../data/repository/MasterDataRepository';
import { checklistTemplateRepository } from '../../data/repository/ChecklistTemplateRepository';
import { userRepository, User } from '../../data/repository/UserRepository';
import { PrimaryButton, OutlinedButton } from '../common/Buttons';
import { MasterSelectOption } from '../common/MasterSelectInput';
import { formatOperationalDateTimeBR } from '../../utils/dateUtils';
import {
  buildInitialFormData,
  formatFileSize,
  ProcessFieldChangeHandler,
} from './form/processFormTypes';
import { ProcessIdentificationStep } from './form/ProcessIdentificationStep';
import { ProcessLogisticsStep } from './form/ProcessLogisticsStep';
import { ProcessFinancialsStep } from './form/ProcessFinancialsStep';
import { ProcessScheduleStep } from './form/ProcessScheduleStep';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  DollarSign,
  Layers,
  Save,
  Ship,
} from 'lucide-react';

interface ProcessFormScreenProps {
  initialProcess?: Partial<ExportProcess>;
  isEditing?: boolean;
  activeUserName: string;
  onSave: (
    process: Omit<ExportProcess, 'createdAt' | 'updatedAt'> | ExportProcess,
    financialNote?: string
  ) => Promise<void> | void;
  onQuickSaveProforma?: (processId: string, proforma: ProformaFile) => void;
  onCancel: () => void;
}

export const ProcessFormScreen: React.FC<ProcessFormScreenProps> = ({
  initialProcess,
  isEditing = false,
  activeUserName,
  onSave,
  onQuickSaveProforma,
  onCancel,
}) => {
  const [formData, setFormData] = useState<Partial<ExportProcess>>(() =>
    buildInitialFormData(initialProcess, isEditing, activeUserName)
  );

  const [financialNote, setFinancialNote] = useState('');
  const [activeStep, setActiveStep] = useState<number>(0);
  const [validationResult, setValidationResult] = useState<FormValidationResult>({
    isValid: true,
    errors: {},
  });
  const [proformaError, setProformaError] = useState<string | null>(null);
  const [proformaFeedback, setProformaFeedback] = useState<string | null>(null);

  const [importers, setImporters] = useState<ImporterRecord[]>(() =>
    importerRepository.getAll()
  );
  const [masterStore, setMasterStore] = useState<MasterDataStore>(() =>
    masterDataRepository.getStore()
  );
  const [usersList, setUsersList] = useState<User[]>(() => userRepository.getUsers());
  const [templates, setTemplates] = useState<ChecklistTemplate[]>(() =>
    checklistTemplateRepository.getAll()
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    () =>
      initialProcess?.checklistTemplateId ||
      checklistTemplateRepository.getTemplateForModal(
        (initialProcess?.modal || 'MARITIMO') as TransportModal
      ).id
  );
  const [templateManuallyPicked, setTemplateManuallyPicked] = useState(
    Boolean(initialProcess?.checklistTemplateId)
  );
  const [selectedModuleIds, setSelectedModuleIds] = useState<string[]>([]);
  const [useSmartChecklist, setUseSmartChecklist] = useState<boolean>(!isEditing);
  const [aiExtracting, setAiExtracting] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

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
      if (
        importerDropdownRef.current &&
        !importerDropdownRef.current.contains(e.target as Node)
      ) {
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
        codigoCliente: importer.codigoSenior || prev.codigoCliente || '',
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

  const handleAiExtractDocument = async (file: File) => {
    setAiExtracting(true);
    setAiNotice(null);
    setAiError(null);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const extracted = await serverSyncService.analyzeDocumentWithAi({
        fileName: file.name,
        mimeType: file.type || 'application/pdf',
        dataUrl,
      });

      setFormData((prev) => {
        const nextContainers: ContainerSealItem[] =
          Array.isArray(extracted.containers) && extracted.containers.length > 0
            ? extracted.containers.map((c, idx) => ({
                id: `cnt-ai-${Date.now()}-${idx}`,
                numero: (c.numero || '').toUpperCase(),
                lacre: c.lacre || '',
              }))
            : prev.containers || [];

        const nextItems: ProcessOrderItem[] =
          Array.isArray(extracted.itensPedido) && extracted.itensPedido.length > 0
            ? extracted.itensPedido.map((it, idx) => ({
                id: `item-ai-${Date.now()}-${idx}`,
                codigo: it.codigo || '',
                descricao: it.descricao || 'Item extraído',
                ncm: it.ncm || '',
                quantidade: Number(it.quantidade) || 1,
                precoUnitario: Number(it.precoUnitario) || 0,
                pesoUnitarioKg: Number(it.pesoUnitarioKg) || 0,
              }))
            : prev.itensPedido || [];

        const nextDraft: Partial<ExportProcess> = {
          ...prev,
          cliente: extracted.cliente || prev.cliente,
          codigoCliente: extracted.codigoCliente || prev.codigoCliente,
          pais: extracted.paisDestino || prev.pais,
          paisDestino: extracted.paisDestino || prev.paisDestino,
          portoOrigem: extracted.portoOrigem || prev.portoOrigem,
          portoDestino: extracted.portoDestino || prev.portoDestino,
          modal: extracted.modal || prev.modal,
          incoterm: extracted.incoterm || prev.incoterm,
          moeda: extracted.moeda || prev.moeda,
          valorFOB:
            extracted.valorFOB !== undefined && Number(extracted.valorFOB) > 0
              ? Number(extracted.valorFOB)
              : prev.valorFOB,
          freteEstimado:
            extracted.frete !== undefined && Number(extracted.frete) > 0
              ? Number(extracted.frete)
              : prev.freteEstimado,
          seguroEstimado:
            extracted.seguro !== undefined && Number(extracted.seguro) > 0
              ? Number(extracted.seguro)
              : prev.seguroEstimado,
          peso:
            extracted.pesoKg !== undefined && Number(extracted.pesoKg) > 0
              ? Number(extracted.pesoKg)
              : prev.peso,
          totalPrevistoM3: extracted.volumeM3 || prev.totalPrevistoM3,
          dueNumero: extracted.dueNumero || prev.dueNumero,
          nfeNumero: extracted.nfeNumero || prev.nfeNumero,
          nfeChave: extracted.nfeChave || prev.nfeChave,
          dataNf: extracted.dataNf || prev.dataNf,
          booking: extracted.booking || prev.booking,
          blNumero: extracted.blNumero || prev.blNumero,
          navioViagemVoo: extracted.navioViagemVoo || prev.navioViagemVoo,
          etd: extracted.etd || prev.etd,
          eta: extracted.eta || prev.eta,
          containers: nextContainers,
          itensPedido: nextItems,
          observacoes: extracted.observacoes
            ? `${prev.observacoes ? `${prev.observacoes}\n` : ''}${extracted.observacoes}`
            : prev.observacoes,
        };

        const fin = resolveProcessFinancials(nextDraft);
        return {
          ...nextDraft,
          valorFOB: fin.valorFOB,
          freteEstimado: fin.freteEstimado,
          seguroEstimado: fin.seguroEstimado,
          valorCIFEstimado: fin.valorCIFEstimado,
          frete: fin.freteVigente,
          seguro: fin.seguroVigente,
          valorCIF: fin.valorCIFVigente,
        };
      });

      setAiNotice(
        `Campos preenchidos via Gemini AI a partir de "${file.name}" (${extracted.documentTypeDetected || 'Documento'}). Revise antes de salvar.`
      );
    } catch (err: unknown) {
      setAiError(getErrorMessage(err, 'Erro ao ler documento com Gemini AI.'));
    } finally {
      setAiExtracting(false);
    }
  };

  const handleDeleteImporter = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    importerRepository.delete(id);
  };

  const filteredImporters = useMemo(() => {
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

  const handleFieldChange: ProcessFieldChangeHandler = (field, value) => {
    setFormData((prev) => {
      const updated: Partial<ExportProcess> = { ...prev, [field]: value };

      if (field === 'pais') {
        if (!prev.paisDestino || prev.paisDestino === prev.pais) {
          updated.paisDestino = typeof value === 'string' ? value : prev.paisDestino;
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
          const matchedTpl = checklistTemplateRepository.getTemplateForModal(
            value as TransportModal
          );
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

  const productOptions: MasterSelectOption<ProductMasterRecord>[] = useMemo(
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

  const countryOptions: MasterSelectOption<CountryMasterRecord>[] = useMemo(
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

  const portOptions: MasterSelectOption<PortMasterRecord>[] = useMemo(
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

  const forwarderOptions: MasterSelectOption<PartnerMasterRecord>[] = useMemo(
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

  const carrierOptions: MasterSelectOption<PartnerMasterRecord>[] = useMemo(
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

  const brokerOptions: MasterSelectOption<PartnerMasterRecord>[] = useMemo(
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
      if (useSmartChecklist) {
        const baseTpl = templates.find((t) => t.id === selectedTemplateId);
        const modTpls = templates.filter((t) => selectedModuleIds.includes(t.id));
        const extraTplItems: ChecklistTemplateItem[] = [
          ...(baseTpl?.items || []),
          ...modTpls.flatMap((m) => m.items),
        ];
        initialChecklist = generateSmartChecklistForProcess({
          modal: (formData.modal || 'MARITIMO') as TransportModal,
          incoterm: formData.incoterm || 'FOB',
          responsavel: formData.responsavel || activeUserName,
          embarque: formData.embarque,
          previsao: formData.previsao,
          etd: formData.etd,
          eta: formData.eta,
          dataNf: formData.dataNf,
          previsaoEmbarque: formData.previsaoEmbarque,
          templateItems: extraTplItems,
        });
      } else {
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
    formData.equipamentoTamanho
      ? formData.equipamentoTamanho === 'LCL'
        ? 'LCL'
        : `${formData.equipamentoTamanho}'`
      : '',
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
          <OutlinedButton
            onClick={onCancel}
            className="!border-zinc-700 !text-zinc-300 hover:!border-zinc-500"
          >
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

      {/* Multi-Step Wizard Tabs */}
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
      <form
        onSubmit={handleSubmit}
        className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 shadow-md space-y-8 text-xs"
      >
        {showStep1 && (
          <ProcessIdentificationStep
            formData={formData}
            setFormData={setFormData}
            handleFieldChange={handleFieldChange}
            validationResult={validationResult}
            isEditing={isEditing}
            activeUserName={activeUserName}
            usersList={usersList}
            importers={importers}
            filteredImporters={filteredImporters}
            isImporterDropdownOpen={isImporterDropdownOpen}
            setIsImporterDropdownOpen={setIsImporterDropdownOpen}
            showAllImporters={showAllImporters}
            setShowAllImporters={setShowAllImporters}
            autoFilledNotice={autoFilledNotice}
            setAutoFilledNotice={setAutoFilledNotice}
            importerDropdownRef={importerDropdownRef}
            onSelectImporter={handleSelectImporter}
            onDeleteImporter={handleDeleteImporter}
            countryOptions={countryOptions}
            productOptions={productOptions}
            proformaInputRef={proformaInputRef}
            proformaError={proformaError}
            proformaFeedback={proformaFeedback}
            onProformaFileChange={handleProformaFileChange}
            onSaveProforma={handleSaveProforma}
            onRemoveProforma={handleRemoveProforma}
            masterProducts={masterStore.produtos}
            onAiExtractDocument={(file) => void handleAiExtractDocument(file)}
            aiExtracting={aiExtracting}
            aiNotice={aiNotice}
            aiError={aiError}
          />
        )}

        {showStep2 && (
          <ProcessLogisticsStep
            formData={formData}
            setFormData={setFormData}
            handleFieldChange={handleFieldChange}
            validationResult={validationResult}
            setValidationResult={setValidationResult}
            countryOptions={countryOptions}
            portOptions={portOptions}
            brokerOptions={brokerOptions}
            forwarderOptions={forwarderOptions}
            carrierOptions={carrierOptions}
            equipmentSummary={equipmentSummary}
          />
        )}

        {showStep3 && (
          <ProcessFinancialsStep
            formData={formData}
            handleFieldChange={handleFieldChange}
            masterStore={masterStore}
            financialNote={financialNote}
            onFinancialNoteChange={setFinancialNote}
            isEditing={isEditing}
          />
        )}

        {showStep4 && (
          <ProcessScheduleStep
            formData={formData}
            handleFieldChange={handleFieldChange}
            validationResult={validationResult}
            isEditing={isEditing}
            templates={templates}
            selectedTemplateId={selectedTemplateId}
            onSelectTemplateId={(id) => {
              setSelectedTemplateId(id);
              setTemplateManuallyPicked(true);
            }}
            selectedModuleIds={selectedModuleIds}
            onToggleModuleId={(id) =>
              setSelectedModuleIds((prev) =>
                prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
              )
            }
            useSmartChecklist={useSmartChecklist}
            onToggleSmartChecklist={setUseSmartChecklist}
          />
        )}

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
