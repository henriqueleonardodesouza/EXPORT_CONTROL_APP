import React, { useEffect, useState } from 'react';
import { WifiOff, RefreshCw, AlertTriangle, CloudUpload } from 'lucide-react';
import { serverSyncService, SyncStateSnapshot } from '../../data/sync/ServerSyncService';
import { FileSyncSummary, subscribeFileSync } from '../../data/storage/FileBlobStore';

export const OfflineIndicator: React.FC = () => {
  const [syncState, setSyncState] = useState<SyncStateSnapshot>(() =>
    serverSyncService.getSyncState()
  );
  const [fileSummary, setFileSummary] = useState<FileSyncSummary>({
    pendingUploads: 0,
    errorUploads: 0,
    isSyncing: false,
  });

  useEffect(() => {
    const u1 = serverSyncService.subscribeSyncState(setSyncState);
    const u2 = subscribeFileSync(setFileSummary);
    return () => {
      u1();
      u2();
    };
  }, []);

  const totalPending =
    syncState.pendingCount + fileSummary.pendingUploads + fileSummary.errorUploads;
  const hasIssue =
    !syncState.isOnline ||
    totalPending > 0 ||
    syncState.status === 'SYNCING' ||
    syncState.status === 'ERROR' ||
    fileSummary.isSyncing;

  if (!hasIssue) return null;

  const isSyncing = syncState.status === 'SYNCING' || fileSummary.isSyncing;
  const isError =
    syncState.status === 'ERROR' || fileSummary.errorUploads > 0;

  return (
    <div
      className={`fixed bottom-4 left-4 z-50 flex items-center gap-2.5 rounded-xl bg-zinc-950 border px-3.5 py-2 text-xs font-bold shadow-2xl ${
        isError
          ? 'border-rose-500/80 text-rose-300'
          : 'border-yellow-400/70 text-yellow-400'
      }`}
    >
      {!syncState.isOnline ? (
        <WifiOff className="w-3.5 h-3.5 shrink-0 animate-pulse" />
      ) : isSyncing ? (
        <RefreshCw className="w-3.5 h-3.5 shrink-0 animate-spin" />
      ) : isError ? (
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <CloudUpload className="w-3.5 h-3.5 shrink-0" />
      )}

      <div className="flex flex-col">
        <span>
          {!syncState.isOnline
            ? 'Modo Offline — Alterações salvas na fila local'
            : isSyncing
            ? 'Sincronizando alterações com o servidor...'
            : totalPending > 0
            ? `${totalPending} item(ns) pendente(s) de sincronização`
            : syncState.lastError || 'Falha na última sincronização'}
        </span>
        {(syncState.lastError || fileSummary.lastError) && syncState.isOnline && (
          <span className="text-[10px] font-normal opacity-85 max-w-xs truncate">
            {syncState.lastError || fileSummary.lastError}
          </span>
        )}
      </div>

      {syncState.isOnline && !isSyncing && (
        <button
          type="button"
          onClick={() => void serverSyncService.syncNow()}
          className="ml-1 px-2.5 py-1 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black font-black text-[10px] uppercase tracking-wider cursor-pointer transition-colors"
        >
          Sincronizar
        </button>
      )}
    </div>
  );
};
