import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Settings,
  Download,
  Upload,
  RotateCcw,
  HardDrive,
  Laptop,
  FileJson,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Trash2,
  History,
  RefreshCw,
  ArchiveRestore,
  DatabaseBackup,
} from 'lucide-react';
import { Currency, ExportProcess } from '../../types/exportProcess';
import { User, isComexAdmin } from '../../data/repository/UserRepository';
import { serverSyncService } from '../../data/sync/ServerSyncService';
import { getErrorMessage } from '../../utils/errorUtils';
import {
  validateAndParseBackupJson,
  ValidatedBackupPayload,
} from '../../utils/backupValidation';
import { formatOperationalDateTimeBR } from '../../utils/dateUtils';
import { PrimaryButton, OutlinedButton, SecondaryButton } from '../common/Buttons';
import { Modal } from '../common/Modal';
import { PWAInstallButton } from '../common/PWAInstallButton';

interface SettingsScreenProps {
  selectedCurrency: Currency;
  onCurrencyChange: (curr: Currency) => void;
  processes: ExportProcess[];
  onResetData: () => Promise<void> | void;
  onExportJSON: () => void;
  onImportBackup: (
    validated: ValidatedBackupPayload,
    mode: 'merge' | 'replace'
  ) => Promise<void>;
  activeUser?: User;
  onNotify?: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  selectedCurrency,
  onCurrencyChange,
  processes,
  onResetData,
  onExportJSON,
  onImportBackup,
  activeUser,
  onNotify,
}) => {
  const [importText, setImportText] = useState('');
  const [importStatus, setImportStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [demoMode, setDemoMode] = useState<boolean>(() => serverSyncService.isDemoMode());

  // Backup confirmation modal state (#17)
  const [pendingBackup, setPendingBackup] = useState<ValidatedBackupPayload | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [replaceConfirmInput, setReplaceConfirmInput] = useState('');
  const [isApplyingBackup, setIsApplyingBackup] = useState(false);

  // Demo reset modal state (#18)
  const [isDemoResetModalOpen, setIsDemoResetModalOpen] = useState(false);
  const [isResettingDemo, setIsResettingDemo] = useState(false);

  // Admin security center: Backups, Trash & Audit Logs
  const isAdmin = isComexAdmin(activeUser);
  const [adminTab, setAdminTab] = useState<'backups' | 'trash' | 'audit'>('backups');
  const [serverBackups, setServerBackups] = useState<
    Array<{ name: string; sizeBytes: number; createdAt: string; kind: 'diario' | 'manual' }>
  >([]);
  const [retentionDays, setRetentionDays] = useState(30);
  const [lastAutoBackupAt, setLastAutoBackupAt] = useState<string | null>(null);
  const [isCreatingBackup, setIsCreatingBackup] = useState(false);
  const [archivedProcesses, setArchivedProcesses] = useState<
    Array<ExportProcess & { deletedAt?: string; deletedBy?: string }>
  >([]);
  const [auditLogs, setAuditLogs] = useState<
    Array<{
      id: number;
      timestamp: string;
      actorId?: string;
      actorName: string;
      action: string;
      entityType: string;
      entityId?: string;
      summary: string;
      details?: Array<{ field: string; label: string; before: string; after: string }>;
    }>
  >([]);
  const [isLoadingAdminData, setIsLoadingAdminData] = useState(false);
  const [purgeConfirmId, setPurgeConfirmId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setIsLoadingAdminData(true);
    try {
      const [bkpRes, trashRes, auditRes] = await Promise.all([
        serverSyncService.listServerBackups(),
        serverSyncService.listArchivedProcesses(),
        serverSyncService.listAuditLogs(150),
      ]);
      setServerBackups(bkpRes.backups);
      setRetentionDays(bkpRes.retentionDays);
      setLastAutoBackupAt(bkpRes.lastAutoBackupAt);
      setArchivedProcesses(trashRes);
      setAuditLogs(auditRes);
    } catch {
      // Ignore transient errors while offline
    } finally {
      setIsLoadingAdminData(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    return serverSyncService.subscribeSyncState((s) => {
      setDemoMode(s.demoMode);
    });
  }, []);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData, processes.length]);

  const prepareBackupConfirmation = (rawJson: string) => {
    setImportStatus(null);
    try {
      const validated = validateAndParseBackupJson(rawJson, processes);
      setPendingBackup(validated);
      setRestoreMode('merge');
      setReplaceConfirmInput('');
    } catch (err: unknown) {
      setImportStatus({
        type: 'error',
        message: `Erro na validação do backup: ${getErrorMessage(err, 'Formato inválido.')}`,
      });
    }
  };

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!importText.trim()) return;
    prepareBackupConfirmation(importText);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        prepareBackupConfirmation(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmBackupRestore = async () => {
    if (!pendingBackup) return;
    if (restoreMode === 'replace' && replaceConfirmInput.trim().toUpperCase() !== 'CONFIRMAR') {
      return;
    }
    setIsApplyingBackup(true);
    try {
      await onImportBackup(pendingBackup, restoreMode);
      setImportStatus({
        type: 'success',
        message:
          restoreMode === 'replace'
            ? `Base substituída com sucesso (${pendingBackup.summary.validCount} processo(s) restaurado(s)).`
            : `Backup mesclado com sucesso (${pendingBackup.summary.validCount} processo(s) processado(s)).`,
      });
      setPendingBackup(null);
      setImportText('');
      setReplaceConfirmInput('');
    } catch (err: unknown) {
      setImportStatus({
        type: 'error',
        message: `Falha ao restaurar backup: ${getErrorMessage(err, 'Erro no servidor.')}`,
      });
    } finally {
      setIsApplyingBackup(false);
    }
  };

  const handleConfirmDemoReset = async () => {
    setIsResettingDemo(true);
    try {
      await onResetData();
      setIsDemoResetModalOpen(false);
    } finally {
      setIsResettingDemo(false);
    }
  };

  const canUseDemoReset = demoMode && isComexAdmin(activeUser);

  return (
    <div className="space-y-6 animate-fadeIn pb-16 text-xs text-slate-700">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 text-white border border-slate-800 shadow-xl space-y-2">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-semibold">
          <Settings className="w-4 h-4" />
          <span>Configurações &amp; Gestão de Dados</span>
        </div>
        <h2 className="text-2xl font-extrabold tracking-tight">Preferências do Sistema &amp; Backup</h2>
        <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
          Gerencie moedas de exibição, exporte cópias de segurança e restaure backups com validação prévia.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Currency & Interface Preferences */}
        <div className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 shadow-md space-y-5">
          <h3 className="text-base font-black text-white border-b border-zinc-800 pb-2 flex items-center space-x-2">
            <Settings className="w-5 h-5 text-yellow-400" />
            <span>Preferências de Exibição</span>
          </h3>

          <div className="space-y-3">
            <label className="block font-bold text-zinc-200">Moeda Padrão de Visualização</label>
            <div className="grid grid-cols-3 gap-3">
              {(['USD', 'EUR', 'BRL'] as Currency[]).map((c) => (
                <button
                  key={c}
                  onClick={() => onCurrencyChange(c)}
                  className={`p-3 rounded-xl border text-center font-black transition-all cursor-pointer ${
                    selectedCurrency === c
                      ? 'bg-yellow-400 text-black border-yellow-400 shadow-sm'
                      : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-zinc-400">
              Todos os valores monetários nos dashboards e relatórios serão exibidos na moeda selecionada.
            </p>
          </div>
        </div>

        {/* Database Management & Backup */}
        <div className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 shadow-md space-y-5">
          <h3 className="text-base font-black text-white border-b border-zinc-800 pb-2 flex items-center space-x-2">
            <HardDrive className="w-5 h-5 text-emerald-400" />
            <span>Banco SQLite Centralizado no Servidor</span>
          </h3>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-3.5 rounded-xl bg-zinc-900 border border-zinc-800 gap-3">
              <div>
                <p className="font-bold text-white">Exportar Backup JSON</p>
                <p className="text-[11px] text-zinc-400">
                  Baixe uma cópia completa dos {processes.length} processo(s), cadastros e checklists
                </p>
              </div>
              <PrimaryButton size="sm" icon={<Download className="w-4 h-4" />} onClick={onExportJSON}>
                Exportar
              </PrimaryButton>
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-xl bg-zinc-900 border border-zinc-800 gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-bold text-white">Restaurar Dados de Demonstração</p>
                  {!demoMode && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950/70 border border-emerald-700/60 text-emerald-300 text-[10px] font-bold">
                      <Lock className="w-3 h-3" />
                      Protegido (Produção)
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  {demoMode
                    ? 'Ambiente de demonstração ativo — recarrega dados fictícios padrão'
                    : 'Bloqueado em produção para impedir substituição acidental de processos reais'}
                </p>
              </div>
              <OutlinedButton
                size="sm"
                icon={<RotateCcw className="w-4 h-4" />}
                disabled={!canUseDemoReset}
                onClick={() => setIsDemoResetModalOpen(true)}
                className={!canUseDemoReset ? 'opacity-45 cursor-not-allowed' : ''}
              >
                Restaurar
              </OutlinedButton>
            </div>
          </div>
        </div>
      </div>

      {/* Offline Mode & Local Revision Card */}
      <div className="bg-zinc-950 p-6 rounded-2xl border border-yellow-400/30 shadow-md space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-4">
          <div className="space-y-1">
            <h3 className="text-base font-black text-yellow-400 flex items-center space-x-2">
              <Laptop className="w-5 h-5" />
              <span>Sincronização em Tempo Real &amp; Servidor Local</span>
            </h3>
            <p className="text-xs text-zinc-300 max-w-2xl leading-relaxed">
              Processos, checklists, arquivos, cadastros únicos e usuários são salvos em banco de dados transacional SQLite no servidor e sincronizados em tempo real com fila de recuperação offline.
            </p>
          </div>
          <div className="shrink-0">
            <PWAInstallButton variant="card" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1.5">
            <p className="font-black text-white uppercase text-[11px]">
              1. Instalar como Aplicativo (PWA)
            </p>
            <p className="text-zinc-400 leading-relaxed">
              Instale o EXPORT_FLOW no Windows, Mac, Android ou iPhone para abrir em janela própria e consultar seus dados com rapidez.
            </p>
          </div>
          <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1.5">
            <p className="font-black text-white uppercase text-[11px]">
              2. Rodar em Servidor Local da Empresa
            </p>
            <p className="text-zinc-400 leading-relaxed">
              Baixe o projeto (.zip) em <strong className="text-yellow-400">Download app</strong> e execute{' '}
              <code className="px-1.5 py-0.5 rounded bg-black text-yellow-300">
                npm install &amp;&amp; npm run build &amp;&amp; npm start
              </code>{' '}
              para compartilhar na rede local na porta 3000.
            </p>
          </div>
        </div>
      </div>

      {/* Import Backup JSON Form */}
      <div className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 shadow-md space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-2">
          <div>
            <h3 className="text-base font-black text-white flex items-center space-x-2">
              <Upload className="w-5 h-5 text-yellow-400" />
              <span>Importar &amp; Restaurar Backup JSON</span>
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              O arquivo é validado antes da gravação e você poderá escolher entre mesclar ou substituir a base.
            </p>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-yellow-400 font-bold text-xs cursor-pointer transition-colors"
            >
              <FileJson className="w-3.5 h-3.5" />
              <span>Selecionar Arquivo .json</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleImportSubmit} className="space-y-3">
          <textarea
            rows={4}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="Cole aqui o JSON do backup ou selecione o arquivo .json acima para validar..."
            className="w-full p-3 bg-zinc-900 border border-zinc-700 text-yellow-400 rounded-xl font-mono text-xs focus:bg-black focus:ring-2 focus:ring-yellow-400"
          />

          {importStatus && (
            <p
              className={`p-2.5 rounded-xl font-semibold text-xs ${
                importStatus.type === 'success'
                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                  : 'bg-rose-950 text-rose-300 border border-rose-800'
              }`}
            >
              {importStatus.message}
            </p>
          )}

          <div className="flex justify-end">
            <SecondaryButton type="submit" icon={<Upload className="w-4 h-4" />}>
              Validar e Restaurar JSON
            </SecondaryButton>
          </div>
        </form>
      </div>

      {/* Admin Security Center: Daily SQLite Backups, Process Trash & Audit Trail */}
      {isAdmin && (
        <div className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 shadow-md space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-zinc-800 pb-3">
            <div>
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <DatabaseBackup className="w-5 h-5 text-yellow-400" />
                <span>Segurança, Backups Diários, Lixeira &amp; Auditoria</span>
              </h3>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Área exclusiva do Administrador Comex — retenção automática de {retentionDays} cópias SQLite, restauração de processos arquivados e trilha completa de alterações.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void loadAdminData()}
                disabled={isLoadingAdminData}
                className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingAdminData ? 'animate-spin' : ''}`} />
                <span>Atualizar</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              {
                id: 'backups' as const,
                label: `Backups SQLite (${serverBackups.length})`,
                icon: HardDrive,
              },
              {
                id: 'trash' as const,
                label: `Lixeira (${archivedProcesses.length})`,
                icon: Trash2,
              },
              {
                id: 'audit' as const,
                label: `Trilha de Auditoria (${auditLogs.length})`,
                icon: History,
              },
            ].map((t) => {
              const Icon = t.icon;
              const active = adminTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAdminTab(t.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black inline-flex items-center gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-yellow-400 text-black'
                      : 'bg-zinc-900 text-zinc-300 border border-zinc-800 hover:bg-zinc-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {adminTab === 'backups' && (
            <div className="space-y-3 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-900 border border-zinc-800">
                <div className="space-y-0.5">
                  <p className="font-bold text-white">
                    Backup Automático Diário do Banco SQLite
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    {lastAutoBackupAt
                      ? `Último snapshot automático: ${formatOperationalDateTimeBR(lastAutoBackupAt)} · Retenção: ${retentionDays} arquivos`
                      : `Snapshots salvos automaticamente em data/backups/ (retenção: ${retentionDays} arquivos)`}
                  </p>
                </div>
                <PrimaryButton
                  size="sm"
                  icon={<DatabaseBackup className="w-4 h-4" />}
                  disabled={isCreatingBackup}
                  onClick={async () => {
                    setIsCreatingBackup(true);
                    try {
                      const res = await serverSyncService.createServerBackupNow();
                      setServerBackups(res.backups);
                      onNotify?.('success', `Backup ${res.backup.name} criado com sucesso!`);
                      void loadAdminData();
                    } catch (err: unknown) {
                      onNotify?.('error', getErrorMessage(err, 'Erro ao gerar backup SQLite.'));
                    } finally {
                      setIsCreatingBackup(false);
                    }
                  }}
                >
                  {isCreatingBackup ? 'Gerando...' : 'Gerar Cópia Agora'}
                </PrimaryButton>
              </div>

              {serverBackups.length === 0 ? (
                <p className="text-zinc-400 p-4 text-center bg-zinc-900/50 rounded-xl border border-zinc-800">
                  Nenhum arquivo de backup encontrado ainda.
                </p>
              ) : (
                <div className="divide-y divide-zinc-800 rounded-xl border border-zinc-800 overflow-hidden max-h-72 overflow-y-auto">
                  {serverBackups.map((b) => (
                    <div
                      key={b.name}
                      className="px-4 py-3 bg-zinc-900/40 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-white truncate">{b.name}</span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                              b.kind === 'diario'
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                : 'bg-yellow-400/15 text-yellow-300 border border-yellow-400/30'
                            }`}
                          >
                            {b.kind === 'diario' ? 'Diário' : 'Manual'}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-0.5 tabular-nums">
                          {formatOperationalDateTimeBR(b.createdAt)} · {(b.sizeBytes / 1024).toFixed(1)} KB
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void serverSyncService.downloadServerBackup(b.name)}
                        className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-yellow-400 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Baixar .db</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {adminTab === 'trash' && (
            <div className="space-y-3 text-xs">
              {archivedProcesses.length === 0 ? (
                <div className="p-6 text-center bg-zinc-900/50 rounded-xl border border-zinc-800 text-zinc-400">
                  A lixeira está vazia. Processos arquivados aparecem aqui com todos os documentos preservados.
                </div>
              ) : (
                <div className="divide-y divide-zinc-800 rounded-xl border border-zinc-800 overflow-hidden max-h-80 overflow-y-auto">
                  {archivedProcesses.map((proc) => (
                    <div
                      key={proc.id}
                      className="p-4 bg-zinc-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-black text-yellow-400">{proc.id}</span>
                          <span className="font-bold text-white">{proc.cliente}</span>
                          <span className="text-[11px] text-zinc-400">
                            · {proc.arquivos?.length || 0} arquivo(s) preservado(s)
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400">
                          Arquivado em{' '}
                          {proc.deletedAt ? formatOperationalDateTimeBR(proc.deletedAt) : '—'}{' '}
                          {proc.deletedBy ? `por ${proc.deletedBy}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const res = await serverSyncService.restoreArchivedProcess(proc.id);
                              setArchivedProcesses(res.trash);
                              await serverSyncService.refreshWorkspace();
                              onNotify?.('success', `Processo ${proc.id} restaurado para a base ativa.`);
                              void loadAdminData();
                            } catch (err: unknown) {
                              onNotify?.('error', getErrorMessage(err, 'Erro ao restaurar processo.'));
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <ArchiveRestore className="w-3.5 h-3.5" />
                          <span>Restaurar</span>
                        </button>
                        {purgeConfirmId === proc.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  const res =
                                    await serverSyncService.permanentlyDeleteArchivedProcess(proc.id);
                                  setArchivedProcesses(res.trash);
                                  setPurgeConfirmId(null);
                                  onNotify?.(
                                    'info',
                                    `Processo ${proc.id} removido definitivamente.`
                                  );
                                  void loadAdminData();
                                } catch (err: unknown) {
                                  onNotify?.(
                                    'error',
                                    getErrorMessage(err, 'Erro ao excluir definitivamente.')
                                  );
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-black text-xs cursor-pointer"
                            >
                              Confirmar Exclusão
                            </button>
                            <button
                              type="button"
                              onClick={() => setPurgeConfirmId(null)}
                              className="px-2 py-1.5 rounded-lg bg-zinc-800 text-zinc-300 text-xs cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPurgeConfirmId(proc.id)}
                            className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-rose-950 border border-zinc-700 hover:border-rose-500/50 text-rose-400 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Excluir Definitivo</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {adminTab === 'audit' && (
            <div className="space-y-2 text-xs max-h-96 overflow-y-auto divide-y divide-zinc-800 rounded-xl border border-zinc-800">
              {auditLogs.length === 0 ? (
                <p className="p-6 text-center text-zinc-400">Nenhum evento de auditoria registrado.</p>
              ) : (
                auditLogs.map((log) => (
                  <div key={log.id} className="p-3.5 bg-zinc-900/40 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-yellow-400 font-mono font-bold text-[10px]">
                          {log.action}
                        </span>
                        {log.entityId && (
                          <span className="font-mono font-bold text-white">{log.entityId}</span>
                        )}
                        <span className="text-zinc-300 font-semibold">{log.actorName}</span>
                      </div>
                      <span className="text-[11px] text-zinc-400 font-mono tabular-nums">
                        {formatOperationalDateTimeBR(log.timestamp)}
                      </span>
                    </div>
                    <p className="text-zinc-200">{log.summary}</p>
                    {Array.isArray(log.details) && log.details.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {log.details.map((d, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-0.5 rounded bg-black/60 border border-zinc-800 text-[10px] text-zinc-300"
                          >
                            <strong className="text-zinc-400">{d.label}:</strong> {d.before} &rarr;{' '}
                            <span className="text-yellow-300">{d.after}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* User Profile Info */}
      <div className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 shadow-md space-y-4">
        <div className="flex items-center space-x-3">
          <div className="w-12 h-12 rounded-2xl bg-yellow-400 text-black font-black text-lg flex items-center justify-center shadow-md">
            EX
          </div>
          <div>
            <h4 className="text-base font-bold text-white">EXPORT_FLOW Enterprise</h4>
            <p className="text-xs text-zinc-400">
              Usuário Conectado: {activeUser?.name || 'Usuário'} ({activeUser?.email || 'export04@protork.com'}) ·{' '}
              {activeUser?.role || 'Analista Comex'}
            </p>
          </div>
        </div>
      </div>

      {/* Modal de Validação & Confirmação de Restauração de Backup (#17) */}
      <Modal
        isOpen={Boolean(pendingBackup)}
        onClose={() => !isApplyingBackup && setPendingBackup(null)}
        title="Confirmar Restauração de Backup JSON"
        subtitle={
          pendingBackup?.exportedAt
            ? `Backup gerado em ${formatOperationalDateTimeBR(pendingBackup.exportedAt)}`
            : 'Revise o resumo da validação antes de gravar no banco'
        }
        maxWidth="max-w-xl"
      >
        {pendingBackup && (
          <div className="space-y-4 text-xs text-slate-700">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <span className="text-[10px] font-bold uppercase text-emerald-700 block">
                  Válidos
                </span>
                <span className="text-lg font-extrabold text-emerald-900">
                  {pendingBackup.summary.validCount}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200">
                <span className="text-[10px] font-bold uppercase text-indigo-700 block">
                  Novos IDs
                </span>
                <span className="text-lg font-extrabold text-indigo-900">
                  {pendingBackup.summary.newCount}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                <span className="text-[10px] font-bold uppercase text-amber-700 block">
                  Já Existentes
                </span>
                <span className="text-lg font-extrabold text-amber-900">
                  {pendingBackup.summary.conflictCount}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                <span className="text-[10px] font-bold uppercase text-rose-700 block">
                  Ignorados
                </span>
                <span className="text-lg font-extrabold text-rose-900">
                  {pendingBackup.summary.invalidCount}
                </span>
              </div>
            </div>

            {(pendingBackup.summary.importersCount > 0 ||
              pendingBackup.summary.hasMasterData ||
              pendingBackup.summary.templatesCount > 0) && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 flex flex-wrap gap-3">
                <span className="font-bold">Dados adicionais incluídos:</span>
                {pendingBackup.summary.importersCount > 0 && (
                  <span>{pendingBackup.summary.importersCount} importador(es)</span>
                )}
                {pendingBackup.summary.hasMasterData && <span>Cadastro Único</span>}
                {pendingBackup.summary.templatesCount > 0 && (
                  <span>{pendingBackup.summary.templatesCount} modelo(s) de checklist</span>
                )}
              </div>
            )}

            {pendingBackup.invalidItems.length > 0 && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 space-y-1 max-h-28 overflow-y-auto">
                <p className="font-bold text-rose-800 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Registros inválidos ignorados ({pendingBackup.invalidItems.length}):</span>
                </p>
                {pendingBackup.invalidItems.slice(0, 6).map((inv, idx) => (
                  <p key={idx} className="text-[11px] text-rose-700">
                    Linha #{inv.index + 1} {inv.id ? `(${inv.id})` : ''}: {inv.reason}
                  </p>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <span className="font-bold text-slate-800 block">Modo de Restauração:</span>

              <label
                className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                  restoreMode === 'merge'
                    ? 'bg-emerald-50 border-emerald-400'
                    : 'bg-white border-slate-200 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="restoreMode"
                  checked={restoreMode === 'merge'}
                  onChange={() => setRestoreMode('merge')}
                  className="mt-0.5 accent-emerald-600"
                />
                <div>
                  <span className="font-extrabold text-slate-900 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Mesclar e Atualizar (Recomendado)
                  </span>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    Adiciona os {pendingBackup.summary.newCount} novo(s) processo(s) e atualiza os{' '}
                    {pendingBackup.summary.conflictCount} existente(s), preservando os demais processos atuais no servidor.
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                  restoreMode === 'replace'
                    ? 'bg-rose-50 border-rose-400'
                    : 'bg-white border-slate-200 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="restoreMode"
                  checked={restoreMode === 'replace'}
                  onChange={() => setRestoreMode('replace')}
                  className="mt-0.5 accent-rose-600"
                />
                <div>
                  <span className="font-extrabold text-rose-900 flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                    Substituir Toda a Base Atual
                  </span>
                  <p className="text-[11px] text-rose-700 mt-0.5">
                    Remove os {processes.length} processo(s) atuais que não constam neste backup e grava exatamente os dados do arquivo.
                  </p>
                </div>
              </label>

              {restoreMode === 'replace' && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 space-y-1.5">
                  <label className="block font-bold text-rose-900 text-[11px]">
                    Digite <span className="font-mono underline">CONFIRMAR</span> para autorizar a substituição completa:
                  </label>
                  <input
                    type="text"
                    value={replaceConfirmInput}
                    onChange={(e) => setReplaceConfirmInput(e.target.value)}
                    placeholder="CONFIRMAR"
                    className="w-full p-2 rounded-lg border border-rose-300 bg-white font-mono text-xs text-rose-900"
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <OutlinedButton
                type="button"
                disabled={isApplyingBackup}
                onClick={() => setPendingBackup(null)}
              >
                Cancelar
              </OutlinedButton>
              <PrimaryButton
                type="button"
                disabled={
                  isApplyingBackup ||
                  (restoreMode === 'replace' &&
                    replaceConfirmInput.trim().toUpperCase() !== 'CONFIRMAR')
                }
                onClick={() => void handleConfirmBackupRestore()}
              >
                {isApplyingBackup
                  ? 'Restaurando...'
                  : restoreMode === 'replace'
                  ? 'Confirmar Substituição'
                  : 'Confirmar Mesclagem'}
              </PrimaryButton>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal de Confirmação de Reset Demo (#18) */}
      <Modal
        isOpen={isDemoResetModalOpen}
        onClose={() => !isResettingDemo && setIsDemoResetModalOpen(false)}
        title="Restaurar Base de Demonstração?"
        subtitle="Ação disponível exclusivamente em ambiente de demonstração"
        maxWidth="max-w-md"
      >
        <div className="space-y-4 text-xs text-slate-700">
          <p>
            Esta ação substituirá os registros atuais pelos processos de demonstração padrão do sistema. Deseja prosseguir?
          </p>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <OutlinedButton
              type="button"
              disabled={isResettingDemo}
              onClick={() => setIsDemoResetModalOpen(false)}
            >
              Cancelar
            </OutlinedButton>
            <PrimaryButton
              type="button"
              disabled={isResettingDemo}
              onClick={() => void handleConfirmDemoReset()}
            >
              {isResettingDemo ? 'Restaurando...' : 'Confirmar Reset Demo'}
            </PrimaryButton>
          </div>
        </div>
      </Modal>
    </div>
  );
};
