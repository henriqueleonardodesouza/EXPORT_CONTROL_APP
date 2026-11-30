import React, { useEffect, useState } from 'react';
import {
  ACTIVE_PIPELINE_STAGE_ORDER,
  ProcessStatus,
  STATUS_CONFIGS,
} from '../../types/exportProcess';
import {
  PublicPortalTracking,
  serverSyncService,
} from '../../data/sync/ServerSyncService';
import { formatOperationalDateBR } from '../../utils/dateUtils';
import { getErrorMessage } from '../../utils/errorUtils';
import { ProTorkLogo } from '../common/ProTorkLogo';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Container,
  Download,
  FileText,
  Globe2,
  Loader2,
  MapPin,
  Package,
  Ship,
} from 'lucide-react';

interface ClientPortalScreenProps {
  token: string;
}

export const ClientPortalScreen: React.FC<ClientPortalScreenProps> = ({ token }) => {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tracking, setTracking] = useState<PublicPortalTracking | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    serverSyncService
      .fetchPublicPortal(token)
      .then((data) => {
        if (active) setTracking(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setErrorMsg(
            getErrorMessage(err, 'Link de rastreamento inválido, expirado ou não encontrado.')
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleDownloadApprovedFile = async (
    file: PublicPortalTracking['approvedFiles'][number]
  ) => {
    const key = file.blobId || file.id;
    if (!key) return;
    setDownloadingId(file.id);
    try {
      const res = await serverSyncService.fetchPublicPortalFile(token, key);
      const anchor = document.createElement('a');
      anchor.href = res.dataUrl;
      anchor.download = res.name || file.name;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch (err: unknown) {
      setErrorMsg(getErrorMessage(err, 'Não foi possível baixar o documento selecionado.'));
    } finally {
      setDownloadingId(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#070A10] text-zinc-100 flex flex-col items-center justify-center p-6 gap-4">
        <Loader2 className="w-8 h-8 text-yellow-400 animate-spin" />
        <p className="text-sm font-bold text-zinc-300">Carregando rastreamento do embarque...</p>
      </div>
    );
  }

  if (errorMsg || !tracking) {
    return (
      <div className="min-h-screen bg-[#070A10] text-zinc-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-zinc-950 border border-rose-500/40 rounded-2xl p-6 text-center space-y-3">
          <AlertCircle className="w-10 h-10 text-rose-400 mx-auto" />
          <h1 className="text-lg font-black text-white">Portal de Rastreamento Indisponível</h1>
          <p className="text-xs text-zinc-400">{errorMsg || 'Processo não localizado.'}</p>
        </div>
      </div>
    );
  }

  const currentStatusCfg =
    STATUS_CONFIGS[tracking.status as ProcessStatus] || STATUS_CONFIGS[ProcessStatus.ABERTO];
  const currentStageIdx = ACTIVE_PIPELINE_STAGE_ORDER.indexOf(
    tracking.status as ProcessStatus
  );

  return (
    <div className="min-h-screen bg-[#070A10] text-zinc-100 flex flex-col">
      {/* Header */}
      <header className="bg-zinc-950 border-b border-zinc-800 px-6 py-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <ProTorkLogo size="sm" variant="full" />
            <div className="border-l border-zinc-800 pl-4">
              <span className="block text-[10px] font-black uppercase tracking-widest text-yellow-400">
                Portal de Acompanhamento · Somente Leitura
              </span>
              <h1 className="text-base font-black text-white">
                {tracking.id} — {tracking.cliente}
              </h1>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs">
            <span
              className="w-2.5 h-2.5 rounded-xs shrink-0"
              style={{ backgroundColor: currentStatusCfg.color }}
            />
            <span className="font-black text-white">{currentStatusCfg.label}</span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-6 space-y-6">
        {/* Progress Stepper */}
        <section className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black uppercase tracking-wider text-zinc-300">
              Progresso da Exportação
            </h2>
            <span className="text-xs text-zinc-400 font-semibold">
              Incoterm <strong className="text-yellow-400">{tracking.incoterm}</strong> ·{' '}
              {tracking.modal}
            </span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
            {ACTIVE_PIPELINE_STAGE_ORDER.map((stage, idx) => {
              const cfg = STATUS_CONFIGS[stage];
              const isDone = currentStageIdx >= 0 && idx < currentStageIdx;
              const isCurrent = stage === tracking.status;
              return (
                <div
                  key={stage}
                  className={`p-2.5 rounded-xl border text-center transition-colors ${
                    isCurrent
                      ? 'bg-yellow-400/15 border-yellow-400 text-yellow-300'
                      : isDone
                      ? 'bg-emerald-950/35 border-emerald-600/50 text-emerald-300'
                      : 'bg-zinc-900/60 border-zinc-800 text-zinc-500'
                  }`}
                >
                  <div className="flex justify-center mb-1">
                    {isDone ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <span
                        className="w-3 h-3 rounded-full mt-0.5"
                        style={{ backgroundColor: isCurrent ? '#FACC15' : '#3F3F46' }}
                      />
                    )}
                  </div>
                  <span className="block text-[10px] font-bold leading-tight">{cfg.label}</span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Shipment Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-zinc-400">
              <Globe2 className="w-4 h-4 text-yellow-400" />
              <span>Rota &amp; Origem/Destino</span>
            </div>
            <div className="space-y-2 text-xs">
              <div>
                <span className="text-zinc-500 block">Exportador</span>
                <span className="font-bold text-white">{tracking.empresa}</span>
              </div>
              <div>
                <span className="text-zinc-500 block">Origem</span>
                <span className="font-semibold text-zinc-200">
                  {tracking.portoOrigem || tracking.portoEmbarque || 'Brasil'}
                </span>
              </div>
              <div>
                <span className="text-zinc-500 block">Destino</span>
                <span className="font-semibold text-zinc-200 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span>
                    {tracking.paisDestino} — {tracking.portoDestino}
                  </span>
                </span>
              </div>
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-zinc-400">
              <Ship className="w-4 h-4 text-sky-400" />
              <span>Transporte &amp; Cronograma</span>
            </div>
            <div className="space-y-2 text-xs font-mono tabular-nums">
              <div className="flex justify-between">
                <span className="text-zinc-500 font-sans">Booking:</span>
                <span className="font-bold text-white">{tracking.booking || 'A definir'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500 font-sans">BL / AWB:</span>
                <span className="font-bold text-white">{tracking.blNumero || 'A definir'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500 font-sans">Navio / Voo:</span>
                <span className="font-bold text-zinc-200">{tracking.navioViagemVoo || 'A definir'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500 font-sans">ETD:</span>
                <span className="font-bold text-sky-300">
                  {tracking.etd ? formatOperationalDateBR(tracking.etd) : 'A definir'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500 font-sans">ETA:</span>
                <span className="font-bold text-emerald-300">
                  {tracking.eta ? formatOperationalDateBR(tracking.eta) : 'A definir'}
                </span>
              </div>
              {tracking.dataEmbarqueEfetiva && (
                <div className="flex justify-between">
                  <span className="text-zinc-500 font-sans">Embarque Efetivo:</span>
                  <span className="font-bold text-emerald-400">
                    {formatOperationalDateBR(tracking.dataEmbarqueEfetiva)}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-zinc-400">
              <Package className="w-4 h-4 text-yellow-400" />
              <span>Carga &amp; Containers</span>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-zinc-500">Peso Bruto Total:</span>
                <span className="font-mono font-bold text-white tabular-nums">
                  {(tracking.peso || 0).toLocaleString('pt-BR')} kg
                </span>
              </div>
              <div>
                <span className="text-zinc-500 block mb-1.5">Containers Alocados:</span>
                {tracking.containers.length === 0 ? (
                  <span className="text-zinc-500 italic">Nenhum container vinculado ainda.</span>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {tracking.containers.map((cn) => (
                      <span
                        key={cn}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-700 font-mono font-bold text-yellow-300"
                      >
                        <Container className="w-3 h-3" />
                        <span>{cn}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Lower Split: Approved Documents + Public Timeline */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-yellow-400" />
                <span>Documentos Liberados para o Cliente</span>
              </h2>
              <span className="text-xs font-mono text-zinc-400">
                {tracking.approvedFiles.length} arquivo(s)
              </span>
            </div>

            {tracking.approvedFiles.length === 0 ? (
              <p className="text-xs text-zinc-500 py-6 text-center">
                Nenhum documento aprovado foi disponibilizado neste portal até o momento.
              </p>
            ) : (
              <div className="divide-y divide-zinc-800 border border-zinc-800 rounded-xl overflow-hidden">
                {tracking.approvedFiles.map((file) => (
                  <div
                    key={file.id}
                    className="p-3 flex items-center justify-between gap-3 bg-zinc-900/40"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{file.name}</p>
                      <p className="text-[11px] text-zinc-400">
                        {file.docType || file.category || 'Documento'} · {file.sizeLabel || 'PDF'}
                      </p>
                    </div>
                    {(file.blobId || file.hasInlineData) && (
                      <button
                        type="button"
                        disabled={downloadingId === file.id}
                        onClick={() => void handleDownloadApprovedFile(file)}
                        className="px-3 py-1.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{downloadingId === file.id ? 'Baixando...' : 'Baixar'}</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-black text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-400" />
              <span>Linha do Tempo de Marcos</span>
            </h2>

            {tracking.timeline.length === 0 ? (
              <p className="text-xs text-zinc-500 py-6 text-center">
                Sem eventos públicos registrados.
              </p>
            ) : (
              <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
                {tracking.timeline.map((ev) => {
                  const cfg = STATUS_CONFIGS[ev.status as ProcessStatus];
                  return (
                    <div
                      key={ev.id}
                      className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 flex items-start justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-bold text-white">{ev.title}</p>
                        {cfg && (
                          <span className="text-[10px] font-semibold text-zinc-400">
                            Etapa: {cfg.label}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-mono text-zinc-400 shrink-0 tabular-nums">
                        {ev.timestamp}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};
