import {
  ChecklistItem,
  ChecklistTemplate,
  ExportProcess,
  FileCategory,
  ProcessFileRecord,
  ProcessStatus,
  TransportModal,
} from '../../types/exportProcess';

const TEMPLATES_STORAGE_KEY = 'EXPORT_FLOW_CHECKLIST_TEMPLATES_V1';

export const DEFAULT_CHECKLIST_TEMPLATES: ChecklistTemplate[] = [
  {
    id: 'tpl-maritimo',
    name: 'Exportação Marítima (Padrão Completo)',
    description: 'Fluxo completo para embarques marítimos FCL/LCL com booking, coleta e despacho aduaneiro.',
    modal: 'MARITIMO',
    isModule: false,
    updatedAt: '2026-01-10T00:00:00Z',
    items: [
      { title: 'Quotation', categoria: 'Comercial' },
      { title: 'Proforma', categoria: 'Comercial' },
      { title: 'Aprovação', categoria: 'Comercial' },
      { title: 'Liberação Comercial', categoria: 'Comercial' },
      { title: 'E-mail de Liberação', categoria: 'Comercial' },
      { title: 'Carga(s)', categoria: 'Operacional' },
      { title: 'Data de Produção', categoria: 'Produção' },
      { title: 'Instrução de Produção', categoria: 'Produção' },
      { title: 'Agente identificado', categoria: 'Logística' },
      { title: 'Booking', categoria: 'Logística' },
      { title: 'Produção liberada', categoria: 'Produção' },
      { title: 'Agendamento de Coleta', categoria: 'Logística' },
      { title: 'Instrução de Carregamento', categoria: 'Logística' },
      { title: 'Conferencia de Danfe(s)', categoria: 'Fiscal' },
      { title: 'Commercial Invoice', categoria: 'Documentação' },
      { title: 'Packing List', categoria: 'Documentação' },
      { title: 'Enviado ao Despachante', categoria: 'Aduaneiro' },
    ],
  },
  {
    id: 'tpl-aereo',
    name: 'Exportação Aérea (Express / AWB)',
    description: 'Sequência ágil para embarques aéreos com reserva de espaço, AWB e coleta dedicada.',
    modal: 'AERO',
    isModule: false,
    updatedAt: '2026-01-10T00:00:00Z',
    items: [
      { title: 'Quotation', categoria: 'Comercial' },
      { title: 'Proforma', categoria: 'Comercial' },
      { title: 'Aprovação', categoria: 'Comercial' },
      { title: 'Liberação Comercial', categoria: 'Comercial' },
      { title: 'E-mail de Liberação', categoria: 'Comercial' },
      { title: 'Agente identificado', categoria: 'Logística' },
      { title: 'Reserva Aérea / AWB', categoria: 'Logística' },
      { title: 'Produção liberada', categoria: 'Produção' },
      { title: 'Agendamento de Coleta', categoria: 'Logística' },
      { title: 'Conferencia de Danfe(s)', categoria: 'Fiscal' },
      { title: 'Commercial Invoice', categoria: 'Documentação' },
      { title: 'Packing List', categoria: 'Documentação' },
      { title: 'Enviado ao Despachante', categoria: 'Aduaneiro' },
    ],
  },
  {
    id: 'tpl-rodoviario',
    name: 'Exportação Rodoviária (Mercosul / Fronteira)',
    description: 'Atividades de transporte internacional terrestre, motorista/veículo, CRT e entrega em fronteira.',
    modal: 'RODOVIARIO',
    isModule: false,
    updatedAt: '2026-01-10T00:00:00Z',
    items: [
      { title: 'Quotation', categoria: 'Comercial' },
      { title: 'Proforma', categoria: 'Comercial' },
      { title: 'Aprovação', categoria: 'Comercial' },
      { title: 'Liberação Comercial', categoria: 'Comercial' },
      { title: 'Carga(s)', categoria: 'Operacional' },
      { title: 'Data de Produção', categoria: 'Produção' },
      { title: 'Produção liberada', categoria: 'Produção' },
      { title: 'Motorista e Veículo', categoria: 'Logística' },
      { title: 'Agendamento de Coleta', categoria: 'Logística' },
      { title: 'Agendamento de Entrega', categoria: 'Logística' },
      { title: 'Conferencia de Danfe(s)', categoria: 'Fiscal' },
      { title: 'Commercial Invoice', categoria: 'Documentação' },
      { title: 'Packing List', categoria: 'Documentação' },
      { title: 'Enviado ao Despachante', categoria: 'Aduaneiro' },
    ],
  },
  {
    id: 'tpl-cert-origem',
    name: 'Exigência: Certificado de Origem',
    description: 'Módulo adicional para países com acordo preferencial ou exigência de Certificado de Origem.',
    modal: 'ALL',
    isModule: true,
    updatedAt: '2026-01-10T00:00:00Z',
    items: [
      { title: 'Certificado de Origem', categoria: 'Certificados' },
      { title: 'Validação Câmara de Comércio / FIEP', categoria: 'Certificados' },
    ],
  },
  {
    id: 'tpl-cert-especifico',
    name: 'Exigência: Certificado Específico (Fitossanitário / Halal / Qualidade)',
    description: 'Módulo adicional para cargas com exigências sanitárias, técnicas ou LPCO específico.',
    modal: 'ALL',
    isModule: true,
    updatedAt: '2026-01-10T00:00:00Z',
    items: [
      { title: 'Solicitação de Certificado Específico', categoria: 'Certificados' },
      { title: 'Laudo / Inspeção de Qualidade', categoria: 'Certificados' },
      { title: 'Deferimento LPCO / Órgão Anuente', categoria: 'Aduaneiro' },
    ],
  },
];

type Listener = (templates: ChecklistTemplate[]) => void;

class ChecklistTemplateRepository {
  private listeners: Listener[] = [];
  private cache: ChecklistTemplate[] | null = null;

  constructor() {
    this.init();
  }

  private init(): void {
    if (typeof window === 'undefined') {
      this.cache = [...DEFAULT_CHECKLIST_TEMPLATES];
      return;
    }
    const raw = localStorage.getItem(TEMPLATES_STORAGE_KEY);
    if (!raw) {
      this.cache = [...DEFAULT_CHECKLIST_TEMPLATES];
      this.saveToStorage(this.cache);
    } else {
      try {
        const parsed = JSON.parse(raw);
        this.cache =
          Array.isArray(parsed) && parsed.length > 0
            ? parsed
            : [...DEFAULT_CHECKLIST_TEMPLATES];
      } catch {
        this.cache = [...DEFAULT_CHECKLIST_TEMPLATES];
        this.saveToStorage(this.cache);
      }
    }
  }

  private saveToStorage(templates: ChecklistTemplate[]): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(templates));
  }

  private notify(): void {
    const data = this.getAll();
    this.listeners.forEach((l) => l(data));
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.push(listener);
    listener(this.getAll());
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  public getAll(): ChecklistTemplate[] {
    if (!this.cache) this.init();
    return this.cache ? [...this.cache] : [...DEFAULT_CHECKLIST_TEMPLATES];
  }

  public getById(id: string): ChecklistTemplate | undefined {
    return this.getAll().find((t) => t.id === id);
  }

  public getTemplateForModal(modal: TransportModal): ChecklistTemplate {
    const all = this.getAll();
    const matched = all.find((t) => !t.isModule && t.modal === modal);
    return matched || all.find((t) => !t.isModule) || DEFAULT_CHECKLIST_TEMPLATES[0];
  }

  public createTemplate(
    tpl: Omit<ChecklistTemplate, 'id' | 'updatedAt'>
  ): ChecklistTemplate {
    const newTpl: ChecklistTemplate = {
      ...tpl,
      id: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      updatedAt: new Date().toISOString(),
    };
    const updated = [...this.getAll(), newTpl];
    this.cache = updated;
    this.saveToStorage(updated);
    this.notify();
    return newTpl;
  }

  public updateTemplate(template: ChecklistTemplate): ChecklistTemplate {
    const all = this.getAll();
    const idx = all.findIndex((t) => t.id === template.id);
    const next: ChecklistTemplate = {
      ...template,
      updatedAt: new Date().toISOString(),
    };
    const updated = idx >= 0 ? all.map((t, i) => (i === idx ? next : t)) : [...all, next];
    this.cache = updated;
    this.saveToStorage(updated);
    this.notify();
    return next;
  }

  public deleteTemplate(id: string): void {
    const filtered = this.getAll().filter((t) => t.id !== id);
    this.cache = filtered.length > 0 ? filtered : [...DEFAULT_CHECKLIST_TEMPLATES];
    this.saveToStorage(this.cache);
    this.notify();
  }

  public replaceAll(templates: ChecklistTemplate[]): void {
    if (!Array.isArray(templates) || templates.length === 0) return;
    this.cache = templates;
    this.saveToStorage(templates);
    this.notify();
  }

  public instantiateChecklist(
    templateId: string,
    defaultResponsavel?: string,
    defaultPrazo?: string
  ): ChecklistItem[] {
    const tpl = this.getById(templateId) || DEFAULT_CHECKLIST_TEMPLATES[0];
    return tpl.items.map((item, idx) => ({
      id: `chk-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      title: item.title,
      categoria: item.categoria || 'Operacional',
      completed: false,
      responsavel: defaultResponsavel || '',
      prazo: defaultPrazo || '',
    }));
  }
}

export const checklistTemplateRepository = new ChecklistTemplateRepository();

function getStageCompletionRatio(status: ProcessStatus): number {
  switch (status) {
    case ProcessStatus.ABERTO:
      return 0.15;
    case ProcessStatus.EM_ANALISE:
      return 0.3;
    case ProcessStatus.DOCUMENTACAO:
      return 0.55;
    case ProcessStatus.PRODUCAO:
      return 0.65;
    case ProcessStatus.EMBARQUE:
      return 0.85;
    case ProcessStatus.TRANSITO:
      return 0.92;
    case ProcessStatus.DESEMBARACO:
      return 0.95;
    case ProcessStatus.FINALIZADO:
      return 1;
    case ProcessStatus.CANCELADO:
      return 0.25;
    default:
      return 0.2;
  }
}

export function getDefaultChecklistForProcess(process: Partial<ExportProcess>): ChecklistItem[] {
  const modal = (process.modal || 'MARITIMO') as TransportModal;
  const tpl = checklistTemplateRepository.getTemplateForModal(modal);
  const ratio = getStageCompletionRatio(process.status || ProcessStatus.ABERTO);

  // Use a focused core list on seeded items so counters look realistic (e.g. 4/7, 6/10)
  const baseItems = tpl.items.slice(0, modal === 'MARITIMO' ? 12 : 10);

  // Add Certificado de Origem automatically if documented or Mercosul/EU
  const hasOriginDoc = (process.documentacao || []).some((d) =>
    `${d.type} ${d.name}`.toLowerCase().includes('origem')
  );
  const extraItems = hasOriginDoc
    ? [{ title: 'Certificado de Origem', categoria: 'Certificados' }]
    : [];

  const combined = [...baseItems, ...extraItems];
  const completedCount = Math.round(combined.length * ratio);
  const defaultDeadline = process.embarque || process.previsao || '';

  return combined.map((item, idx) => {
    const done = idx < completedCount;
    return {
      id: `chk-${process.id || 'seed'}-${idx + 1}`,
      title: item.title,
      categoria: item.categoria || 'Operacional',
      completed: done,
      responsavel: process.responsavel || '',
      prazo: defaultDeadline,
      completedAt: done ? process.updatedAt || process.abertura : undefined,
      completedBy: done ? process.responsavel || 'Sistema' : undefined,
    };
  });
}

function inferCategoryFromDocType(typeAndName: string): FileCategory {
  const text = typeAndName.toLowerCase();
  if (text.includes('proforma') || text.includes('pedido') || text.includes('contrato') || text.includes('quotation')) {
    return 'COMERCIAL';
  }
  if (text.includes('invoice') || text.includes('packing') || text.includes('romaneio')) {
    return 'DOCUMENTACAO';
  }
  if (text.includes('nf-e') || text.includes('nfe') || text.includes('danfe') || text.includes('xml')) {
    return 'FISCAL';
  }
  if (text.includes('du-e') || text.includes('due') || text.includes('lpco')) {
    return 'ADUANEIRO';
  }
  if (text.includes('booking') || text.includes('b/l') || text.includes('bl_') || text.includes('awb') || text.includes('crt') || text.includes('mic') || text.includes('manifest')) {
    return 'LOGISTICA';
  }
  if (text.includes('certificado') || text.includes('halal') || text.includes('laudo') || text.includes('fitossanit') || text.includes('origem') || text.includes('compliance')) {
    return 'CERTIFICADOS';
  }
  if (text.includes('cambio') || text.includes('câmbio') || text.includes('swift') || text.includes('comprovante')) {
    return 'FINANCEIRO';
  }
  return 'OUTROS';
}

export function getDefaultFilesForProcess(process: Partial<ExportProcess>): ProcessFileRecord[] {
  const files: ProcessFileRecord[] = [];
  const uploader = process.criadoPor || process.responsavel || 'Sistema';

  if (process.proforma) {
    files.push({
      id: `file-proforma-${process.id || 'seed'}`,
      category: 'COMERCIAL',
      name: process.proforma.name,
      mimeType: 'application/pdf',
      sizeBytes: 0,
      sizeLabel: process.proforma.size || 'PDF',
      uploadedAt: process.proforma.uploadedAt || process.abertura || '',
      uploadedBy: uploader,
      notes: 'Proforma Invoice vinculada ao processo',
      dataUrl: process.proforma.dataUrl,
    });
  }

  (process.documentacao || []).forEach((doc, idx) => {
    files.push({
      id: `file-doc-${process.id || 'seed'}-${doc.id || idx}`,
      category: inferCategoryFromDocType(`${doc.type} ${doc.name}`),
      name: doc.name,
      mimeType: doc.name.toLowerCase().endsWith('.xml') ? 'application/xml' : 'application/pdf',
      sizeBytes: 180000 + idx * 42000,
      sizeLabel: `${(0.2 + idx * 0.15).toFixed(2)} MB`,
      uploadedAt: doc.date || process.abertura || '',
      uploadedBy: uploader,
      notes: `${doc.type} (${doc.status})`,
    });
  });

  (process.anexos || []).forEach((att, idx) => {
    files.push({
      id: `file-att-${process.id || 'seed'}-${att.id || idx}`,
      category: inferCategoryFromDocType(att.name),
      name: att.name,
      mimeType: att.type === 'PDF' ? 'application/pdf' : 'application/octet-stream',
      sizeBytes: 512000,
      sizeLabel: att.size || '500 KB',
      uploadedAt: att.uploadDate || process.abertura || '',
      uploadedBy: uploader,
      notes: 'Anexo registrado no processo',
    });
  });

  return files;
}
