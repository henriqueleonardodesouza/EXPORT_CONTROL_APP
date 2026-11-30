import { ExportProcess, ProcessStatus } from '../../../types/exportProcess';
import { resolveProcessFinancials } from '../../../domain/usecases/exportUseCases';
import { getOperationalTodayIso } from '../../../utils/dateUtils';

export type ProcessFieldChangeHandler = <K extends keyof ExportProcess>(
  field: K,
  value: Partial<ExportProcess>[K]
) => void;

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function buildInitialFormData(
  initialProcess: Partial<ExportProcess> | undefined,
  isEditing: boolean,
  activeUserName: string
): Partial<ExportProcess> {
  const initialFinancials = resolveProcessFinancials(
    initialProcess
      ? { ...initialProcess, valorFOB: initialProcess.valorFOB ?? 50000 }
      : { valorFOB: 50000, freteEstimado: 0, seguroEstimado: 0 }
  );

  return {
    id: initialProcess?.id || 'AUTO',
    uuid: initialProcess?.uuid || '',
    cliente: initialProcess?.cliente || '',
    codigoCliente: initialProcess?.codigoCliente || '',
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
    dueNumero: initialProcess?.dueNumero || '',
    dueCanal: initialProcess?.dueCanal || '',
    nfeNumero: initialProcess?.nfeNumero || '',
    nfeChave: initialProcess?.nfeChave || '',
    dataNf: initialProcess?.dataNf || '',
    blNumero: initialProcess?.blNumero || '',
    navioViagemVoo: initialProcess?.navioViagemVoo || '',
    containers: initialProcess?.containers || [],
    etd: initialProcess?.etd || '',
    eta: initialProcess?.eta || '',
    itensPedido: initialProcess?.itensPedido || [],
    dataRetiradaContainer: initialProcess?.dataRetiradaContainer || '',
    freeTimeDias: initialProcess?.freeTimeDias,
    custoDiarioDemurrage: initialProcess?.custoDiarioDemurrage,
    moedaDemurrage: initialProcess?.moedaDemurrage || 'USD',
    modal: initialProcess?.modal || 'MARITIMO',
    incoterm: initialProcess?.incoterm || 'FOB',
    responsavel: initialProcess?.responsavel || activeUserName,
    criadoPor:
      initialProcess?.criadoPor || (isEditing ? initialProcess?.responsavel : activeUserName),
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
    custosReais: initialProcess?.custosReais || { moeda: initialProcess?.moeda || 'USD' },
    recebimento: initialProcess?.recebimento,
    portalToken: initialProcess?.portalToken,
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
      {
        id: 'doc-auto-1',
        type: 'Commercial Invoice',
        name: 'Commercial Invoice.pdf',
        status: 'PENDENTE',
      },
      {
        id: 'doc-auto-2',
        type: 'Packing List',
        name: 'Packing List.pdf',
        status: 'PENDENTE',
      },
      {
        id: 'doc-auto-3',
        type: 'DU-E',
        name: 'Declaração Única de Exportação.pdf',
        status: 'PENDENTE',
      },
    ],
    timeline: initialProcess?.timeline || [],
    anexos: initialProcess?.anexos || [],
    arquivos: initialProcess?.arquivos,
  };
}
