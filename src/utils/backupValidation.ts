import {
  ChecklistTemplate,
  Currency,
  ExportProcess,
  Incoterm,
  ProcessStatus,
  TransportModal,
} from '../types/exportProcess';
import { resolveProcessFinancials } from '../domain/usecases/exportUseCases';
import { getOperationalTodayIso } from './dateUtils';
import type { ImporterRecord } from '../data/repository/ImporterRepository';
import type { MasterDataStore } from '../data/repository/MasterDataRepository';

const VALID_STATUSES = new Set<string>(Object.values(ProcessStatus));
const VALID_MODALS = new Set<TransportModal>([
  'MARITIMO',
  'AERO',
  'RODOVIARIO',
  'FERROVIARIO',
  'MULTIMODAL',
]);
const VALID_INCOTERMS = new Set<Incoterm>([
  'EXW',
  'FCA',
  'CPT',
  'CIP',
  'DAP',
  'DPU',
  'DDP',
  'FAS',
  'FOB',
  'CFR',
  'CIF',
]);
const VALID_CURRENCIES = new Set<Currency>(['USD', 'EUR', 'BRL']);

export interface InvalidBackupItem {
  index: number;
  id?: string;
  reason: string;
}

export interface ValidatedBackupPayload {
  version: number;
  exportedAt?: string;
  validProcesses: ExportProcess[];
  invalidItems: InvalidBackupItem[];
  conflictIds: string[];
  newIds: string[];
  importers?: ImporterRecord[];
  masterData?: MasterDataStore;
  checklistTemplates?: ChecklistTemplate[];
  summary: {
    totalInFile: number;
    validCount: number;
    invalidCount: number;
    conflictCount: number;
    newCount: number;
    importersCount: number;
    hasMasterData: boolean;
    templatesCount: number;
  };
}

function sanitizeProcessFromBackup(
  raw: any,
  index: number,
  nowIso: string,
  todayIso: string
): { process?: ExportProcess; error?: InvalidBackupItem } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      error: { index, reason: 'Registro não é um objeto de processo válido.' },
    };
  }

  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  const cliente = typeof raw.cliente === 'string' ? raw.cliente.trim() : '';

  if (!id) {
    return {
      error: { index, reason: 'Campo obrigatório "id" (código do processo) ausente.' },
    };
  }
  if (!cliente) {
    return {
      error: { index, id, reason: 'Campo obrigatório "cliente" ausente.' },
    };
  }

  const numericChecks: Array<[string, unknown]> = [
    ['valorFOB', raw.valorFOB],
    ['frete', raw.frete],
    ['seguro', raw.seguro],
    ['freteEstimado', raw.freteEstimado],
    ['seguroEstimado', raw.seguroEstimado],
    ['freteRealizado', raw.freteRealizado],
    ['seguroRealizado', raw.seguroRealizado],
    ['peso', raw.peso],
  ];

  for (const [field, val] of numericChecks) {
    if (val !== undefined && val !== null && val !== '') {
      const n = Number(val);
      if (!Number.isFinite(n) || n < 0) {
        return {
          error: {
            index,
            id,
            reason: `Valor numérico inválido ou negativo no campo "${field}".`,
          },
        };
      }
    }
  }

  const status: ProcessStatus = VALID_STATUSES.has(String(raw.status))
    ? (raw.status as ProcessStatus)
    : ProcessStatus.ABERTO;
  const modal: TransportModal = VALID_MODALS.has(raw.modal) ? raw.modal : 'MARITIMO';
  const incoterm: Incoterm = VALID_INCOTERMS.has(raw.incoterm) ? raw.incoterm : 'FOB';
  const moeda: Currency = VALID_CURRENCIES.has(raw.moeda) ? raw.moeda : 'USD';

  const fin = resolveProcessFinancials(raw);

  const normalized: ExportProcess = {
    ...raw,
    id,
    uuid: typeof raw.uuid === 'string' && raw.uuid.trim() ? raw.uuid.trim() : `uuid-${id}`,
    cliente,
    empresa: typeof raw.empresa === 'string' && raw.empresa.trim() ? raw.empresa.trim() : 'Marlon Bonilha Ltda',
    paisDestino:
      typeof raw.paisDestino === 'string' && raw.paisDestino.trim()
        ? raw.paisDestino.trim()
        : typeof raw.pais === 'string'
        ? raw.pais.trim()
        : '',
    portoOrigem: typeof raw.portoOrigem === 'string' ? raw.portoOrigem : '',
    portoDestino: typeof raw.portoDestino === 'string' ? raw.portoDestino : '',
    modal,
    incoterm,
    moeda,
    responsavel:
      typeof raw.responsavel === 'string' && raw.responsavel.trim()
        ? raw.responsavel.trim()
        : 'Equipe Comex',
    status,
    peso: Math.max(0, Number(raw.peso) || 0),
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
    despachante: typeof raw.despachante === 'string' ? raw.despachante : '',
    forwarder: typeof raw.forwarder === 'string' ? raw.forwarder : '',
    abertura: typeof raw.abertura === 'string' && raw.abertura ? raw.abertura : todayIso,
    embarque: typeof raw.embarque === 'string' ? raw.embarque : '',
    previsao: typeof raw.previsao === 'string' ? raw.previsao : '',
    observacoes: typeof raw.observacoes === 'string' ? raw.observacoes : '',
    documentacao: Array.isArray(raw.documentacao) ? raw.documentacao : [],
    timeline: Array.isArray(raw.timeline) ? raw.timeline : [],
    anexos: Array.isArray(raw.anexos) ? raw.anexos : [],
    checklist: Array.isArray(raw.checklist) ? raw.checklist : [],
    arquivos: Array.isArray(raw.arquivos) ? raw.arquivos : [],
    createdAt: typeof raw.createdAt === 'string' && raw.createdAt ? raw.createdAt : nowIso,
    updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : nowIso,
  };

  return { process: normalized };
}

export function validateAndParseBackupJson(
  jsonStr: string,
  existingProcesses: ExportProcess[]
): ValidatedBackupPayload {
  let parsed: any;
  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    throw new Error('Arquivo JSON malformado. Não foi possível interpretar o conteúdo.');
  }

  let rawProcesses: any[] | null = null;
  let version = 1;
  let exportedAt: string | undefined;
  let importers: ImporterRecord[] | undefined;
  let masterData: MasterDataStore | undefined;
  let checklistTemplates: ChecklistTemplate[] | undefined;

  if (Array.isArray(parsed)) {
    rawProcesses = parsed;
  } else if (parsed && typeof parsed === 'object' && Array.isArray(parsed.processes)) {
    rawProcesses = parsed.processes;
    version = typeof parsed.version === 'number' ? parsed.version : 2;
    exportedAt = typeof parsed.exportedAt === 'string' ? parsed.exportedAt : undefined;
    if (Array.isArray(parsed.importers)) {
      importers = parsed.importers.filter(
        (imp: any) => imp && typeof imp === 'object' && typeof imp.cliente === 'string' && imp.cliente.trim()
      );
    }
    if (parsed.masterData && typeof parsed.masterData === 'object' && !Array.isArray(parsed.masterData)) {
      masterData = parsed.masterData as MasterDataStore;
    }
    if (Array.isArray(parsed.checklistTemplates)) {
      checklistTemplates = parsed.checklistTemplates.filter(
        (tpl: any) => tpl && typeof tpl === 'object' && typeof tpl.id === 'string' && typeof tpl.name === 'string'
      );
    }
  } else {
    throw new Error(
      'Estrutura de backup inválida. Selecione um arquivo JSON exportado pelo EXPORT_FLOW.'
    );
  }

  const nowIso = new Date().toISOString();
  const todayIso = getOperationalTodayIso();
  const validProcesses: ExportProcess[] = [];
  const invalidItems: InvalidBackupItem[] = [];
  const seenIdsInBackup = new Set<string>();

  rawProcesses.forEach((item, index) => {
    const res = sanitizeProcessFromBackup(item, index, nowIso, todayIso);
    if (res.error) {
      invalidItems.push(res.error);
      return;
    }
    if (res.process) {
      if (seenIdsInBackup.has(res.process.id)) {
        invalidItems.push({
          index,
          id: res.process.id,
          reason: `ID "${res.process.id}" duplicado dentro do arquivo de backup.`,
        });
        return;
      }
      seenIdsInBackup.add(res.process.id);
      validProcesses.push(res.process);
    }
  });

  if (validProcesses.length === 0) {
    const detail = invalidItems[0]?.reason ? ` (${invalidItems[0].reason})` : '';
    throw new Error(`Nenhum processo válido encontrado no backup${detail}.`);
  }

  const existingIds = new Set(existingProcesses.map((p) => p.id));
  const conflictIds: string[] = [];
  const newIds: string[] = [];

  for (const proc of validProcesses) {
    if (existingIds.has(proc.id)) {
      conflictIds.push(proc.id);
    } else {
      newIds.push(proc.id);
    }
  }

  return {
    version,
    exportedAt,
    validProcesses,
    invalidItems,
    conflictIds,
    newIds,
    importers,
    masterData,
    checklistTemplates,
    summary: {
      totalInFile: rawProcesses.length,
      validCount: validProcesses.length,
      invalidCount: invalidItems.length,
      conflictCount: conflictIds.length,
      newCount: newIds.length,
      importersCount: importers?.length || 0,
      hasMasterData: Boolean(masterData),
      templatesCount: checklistTemplates?.length || 0,
    },
  };
}
