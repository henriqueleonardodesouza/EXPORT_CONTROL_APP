/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ExportProcess,
  ProcessStatus,
  Currency,
  ProformaFile,
  ChecklistItem,
  ProcessFileRecord,
  FileCategory,
  FxRatesSnapshot,
  ProcessReceivablesInfo,
  STATUS_CONFIGS,
} from './types/exportProcess';
import { serverSyncService } from './data/sync/ServerSyncService';
import { exportProcessRepository } from './data/repository/ExportProcessRepository';
import { userRepository, User, isComexAdmin } from './data/repository/UserRepository';
import { importerRepository } from './data/repository/ImporterRepository';
import { masterDataRepository } from './data/repository/MasterDataRepository';
import { checklistTemplateRepository } from './data/repository/ChecklistTemplateRepository';
import {
  DEFAULT_CHECKLIST_TEMPLATES,
  DEFAULT_MASTER_DATA,
  DEMO_SEED_IMPORTERS,
  DEMO_SEED_PROCESSES,
} from './data/initialData';
import { calculateKPIs } from './domain/usecases/exportUseCases';
import { DEFAULT_FX_RATES } from './domain/usecases/ptaxUseCases';
import { recalculateChecklistDeadlines } from './domain/usecases/operationalRulesUseCases';
import { getOperationalTodayIso } from './utils/dateUtils';
import { getErrorMessage } from './utils/errorUtils';
import type { ValidatedBackupPayload } from './utils/backupValidation';

import { Splash } from './components/navigation/Splash';
import { Sidebar, NavTab } from './components/navigation/Sidebar';
import { Header } from './components/navigation/Header';

import { ExecutiveDashboard } from './components/dashboard/ExecutiveDashboard';
import { ProcessListScreen } from './components/process/ProcessListScreen';
import { PendencyCenterScreen } from './components/pendencies/PendencyCenterScreen';
import { ExportCalendarScreen } from './components/calendar/ExportCalendarScreen';
import { ProcessDetailsScreen } from './components/details/ProcessDetailsScreen';
import { ProcessFormScreen } from './components/edit/ProcessFormScreen';
import { FileCenterScreen } from './components/files/FileCenterScreen';
import { MasterDataScreen } from './components/masterdata/MasterDataScreen';
import { FinanceiroScreen } from './components/finance/FinanceiroScreen';
import { ClientPortalScreen } from './components/portal/ClientPortalScreen';
import { InsightsScreen } from './components/insights/InsightsScreen';
import { CalculatorScreen } from './components/calculator/CalculatorScreen';
import { SettingsScreen } from './components/settings/SettingsScreen';
import { UserModal } from './components/user/UserModal';
import { LoginScreen } from './components/auth/LoginScreen';

import { ConfirmDialog } from './components/common/ConfirmDialog';
import { SnackbarContainer, ToastMessage } from './components/common/Snackbar';
import { OfflineIndicator } from './components/common/OfflineIndicator';
import { ErrorBoundary } from './components/common/ErrorBoundary';

export default function App() {
  const portalToken = useMemo(() => {
    if (typeof window === 'undefined') return null;
    const token = new URLSearchParams(window.location.search).get('portal');
    return token && token.trim() ? token.trim() : null;
  }, []);

  const [showSplash, setShowSplash] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [selectedProcessId, setSelectedProcessId] = useState<string | null>(null);
  const [processes, setProcesses] = useState<ExportProcess[]>([]);
  const [currency, setCurrency] = useState<Currency>('USD');
  const [fxRates, setFxRates] = useState<FxRatesSnapshot>(DEFAULT_FX_RATES);
  const [quickSearchText, setQuickSearchText] = useState('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // User Management state
  const [usersList, setUsersList] = useState<User[]>([]);
  const [activeUser, setActiveUser] = useState<User>(
    () => userRepository.getActiveUser()
  );
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Deletion confirm modal state
  const [deleteDialog, setDeleteDialog] = useState<{
    isOpen: boolean;
    processId: string | null;
  }>({ isOpen: false, processId: null });

  const showToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, type, text }]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const handleDismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const startWorkspaceSync = useCallback(async (user: User) => {
    setAuthError(null);
    const syncedUser = await serverSyncService.startSync({
      onProcessesSnapshot: (items) => exportProcessRepository.applyRemoteSnapshot(items),
      onImportersSnapshot: (items) => importerRepository.applyRemoteSnapshot(items),
      onMasterDataSnapshot: (store) => masterDataRepository.applyRemoteSnapshot(store),
      onTemplatesSnapshot: (items) => checklistTemplateRepository.applyRemoteSnapshot(items),
      onUsersSnapshot: (team, selfUser) =>
        userRepository.applyRemoteUsersSnapshot(team, selfUser),
      getSeedData: () => ({
        processes: DEMO_SEED_PROCESSES,
        importers: DEMO_SEED_IMPORTERS,
        masterData: DEFAULT_MASTER_DATA,
        templates: DEFAULT_CHECKLIST_TEMPLATES,
      }),
    });
    setActiveUser(syncedUser || user);
    setIsAuthenticated(true);
  }, []);

  // Subscribe to Repositories, Sync Errors & Restore Server Session
  useEffect(() => {
    let mounted = true;
    const unsubscribeProcess = exportProcessRepository.subscribe((data) => {
      setProcesses(data);
    });
    const unsubscribeUser = userRepository.subscribe((users, active) => {
      setUsersList(users);
      setActiveUser(active);
    });
    const unsubscribeSyncErrors = serverSyncService.subscribeSyncErrors((msg) => {
      showToast('error', msg);
    });

    serverSyncService
      .restoreSession()
      .then(async (sessionUser) => {
        if (!mounted) return;
        if (sessionUser) {
          try {
            await startWorkspaceSync(sessionUser);
          } catch (err: unknown) {
            if (!mounted) return;
            setAuthError(
              getErrorMessage(err, 'Erro ao conectar com o banco de dados do servidor.')
            );
            setIsAuthenticated(false);
          }
        } else {
          serverSyncService.stopSync();
          setIsAuthenticated(false);
        }
      })
      .finally(() => {
        if (mounted) setAuthReady(true);
      });

    return () => {
      mounted = false;
      unsubscribeProcess();
      unsubscribeUser();
      unsubscribeSyncErrors();
      serverSyncService.stopSync();
    };
  }, [startWorkspaceSync, showToast]);

  // Fetch BCB PTAX rates for multi-currency conversion
  useEffect(() => {
    if (portalToken) return;
    let active = true;
    serverSyncService
      .fetchLatestPtax()
      .then((snap) => {
        if (active && snap && snap.usdBrl > 0) {
          setFxRates(snap);
        }
      })
      .catch(() => {
        // fallback already initialized in DEFAULT_FX_RATES
      });
    return () => {
      active = false;
    };
  }, [portalToken]);

  // Calculate KPIs in real-time using Domain UseCase (with real FX normalization)
  const kpis = useMemo(() => {
    return calculateKPIs(processes, currency, fxRates);
  }, [processes, currency, fxRates]);

  const globalTaskCounts = useMemo(() => {
    const todayStr = getOperationalTodayIso();
    let pending = 0;
    let overdue = 0;
    processes.forEach((proc) => {
      if (proc.status === ProcessStatus.FINALIZADO || proc.status === ProcessStatus.CANCELADO) {
        return;
      }
      (proc.checklist || []).forEach((item) => {
        if (!item.completed) {
          pending++;
          if (item.prazo && item.prazo < todayStr) overdue++;
        }
      });
    });
    return { pending, overdue };
  }, [processes]);

  // Active process selected
  const activeProcess = useMemo(() => {
    if (!selectedProcessId) return null;
    return processes.find((p) => p.id === selectedProcessId || p.uuid === selectedProcessId) || null;
  }, [processes, selectedProcessId]);

  // Handlers
  const handleViewProcess = (id: string) => {
    setSelectedProcessId(id);
    setActiveTab('details');
  };

  const handleEditProcess = (id: string) => {
    setSelectedProcessId(id);
    setActiveTab('edit');
  };

  const handleDuplicateProcess = async (id: string) => {
    try {
      const duplicated = await exportProcessRepository.duplicate(id, activeUser.name);
      showToast('success', `Processo ${duplicated.id} duplicado com sucesso!`);
      setSelectedProcessId(duplicated.id);
      setActiveTab('details');
    } catch (err: unknown) {
      showToast('error', `Falha ao duplicar: ${getErrorMessage(err)}`);
    }
  };

  const isAdmin = isComexAdmin(activeUser);

  const handleDeleteRequest = (id: string) => {
    if (!isAdmin) {
      showToast('error', 'Somente o Administrador Comex pode arquivar ou excluir processos.');
      return;
    }
    setDeleteDialog({ isOpen: true, processId: id });
  };

  const handleConfirmDelete = async () => {
    if (!deleteDialog.processId) return;
    const processToDelete = processes.find((p) => p.id === deleteDialog.processId);
    try {
      const success = await exportProcessRepository.delete(deleteDialog.processId);
      if (success) {
        showToast(
          'success',
          `Processo ${processToDelete?.id || ''} movido para a lixeira (arquivos preservados).`
        );
        if (selectedProcessId === deleteDialog.processId) {
          setSelectedProcessId(null);
          setActiveTab('processes');
        }
      } else {
        showToast('error', 'Processo não encontrado para arquivamento.');
      }
    } catch (err: unknown) {
      showToast('error', getErrorMessage(err, 'Erro ao arquivar o processo no servidor.'));
    } finally {
      setDeleteDialog({ isOpen: false, processId: null });
    }
  };

  const handleUpdateStatus = async (id: string, newStatus: ProcessStatus, note?: string) => {
    try {
      await exportProcessRepository.updateStatus(id, newStatus, activeUser.name, note);
      const label = STATUS_CONFIGS[newStatus]?.label || newStatus;
      showToast('success', `Processo ${id} movido para "${label}".`);
    } catch (err: unknown) {
      showToast('error', `Erro ao atualizar status: ${getErrorMessage(err)}`);
    }
  };

  const handleMoveStatus = (processId: string, newStatus: ProcessStatus, note?: string) => {
    void handleUpdateStatus(
      processId,
      newStatus,
      note?.trim() || 'Movimentação registrada via quadro Kanban'
    );
  };

  const handleToggleChecklistItem = async (processId: string, itemId: string) => {
    try {
      await exportProcessRepository.toggleChecklistItem(processId, itemId, activeUser.name);
    } catch (err: unknown) {
      showToast('error', `Erro ao atualizar tarefa: ${getErrorMessage(err)}`);
    }
  };

  const handleQuickAddChecklistItem = async (processId: string, title: string) => {
    try {
      await exportProcessRepository.addChecklistItem(processId, { title }, activeUser.name);
      showToast('success', `Pendência "${title}" adicionada ao processo ${processId}.`);
    } catch (err: unknown) {
      showToast('error', `Erro ao adicionar tarefa: ${getErrorMessage(err)}`);
    }
  };

  const handleAddChecklistItem = async (
    processId: string,
    item: { title: string; responsavel?: string; prazo?: string; categoria?: string }
  ) => {
    try {
      await exportProcessRepository.addChecklistItem(processId, item, activeUser.name);
      showToast('success', `Tarefa "${item.title}" adicionada ao checklist.`);
    } catch (err: unknown) {
      showToast('error', `Erro ao adicionar tarefa: ${getErrorMessage(err)}`);
    }
  };

  const handleUpdateChecklistItem = async (
    processId: string,
    itemId: string,
    patch: Partial<ChecklistItem>
  ) => {
    try {
      await exportProcessRepository.updateChecklistItem(processId, itemId, patch, activeUser.name);
    } catch (err: unknown) {
      showToast('error', `Erro ao atualizar tarefa: ${getErrorMessage(err)}`);
    }
  };

  const handleDeleteChecklistItem = async (processId: string, itemId: string) => {
    try {
      await exportProcessRepository.deleteChecklistItem(processId, itemId, activeUser.name);
      showToast('info', 'Tarefa removida do checklist.');
    } catch (err: unknown) {
      showToast('error', `Erro ao excluir tarefa: ${getErrorMessage(err)}`);
    }
  };

  const handleApplyChecklistTemplate = async (
    processId: string,
    templateId: string,
    mode: 'replace' | 'merge'
  ) => {
    try {
      await exportProcessRepository.applyChecklistTemplate(
        processId,
        templateId,
        mode,
        activeUser.name
      );
      showToast('success', 'Modelo de checklist aplicado ao processo.');
    } catch (err: unknown) {
      showToast('error', `Erro ao aplicar modelo: ${getErrorMessage(err)}`);
    }
  };

  const handleRecalculateChecklistDeadlines = async (processId: string) => {
    try {
      const proc = exportProcessRepository.getById(processId);
      if (!proc) return;
      const recalculated = recalculateChecklistDeadlines(proc.checklist || [], {
        embarque: proc.embarque,
        previsao: proc.previsao,
        etd: proc.etd,
        eta: proc.eta,
        dataNf: proc.dataNf,
        deadlineDraft: proc.deadlineDraft,
        deadlineCarga: proc.deadlineCarga,
        previsaoEmbarque: proc.previsaoEmbarque,
      });
      await exportProcessRepository.replaceChecklist(
        processId,
        recalculated,
        activeUser.name,
        'Prazos do checklist recalculados automaticamente com base nos deadlines do processo'
      );
      showToast('success', 'Prazos das tarefas pendentes recalculados com base nos deadlines!');
    } catch (err: unknown) {
      showToast('error', `Erro ao recalcular prazos: ${getErrorMessage(err)}`);
    }
  };

  const handleUpdateRecebimento = async (
    processId: string,
    recebimento: ProcessReceivablesInfo
  ) => {
    try {
      await exportProcessRepository.updateProcessPatch(
        processId,
        { recebimento },
        activeUser.name,
        'Recebimento & Câmbio atualizado'
      );
      showToast('success', `Parcelas e câmbio de ${processId} atualizados com sucesso.`);
    } catch (err: unknown) {
      showToast('error', `Erro ao atualizar recebimento: ${getErrorMessage(err)}`);
    }
  };

  const handleUpdateProcessPatch = async (
    processId: string,
    patch: Partial<ExportProcess>,
    timelineNote?: string
  ) => {
    try {
      await exportProcessRepository.updateProcessPatch(
        processId,
        patch,
        activeUser.name,
        timelineNote
      );
    } catch (err: unknown) {
      showToast('error', `Erro ao atualizar processo: ${getErrorMessage(err)}`);
    }
  };

  const handleAddProcessFile = async (processId: string, fileRecord: ProcessFileRecord) => {
    try {
      await exportProcessRepository.addProcessFile(processId, fileRecord, activeUser.name);
      showToast('success', `Arquivo "${fileRecord.name}" salvo na pasta ${fileRecord.category}.`);
    } catch (err: unknown) {
      showToast('error', `Erro ao anexar arquivo: ${getErrorMessage(err)}`);
    }
  };

  const handleUpdateProcessFileCategory = async (
    processId: string,
    fileId: string,
    category: FileCategory
  ) => {
    try {
      await exportProcessRepository.updateProcessFileCategory(
        processId,
        fileId,
        category,
        activeUser.name
      );
      showToast('info', `Arquivo movido para a pasta ${category}.`);
    } catch (err: unknown) {
      showToast('error', `Erro ao mover arquivo: ${getErrorMessage(err)}`);
    }
  };

  const handleUpdateProcessFile = async (
    processId: string,
    fileId: string,
    patch: Partial<ProcessFileRecord>
  ) => {
    try {
      await exportProcessRepository.updateProcessFile(processId, fileId, patch, activeUser.name);
      showToast('success', 'Metadados do documento atualizados.');
    } catch (err: unknown) {
      showToast('error', `Erro ao atualizar documento: ${getErrorMessage(err)}`);
    }
  };

  const handleReplaceProcessFileVersion = async (
    processId: string,
    targetFileId: string,
    newFile: ProcessFileRecord
  ) => {
    try {
      await exportProcessRepository.replaceProcessFileWithNewVersion(
        processId,
        targetFileId,
        newFile,
        activeUser.name
      );
      showToast(
        'success',
        `Nova versão de "${newFile.name}" registrada; anterior marcada como substituída.`
      );
    } catch (err: unknown) {
      showToast('error', `Erro ao substituir versão: ${getErrorMessage(err)}`);
    }
  };

  const handleDeleteProcessFile = async (processId: string, fileId: string) => {
    try {
      await exportProcessRepository.deleteProcessFile(processId, fileId, activeUser.name);
      showToast('info', 'Arquivo removido da pasta do processo.');
    } catch (err: unknown) {
      showToast('error', `Erro ao excluir arquivo: ${getErrorMessage(err)}`);
    }
  };

  const handleQuickSaveProforma = async (processId: string, proforma: ProformaFile) => {
    try {
      const existing = exportProcessRepository.getById(processId);
      if (!existing) return;
      await exportProcessRepository.update({
        ...existing,
        proforma: { ...proforma, saved: true },
        atualizadoPor: activeUser.name,
      });
      showToast('success', `Proforma salva no processo ${processId}.`);
    } catch (err: unknown) {
      showToast('error', `Erro ao salvar Proforma: ${getErrorMessage(err)}`);
    }
  };

  const handleSaveProcess = async (processData: ExportProcess, financialNote?: string) => {
    try {
      if (activeTab === 'edit' && selectedProcessId) {
        const updated = await exportProcessRepository.update(
          {
            ...processData,
            responsavel: processData.responsavel || activeProcess?.responsavel || activeUser.name,
            criadoPor: activeProcess?.criadoPor || processData.criadoPor || processData.responsavel,
            atualizadoPor: activeUser.name,
          },
          financialNote
        );
        importerRepository.upsertFromProcess(updated);
        masterDataRepository.upsertFromProcess(updated);
        showToast('success', `Processo ${updated.id} atualizado por ${activeUser.name}!`);
        setSelectedProcessId(updated.id);
        setActiveTab('details');
      } else {
        const created = await exportProcessRepository.insert(
          {
            ...processData,
            responsavel: processData.responsavel || activeUser.name,
            criadoPor: activeUser.name,
            atualizadoPor: undefined,
          },
          financialNote
        );
        importerRepository.upsertFromProcess(created);
        masterDataRepository.upsertFromProcess(created);
        showToast('success', `Novo processo ${created.id} criado por ${activeUser.name}!`);
        setSelectedProcessId(created.id);
        setActiveTab('details');
      }
    } catch (err: unknown) {
      showToast('error', `Erro ao salvar processo: ${getErrorMessage(err)}`);
    }
  };

  const handleResetData = async () => {
    try {
      await exportProcessRepository.resetToSeedData();
      showToast('info', 'Base de demonstração restaurada com sucesso.');
    } catch (err: unknown) {
      showToast('error', getErrorMessage(err, 'Não foi possível restaurar os dados de exemplo.'));
      throw err;
    }
  };

  const handleExportJSON = () => {
    const fullBackup = {
      version: 3,
      exportedAt: new Date().toISOString(),
      processes: exportProcessRepository.getAll(),
      importers: importerRepository.getAll(),
      masterData: masterDataRepository.getStore(),
      checklistTemplates: checklistTemplateRepository.getAll(),
    };
    const jsonStr = JSON.stringify(fullBackup, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `EXPORT_FLOW_BACKUP_${getOperationalTodayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('success', 'Backup completo (processos, cadastros e modelos) baixado com sucesso!');
  };

  const handleImportBackup = async (
    validated: ValidatedBackupPayload,
    mode: 'merge' | 'replace'
  ) => {
    try {
      await exportProcessRepository.applyValidatedBackup(validated, mode);
      showToast(
        'success',
        mode === 'replace'
          ? `Base substituída com ${validated.summary.validCount} processo(s) restaurado(s)!`
          : `Backup mesclado: ${validated.summary.validCount} processo(s) sincronizado(s)!`
      );
    } catch (err: unknown) {
      showToast('error', getErrorMessage(err, 'Erro ao aplicar restauração de backup.'));
      throw err;
    }
  };

  const handleCreateUser = async (newUser: {
    name: string;
    email: string;
    role: string;
    password: string;
    avatarBg: string;
    avatarUrl?: string;
  }) => {
    try {
      const created = await userRepository.createUser(newUser);
      showToast('success', `Usuário ${created.name} cadastrado com sucesso!`);
    } catch (err: unknown) {
      showToast('error', getErrorMessage(err));
      throw err;
    }
  };

  const handleUpdateUser = async (userId: string, data: Partial<User>) => {
    try {
      const updated = await userRepository.updateUser(userId, data);
      showToast('success', `Dados do usuário ${updated.name} atualizados com sucesso!`);
    } catch (err: unknown) {
      showToast('error', getErrorMessage(err));
      throw err;
    }
  };

  const handleDeleteUser = async (userId: string) => {
    try {
      await userRepository.deleteUser(userId);
      showToast('info', 'Usuário removido do sistema.');
    } catch (err: unknown) {
      showToast('error', getErrorMessage(err));
    }
  };

  const handleLoginSuccess = async (user: User) => {
    await startWorkspaceSync(user);
  };

  const handleLogout = async () => {
    await serverSyncService.logout();
    setIsAuthenticated(false);
    setIsUserModalOpen(false);
    setSelectedProcessId(null);
    setActiveTab('dashboard');
  };

  if (portalToken) {
    return (
      <ErrorBoundary>
        <ClientPortalScreen token={portalToken} />
      </ErrorBoundary>
    );
  }

  if (showSplash || !authReady) {
    return <Splash onFinish={() => setShowSplash(false)} />;
  }

  if (!isAuthenticated) {
    return (
      <ErrorBoundary>
        <LoginScreen
          onLoginSuccess={handleLoginSuccess}
          initialError={authError}
        />
        <OfflineIndicator />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-zinc-900 text-zinc-100 flex flex-col lg:flex-row font-sans selection:bg-yellow-400 selection:text-black">
        {/* Sidebar Navigation */}
        <Sidebar
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            if (tab !== 'details' && tab !== 'edit') {
              setSelectedProcessId(null);
            }
          }}
          activeProcessesCount={kpis.processosAtivos}
          pendingTasksCount={globalTaskCounts.pending}
          overdueTasksCount={globalTaskCounts.overdue}
          isOpenMobile={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
          activeUser={activeUser}
          onOpenUserModal={() => setIsUserModalOpen(true)}
          onLogout={handleLogout}
        />

        {/* Main Right Content Area */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Top Header */}
          <Header
            activeTab={activeTab}
            onTabChange={setActiveTab}
            onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
            selectedCurrency={currency}
            onCurrencyChange={setCurrency}
            fxRates={fxRates}
            quickSearchText={quickSearchText}
            onQuickSearchChange={setQuickSearchText}
            activeUser={activeUser}
            onOpenUserModal={() => setIsUserModalOpen(true)}
          />

          {/* Page Content View Router */}
          <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
            {activeTab === 'dashboard' && (
              <ExecutiveDashboard
                processes={processes}
                kpis={kpis}
                currency={currency}
                fxRates={fxRates}
                onViewProcess={handleViewProcess}
                onNewProcess={() => setActiveTab('new')}
                onViewAllProcesses={() => setActiveTab('processes')}
                onViewInsights={() => setActiveTab('insights')}
              />
            )}

            {activeTab === 'processes' && (
              <ProcessListScreen
                processes={processes}
                currency={currency}
                fxRates={fxRates}
                initialSearchText={quickSearchText}
                onViewProcess={handleViewProcess}
                onEditProcess={handleEditProcess}
                onDuplicateProcess={handleDuplicateProcess}
                onDeleteProcess={handleDeleteRequest}
                canDeleteProcess={isAdmin}
                onNewProcess={() => setActiveTab('new')}
                onMoveStatus={handleMoveStatus}
                onToggleChecklistItem={handleToggleChecklistItem}
                onQuickAddChecklistItem={handleQuickAddChecklistItem}
              />
            )}

            {activeTab === 'pendencies' && (
              <PendencyCenterScreen
                processes={processes}
                users={usersList}
                activeUser={activeUser}
                onViewProcess={handleViewProcess}
                onToggleChecklistItem={handleToggleChecklistItem}
                onUpdateChecklistItem={handleUpdateChecklistItem}
                onAddChecklistItem={handleAddChecklistItem}
              />
            )}

            {activeTab === 'financeiro' && (
              <FinanceiroScreen
                processes={processes}
                fxRates={fxRates}
                onViewProcess={handleViewProcess}
                onUpdateRecebimento={handleUpdateRecebimento}
              />
            )}

            {activeTab === 'calendar' && (
              <ExportCalendarScreen
                processes={processes}
                onViewProcess={handleViewProcess}
              />
            )}

            {activeTab === 'files' && (
              <FileCenterScreen
                processes={processes}
                activeUserName={activeUser.name}
                onViewProcess={handleViewProcess}
                onAddFile={handleAddProcessFile}
                onUpdateFileCategory={handleUpdateProcessFileCategory}
                onUpdateFile={handleUpdateProcessFile}
                onReplaceFileVersion={handleReplaceProcessFileVersion}
                onDeleteFile={handleDeleteProcessFile}
              />
            )}

            {activeTab === 'masterdata' && (
              <MasterDataScreen onOpenUserModal={() => setIsUserModalOpen(true)} />
            )}

            {activeTab === 'details' && activeProcess && (
              <ProcessDetailsScreen
                process={activeProcess}
                currency={currency}
                fxRates={fxRates}
                activeUserName={activeUser.name}
                onBack={() => setActiveTab('processes')}
                onEdit={handleEditProcess}
                onDuplicate={handleDuplicateProcess}
                onDelete={handleDeleteRequest}
                canDelete={isAdmin}
                onUpdateStatus={handleUpdateStatus}
                onToggleChecklistItem={handleToggleChecklistItem}
                onAddChecklistItem={handleAddChecklistItem}
                onUpdateChecklistItem={handleUpdateChecklistItem}
                onDeleteChecklistItem={handleDeleteChecklistItem}
                onApplyChecklistTemplate={handleApplyChecklistTemplate}
                onRecalculateChecklistDeadlines={handleRecalculateChecklistDeadlines}
                onUpdateProcessPatch={handleUpdateProcessPatch}
                onAddProcessFile={handleAddProcessFile}
                onUpdateProcessFileCategory={handleUpdateProcessFileCategory}
                onUpdateProcessFile={handleUpdateProcessFile}
                onReplaceProcessFileVersion={handleReplaceProcessFileVersion}
                onDeleteProcessFile={handleDeleteProcessFile}
              />
            )}

            {(activeTab === 'new' || (activeTab === 'edit' && activeProcess)) && (
              <ProcessFormScreen
                key={
                  activeTab === 'edit'
                    ? activeProcess?.uuid || activeProcess?.id || 'edit'
                    : 'new'
                }
                initialProcess={activeTab === 'edit' ? activeProcess! : undefined}
                isEditing={activeTab === 'edit'}
                activeUserName={activeUser.name}
                onSave={handleSaveProcess}
                onQuickSaveProforma={handleQuickSaveProforma}
                onCancel={() => {
                  if (selectedProcessId) {
                    setActiveTab('details');
                  } else {
                    setActiveTab('processes');
                  }
                }}
              />
            )}

            {activeTab === 'insights' && (
              <InsightsScreen
                processes={processes}
                kpis={kpis}
                currency={currency}
                fxRates={fxRates}
                onViewProcess={handleViewProcess}
              />
            )}

            {activeTab === 'calculator' && <CalculatorScreen />}

            {activeTab === 'settings' && (
              <SettingsScreen
                selectedCurrency={currency}
                onCurrencyChange={setCurrency}
                processes={processes}
                onResetData={handleResetData}
                onExportJSON={handleExportJSON}
                onImportBackup={handleImportBackup}
                activeUser={activeUser}
                onNotify={showToast}
              />
            )}
          </main>
        </div>

        {/* User Management Modal */}
        <UserModal
          isOpen={isUserModalOpen}
          onClose={() => setIsUserModalOpen(false)}
          users={usersList}
          activeUser={activeUser}
          onCreateUser={handleCreateUser}
          onUpdateUser={handleUpdateUser}
          onDeleteUser={handleDeleteUser}
          onLogout={handleLogout}
        />

        {/* Archive to Trash Confirmation Modal Dialog */}
        <ConfirmDialog
          isOpen={deleteDialog.isOpen}
          title="Arquivar Processo na Lixeira?"
          message={`O processo ${deleteDialog.processId} e todos os seus documentos anexados serão movidos para a Lixeira. Somente o Administrador Comex poderá restaurar ou excluir definitivamente em Configurações.`}
          confirmLabel="Sim, Arquivar na Lixeira"
          cancelLabel="Cancelar"
          variant="danger"
          onConfirm={() => void handleConfirmDelete()}
          onCancel={() => setDeleteDialog({ isOpen: false, processId: null })}
        />

        {/* Snackbar Toasts */}
        <SnackbarContainer toasts={toasts} onDismiss={handleDismissToast} />

        {/* Sync & Offline Status Badge */}
        <OfflineIndicator />
      </div>
    </ErrorBoundary>
  );
}
