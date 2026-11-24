import React, { useState } from 'react';
import { Download, Smartphone, CheckCircle2, X, MonitorDown } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'sidebar' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="inline-flex items-center space-x-2 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-black">
          <CheckCircle2 className="w-4 h-4" />
          <span>App Instalado (Modo Offline Ativo)</span>
        </div>
      );
    }
    return null;
  }

  const handleAction = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      {variant === 'sidebar' ? (
        <button
          type="button"
          onClick={handleAction}
          className="w-full flex items-center justify-center space-x-2 py-2 px-3 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs transition-all cursor-pointer shadow-sm"
          title="Instalar EXPORT_FLOW para uso offline"
        >
          <MonitorDown className="w-3.5 h-3.5 shrink-0" />
          <span>{isInstallable ? 'Instalar App Offline' : 'Modo Offline / Instalar'}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleAction}
          className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs uppercase tracking-wider transition-all cursor-pointer shadow-md"
        >
          {isIOS ? <Smartphone className="w-4 h-4" /> : <Download className="w-4 h-4" />}
          <span>{isInstallable ? 'Instalar App Offline Agora' : 'Como Instalar / Rodar Offline'}</span>
        </button>
      )}

      {showGuideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-zinc-950 border border-yellow-400/40 p-6 shadow-2xl space-y-4 text-zinc-200">
            <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-3">
              <div>
                <h3 className="text-base font-black text-yellow-400 uppercase tracking-wider">
                  Instalar &amp; Revisar Offline
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  EXPORT_FLOW está pronto para funcionar offline com Service Worker e armazenamento local.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2 text-xs text-zinc-300 leading-relaxed">
                <p className="font-bold text-white">No iPhone / iPad (Safari):</p>
                <ol className="list-decimal list-inside space-y-1 text-zinc-300">
                  <li>Toque no ícone <strong>Compartilhar</strong> na barra do Safari.</li>
                  <li>Role e selecione <strong>Adicionar à Tela de Início</strong>.</li>
                  <li>Abra o ícone criado para acessar o app offline.</li>
                </ol>
              </div>
            ) : (
              <div className="space-y-3 text-xs text-zinc-300 leading-relaxed">
                <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1">
                  <p className="font-black text-yellow-400 uppercase text-[11px]">
                    Opção 1: Instalar direto pelo navegador (PWA)
                  </p>
                  <p>
                    Abra a URL do aplicativo diretamente no Chrome ou Edge (fora do quadro de visualização) e clique no ícone <strong>Instalar</strong> na barra de endereço.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1.5">
                  <p className="font-black text-emerald-400 uppercase text-[11px]">
                    Opção 2: Baixar código completo para revisar offline
                  </p>
                  <p>
                    Use o botão <strong>Download app</strong> no topo do AI Studio para baixar o ZIP do projeto e execute no computador:
                  </p>
                  <pre className="p-2.5 rounded-lg bg-black border border-zinc-800 text-[11px] font-mono text-yellow-300 overflow-x-auto">
                    npm install{'\n'}npm run build{'\n'}npm run preview
                  </pre>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full py-2.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs uppercase tracking-wider cursor-pointer transition-colors"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
};
