import React, { useEffect, useState } from 'react';
import { ExportProcess, STATUS_CONFIGS, TransportModal } from '../../types/exportProcess';
import { formatIsoToBR } from '../common/DatePickerInput';
import { resolveProcessFinancials } from '../../domain/usecases/exportUseCases';
import {
  generateShipmentDetailsPdf,
  printShipmentDetails,
} from '../../utils/shipmentPdfGenerator';
import { formatOperationalDateTimeBR } from '../../utils/dateUtils';
import { X, FileDown, Printer, Info } from 'lucide-react';

interface ShipmentPrintModalProps {
  isOpen: boolean;
  process: ExportProcess;
  onClose: () => void;
}

const MODAL_LABELS: Record<TransportModal, string> = {
  MARITIMO: 'MARÍTIMO',
  AERO: 'AÉREO',
  RODOVIARIO: 'RODOVIÁRIO',
  FERROVIARIO: 'FERROVIÁRIO',
  MULTIMODAL: 'MULTIMODAL',
};

function formatMoney(val: number, currency: string): string {
  try {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: currency || 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val || 0);
  } catch {
    return `${currency || 'USD'} ${(val || 0).toFixed(2)}`;
  }
}

function formatDateTime(dateStr?: string, timeStr?: string): string {
  if (!dateStr) return 'A definir';
  const br = formatIsoToBR(dateStr);
  return timeStr ? `${br} às ${timeStr}` : br;
}

export const ShipmentPrintModal: React.FC<ShipmentPrintModalProps> = ({
  isOpen,
  process,
  onClose,
}) => {
  const [printNotice, setPrintNotice] = useState<string | null>(null);
  const [isPrinting, setIsPrinting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setPrintNotice(null);
      return;
    }

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleEscape, true);
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleEscape, true);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handlePrintClick = async () => {
    setIsPrinting(true);
    setPrintNotice(null);
    const result = await printShipmentDetails(process);
    setIsPrinting(false);
    if (result === 'fallback_pdf') {
      setPrintNotice(
        'O navegador bloqueou a janela direta de impressão dentro deste quadro de visualização. Geramos e baixamos o PDF configurado para impressão automática — basta abrir o arquivo baixado (Ctrl+P) ou usar o app instalado.'
      );
    }
  };

  const statusLabel = STATUS_CONFIGS[process.status]?.label || process.status;
  const modalLabel = MODAL_LABELS[process.modal] || process.modal;
  const equipmentStr =
    [
      process.equipamentoQtd ? `${process.equipamentoQtd}x` : '',
      process.equipamentoTamanho
        ? process.equipamentoTamanho === 'LCL'
          ? 'LCL'
          : `${process.equipamentoTamanho}'`
        : '',
      process.equipamentoTipo || '',
    ]
      .filter(Boolean)
      .join(' ') || 'Não informado';

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/85 backdrop-blur-xs overflow-y-auto print:bg-white print:static print:overflow-visible"
      onClick={onClose}
    >
      {/* Top Toolbar (Hidden on actual paper print) */}
      <div
        className="sticky top-0 z-10 bg-zinc-950 border-b border-zinc-800 px-4 sm:px-6 py-3 space-y-2 print:hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <span className="px-2.5 py-1 rounded-lg bg-yellow-400 text-black font-black text-xs">
              {process.id}
            </span>
            <div>
              <h3 className="text-sm font-black text-white">Área de Impressão &amp; Pré-visualização</h3>
              <p className="text-[11px] text-zinc-400">
                Pressione <kbd className="px-1.5 py-0.5 rounded bg-zinc-800 text-yellow-400 font-mono">ESC</kbd> ou clique em Sair para voltar
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => generateShipmentDetailsPdf(process)}
              className="px-3.5 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs flex items-center space-x-1.5 cursor-pointer transition-colors"
            >
              <FileDown className="w-4 h-4" />
              <span>Baixar PDF</span>
            </button>

            <button
              type="button"
              onClick={handlePrintClick}
              disabled={isPrinting}
              className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-white font-bold text-xs flex items-center space-x-1.5 cursor-pointer transition-colors disabled:opacity-60"
            >
              <Printer className="w-4 h-4 text-yellow-400" />
              <span>{isPrinting ? 'Preparando...' : 'Imprimir'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs flex items-center space-x-1.5 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
              <span>Sair (ESC)</span>
            </button>
          </div>
        </div>

        {printNotice && (
          <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-yellow-400/15 border border-yellow-400/40 text-yellow-300 text-xs">
            <div className="flex items-center space-x-2">
              <Info className="w-4 h-4 shrink-0 text-yellow-400" />
              <span>{printNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setPrintNotice(null)}
              className="text-yellow-400 hover:text-white font-bold cursor-pointer shrink-0"
            >
              Fechar
            </button>
          </div>
        )}
      </div>

      {/* Printable A4 Sheet */}
      <div className="flex-1 p-4 sm:p-8 flex justify-center print:p-0">
        <div
          className="w-full max-w-[210mm] bg-white text-slate-900 rounded-2xl shadow-2xl p-6 sm:p-10 space-y-6 print:shadow-none print:rounded-none print:p-4"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Sheet Header */}
          <div className="bg-zinc-950 text-white rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-l-4 border-yellow-400">
            <div className="space-y-1">
              <div className="text-lg font-black tracking-tight">
                PRO TORK <span className="text-yellow-400">COMEX</span>
              </div>
              <p className="text-xs font-bold text-zinc-300 uppercase tracking-wider">
                Modelo de Resumo e Detalhes do Embarque
              </p>
              <p className="text-[11px] text-zinc-400">
                Exportadora: {process.empresa || 'Marlon Bonilha Ltda'} • Emitido em{' '}
                {formatOperationalDateTimeBR()}
              </p>
            </div>

            <div className="text-left sm:text-right space-y-1">
              <span className="inline-block px-3 py-1 rounded-lg bg-yellow-400 text-black font-black text-xs">
                {process.id}
              </span>
              <p className="text-[11px] font-bold text-yellow-400 uppercase">
                Status: {statusLabel}
              </p>
            </div>
          </div>

          {/* 1. Identificação */}
          <section className="space-y-2.5">
            <h4 className="px-3 py-1.5 rounded-lg bg-zinc-900 text-yellow-400 font-black text-xs uppercase tracking-wider border-l-4 border-yellow-400">
              1. Identificação do Importador &amp; Responsáveis
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                <span className="block text-[10px] font-bold uppercase text-slate-500">Cliente Importador</span>
                <span className="font-bold text-slate-900">{process.cliente}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="block text-[10px] font-bold uppercase text-slate-500">País</span>
                <span className="font-bold text-slate-900">{process.pais || process.paisDestino || 'Não informado'}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="block text-[10px] font-bold uppercase text-slate-500">Empresa Exportadora</span>
                <span className="font-bold text-slate-900">{process.empresa || 'Marlon Bonilha Ltda'}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="block text-[10px] font-bold uppercase text-slate-500">Nome do Contato</span>
                <span className="font-bold text-slate-900">{process.nomeContato || 'Não informado'}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="block text-[10px] font-bold uppercase text-slate-500">N° de Contato</span>
                <span className="font-bold text-slate-900">{process.numeroContato || 'Não informado'}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="block text-[10px] font-bold uppercase text-slate-500">E-mail</span>
                <span className="font-bold text-slate-900 break-all">{process.emailContato || 'Não informado'}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="block text-[10px] font-bold uppercase text-slate-500">PROFORMA (PDF)</span>
                <span className="font-bold text-slate-900">{process.proforma?.name || process.produto || 'Não informado'}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="block text-[10px] font-bold uppercase text-slate-500">Criado por</span>
                <span className="font-bold text-slate-900">{process.criadoPor || process.responsavel}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="block text-[10px] font-bold uppercase text-slate-500">Última Alteração</span>
                <span className="font-bold text-slate-900">{process.atualizadoPor || 'Sem alterações'}</span>
              </div>
            </div>
          </section>

          {/* 2. Logística */}
          <section className="space-y-2.5">
            <h4 className="px-3 py-1.5 rounded-lg bg-zinc-900 text-yellow-400 font-black text-xs uppercase tracking-wider border-l-4 border-yellow-400">
              2. Logística, Rota, Booking &amp; Equipamentos
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                <span className="block text-[10px] font-bold uppercase text-slate-500">Modal</span>
                <span className="font-bold text-slate-900">{modalLabel}</span>
              </div>
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                <span className="block text-[10px] font-bold uppercase text-slate-500">Booking</span>
                <span className="font-bold text-slate-900">{process.booking || 'Não informado'}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="block text-[10px] font-bold uppercase text-slate-500">Free Time</span>
                <span className="font-bold text-slate-900">{process.freeTime || 'Não informado'}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="block text-[10px] font-bold uppercase text-slate-500">Porto de Origem</span>
                <span className="font-bold text-slate-900">{process.portoOrigem || 'Não informado'}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="block text-[10px] font-bold uppercase text-slate-500">Porto de Embarque</span>
                <span className="font-bold text-slate-900">{process.portoEmbarque || 'Não informado'}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="block text-[10px] font-bold uppercase text-slate-500">Porto de Destino</span>
                <span className="font-bold text-slate-900">{process.portoDestino || 'Não informado'}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="block text-[10px] font-bold uppercase text-slate-500">Equipamento(s)</span>
                <span className="font-bold text-slate-900">{equipmentStr}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="block text-[10px] font-bold uppercase text-slate-500">Peso Bruto Total</span>
                <span className="font-bold text-slate-900">
                  {(process.peso || 0).toLocaleString('pt-BR', {
                    minimumFractionDigits: 3,
                    maximumFractionDigits: 3,
                  })}{' '}
                  kg
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="block text-[10px] font-bold uppercase text-slate-500">Total Previsto de M³</span>
                <span className="font-bold text-slate-900">{process.totalPrevistoM3 || 'Não informado'}</span>
              </div>
            </div>
          </section>

          {/* 3. Carga(s) & Valoração */}
          <section className="space-y-2.5">
            <h4 className="px-3 py-1.5 rounded-lg bg-zinc-900 text-yellow-400 font-black text-xs uppercase tracking-wider border-l-4 border-yellow-400">
              3. Carga(s) &amp; Valoração Comercial
            </h4>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
              <span className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Carga(s)</span>
              <p className="font-bold text-slate-900 whitespace-pre-line">
                {process.cargas || process.descricao || process.produto || 'Não informado'}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              {(() => {
                const fin = resolveProcessFinancials(process);
                return (
                  <>
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                      <span className="block text-[10px] font-bold uppercase text-slate-500">Incoterm</span>
                      <span className="font-bold text-slate-900">{process.incoterm}</span>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="block text-[10px] font-bold uppercase text-slate-500">Moeda</span>
                      <span className="font-bold text-slate-900">{process.moeda}</span>
                    </div>
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                      <span className="block text-[10px] font-bold uppercase text-slate-500">Valor FOB Total</span>
                      <span className="font-black text-slate-900">{formatMoney(fin.valorFOB, process.moeda)}</span>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="block text-[10px] font-bold uppercase text-slate-500">
                        Frete ({fin.freteRealizado !== undefined ? 'Realizado' : 'Estimado'})
                      </span>
                      <span className="font-bold text-slate-900">
                        {formatMoney(fin.freteVigente, process.moeda)}
                        {fin.freteRealizado !== undefined && fin.freteEstimado !== fin.freteRealizado
                          ? ` (Prev.: ${formatMoney(fin.freteEstimado, process.moeda)})`
                          : ''}
                      </span>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="block text-[10px] font-bold uppercase text-slate-500">
                        Seguro ({fin.seguroRealizado !== undefined ? 'Realizado' : 'Estimado'})
                      </span>
                      <span className="font-bold text-slate-900">
                        {formatMoney(fin.seguroVigente, process.moeda)}
                        {fin.seguroRealizado !== undefined && fin.seguroEstimado !== fin.seguroRealizado
                          ? ` (Prev.: ${formatMoney(fin.seguroEstimado, process.moeda)})`
                          : ''}
                      </span>
                    </div>
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                      <span className="block text-[10px] font-bold uppercase text-slate-500">
                        Valor CIF ({fin.hasRealizado ? 'Realizado' : 'Previsto'})
                      </span>
                      <span className="font-black text-slate-900">{formatMoney(fin.valorCIFVigente, process.moeda)}</span>
                    </div>
                  </>
                );
              })()}
            </div>
          </section>

          {/* 4. Deadlines */}
          <section className="space-y-2.5">
            <h4 className="px-3 py-1.5 rounded-lg bg-zinc-900 text-yellow-400 font-black text-xs uppercase tracking-wider border-l-4 border-yellow-400">
              4. Deadlines &amp; Cronograma
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="block text-[10px] font-bold uppercase text-slate-500">Abertura</span>
                <span className="font-bold text-slate-900">{formatDateTime(process.abertura, process.horaAbertura)}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="block text-[10px] font-bold uppercase text-slate-500">Produção</span>
                <span className="font-bold text-slate-900">{formatDateTime(process.dataProducao)}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="block text-[10px] font-bold uppercase text-slate-500">Aprovação</span>
                <span className="font-bold text-slate-900">{formatDateTime(process.dataAprovacao)}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="block text-[10px] font-bold uppercase text-slate-500">Instrução</span>
                <span className="font-bold text-slate-900">{formatDateTime(process.dataInstrucao)}</span>
              </div>
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                <span className="block text-[10px] font-bold uppercase text-amber-800">Deadline Draft</span>
                <span className="font-bold text-slate-900">{formatDateTime(process.embarque, process.horaEmbarque)}</span>
              </div>
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                <span className="block text-[10px] font-bold uppercase text-amber-800">Deadline Carga</span>
                <span className="font-bold text-slate-900">{formatDateTime(process.previsao, process.horaPrevisao)}</span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
