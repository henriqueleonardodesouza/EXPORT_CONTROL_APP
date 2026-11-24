import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center space-x-2 rounded-xl bg-zinc-950 border border-yellow-400/60 px-3.5 py-2 text-xs font-bold text-yellow-400 shadow-2xl">
      <WifiOff className="w-3.5 h-3.5 shrink-0 animate-pulse" />
      <span>Modo Offline — Dados salvos localmente disponíveis</span>
    </div>
  );
};
