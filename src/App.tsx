/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  ExportProcess, 
  ProcessStatus, 
  Currency,
  ProformaFile,
  ChecklistItem,
  ProcessFileRecord,
  FileCategory,
  STATUS_CONFIGS
} from './types/exportProcess';
import { exportProcessRepository } from './data/repository/ExportProcessRepository';
import { userRepository, User } from './data/repository/UserRepository';
import { importerRepository } from './data/repository/ImporterRepository';
import { masterDataRepository } from './data/repository/MasterDataRepository';
import { checklistTemplateRepository } from './data/repository/ChecklistTemplateRepository';
import { calculateKPIs } from './domain/usecases/exportUseCases';

import { Splash } from './components/navigation/Splash';
import { Sidebar, NavTab } from './components/navigation/Sidebar';
import { Header } from './components/navigation/Header';

import { ExecutiveDashboard } from './components/dashboard/ExecutiveDashboard';
import { ProcessListScreen } from './components/process/ProcessListScreen';
import { ProcessDetailsScreen } from './components/details/ProcessDetailsScreen';
import { ProcessFormScreen } from './components/edit/ProcessFormScreen';
import { FileCenterScreen } from './components/files/FileCenterScreen';
import { MasterDataScreen } from './components/masterdata/MasterDataScreen';
import { InsightsScreen } from './components/insights/InsightsScreen';
import { CalculatorScreen } from './components/calculator/CalculatorScreen';
import { SettingsScreen } from './components/settings/SettingsScreen';
import { UserModal } from './components/user/UserModal';
import { LoginScreen } from './components/auth/LoginScreen';

import { ConfirmDialog } from './components/common/ConfirmDialog';
import { SnackbarContainer, ToastMessage } from './components/common/Snackbar';
import { OfflineIndicator } from './components/common/OfflineIndicator';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() =>
    Boolean(userRepository.getPersistedSessionUser())
  );
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [selectedProcessId, setSelectedProcessId] = useState<string | null>(null);
  const [processes, setProcesses] = useState<ExportProcess[]>([]);
  const [currency, setCurrency] = useState<Currency>('USD');
  const [quickSearchText, setQuickSearchText] = useState('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // User Management state
  const [usersList, setUsersList] = useState<User[]>([]);
  const [activeUser, setActiveUser] = useState<User>(
    () => userRepository.getPersistedSessionUser() || userRepository.getActiveUser()
  );
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Deletion confirm modal state
  const [deleteDialog, setDeleteDialog] = useState<{
    isOpen: boolean;
    processId: string | null;
  }>({ isOpen: false, processId: null });

  // Subscribe to Repositories (Observer Pattern)
  useEffect(() => {
    const unsubscribeProcess = exportProcessRepository.subscribe((data) => {
      setProcesses(data);
    });
    const unsubscribeUser = userRepository.subscribe((users, active) => {
      setUsersList(users);
      setActiveUser(active);
    });
    return () => {
      unsubscribeProcess();
      unsubscribeUser();
    };
  }, []);

  const showToast = (type: ToastMessage['type'], text: string) => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, type, text }]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const handleDismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Calculate KPIs in real-time using Domain UseCase
  const kpis = useMemo(() => {
    return calculateKPIs(processes);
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

  const handleDuplicateProcess = (id: string) => {
    try {
      const duplicated = exportProcessRepository.duplicate(id, activeUser.name);
      showToast('success', `Processo ${duplicated.id} duplicado com sucesso!`);
      setSelectedProcessId(duplicated.id);
      setActiveTab('details');
    } catch (err: any) {
      showToast('error', `Falha ao duplicar: ${err.message}`);
    }
  };

  const handleDeleteRequest = (id: string) => {
    setDeleteDialog({ isOpen: true, processId: id });
  };

  const handleConfirmDelete = () => {
    if (!deleteDialog.processId) return;
    const processToDelete = processes.find((p) => p.id === deleteDialog.processId);
    const success = exportProcessRepository.delete(deleteDialog.processId);

    if (success) {
      showToast('success', `Processo ${processToDelete?.id || ''} excluído com sucesso.`);
      if (selectedProcessId === deleteDialog.processId) {
        setSelectedProcessId(null);
        setActiveTab('processes');
      }
    } else {
      showToast('error', 'Erro ao excluir o processo.');
    }
    setDeleteDialog({ isOpen: false, processId: null });
  };

  const handleUpdateStatus = (id: string, newStatus: ProcessStatus, note?: string) => {
    try {
      exportProcessRepository.updateStatus(id, newStatus, activeUser.name, note);
      const label = STATUS_CONFIGS[newStatus]?.label || newStatus;
      showToast('success', `Processo ${id} movido para "${label}".`);
    } catch (err: any) {
      showToast('error', `Erro ao atualizar status: ${err.message}`);
    }
  };

  const handleMoveStatus = (processId: string, newStatus: ProcessStatus) => {
    handleUpdateStatus(processId, newStatus, 'Movimentação registrada via quadro Kanban');
  };

  const handleToggleChecklistItem = (processId: string, itemId: string) => {
    try {
      exportProcessRepository.toggleChecklistItem(processId, itemId, activeUser.name);
    } catch (err: any) {
      showToast('error', `Erro ao atualizar tarefa: ${err.message}`);
    }
  };

  const handleQuickAddChecklistItem = (processId: string, title: string) => {
    try {
      exportProcessRepository.addChecklistItem(processId, { title }, activeUser.name);
      showToast('success', `Pendência "${title}" adicionada ao processo ${processId}.`);
    } catch (err: any) {
      showToast('error', `Erro ao adicionar tarefa: ${err.message}`);
    }
  };

  const handleAddChecklistItem = (
    processId: string,
    item: { title: string; responsavel?: string; prazo?: string; categoria?: string }
  ) => {
    try {
      exportProcessRepository.addChecklistItem(processId, item, activeUser.name);
      showToast('success', `Tarefa "${item.title}" adicionada ao checklist.`);
    } catch (err: any) {
      showToast('error', `Erro ao adicionar tarefa: ${err.message}`);
    }
  };

  const handleUpdateChecklistItem = (
    processId: string,
    itemId: string,
    patch: Partial<ChecklistItem>
  ) => {
    try {
      exportProcessRepository.updateChecklistItem(processId, itemId, patch, activeUser.name);
    } catch (err: any) {
      showToast('error', `Erro ao atualizar tarefa: ${err.message}`);
    }
  };

  const handleDeleteChecklistItem = (processId: string, itemId: string) => {
    try {
      exportProcessRepository.deleteChecklistItem(processId, itemId, activeUser.name);
      showToast('info', 'Tarefa removida do checklist.');
    } catch (err: any) {
      showToast('error', `Erro ao excluir tarefa: ${err.message}`);
    }
  };

  const handleApplyChecklistTemplate = (
    processId: string,
    templateId: string,
    mode: 'replace' | 'merge'
  ) => {
    try {
      exportProcessRepository.applyChecklistTemplate(processId, templateId, mode, activeUser.name);
      showToast('success', 'Modelo de checklist aplicado ao processo.');
    } catch (err: any) {
      showToast('error', `Erro ao aplicar modelo: ${err.message}`);
    }
  };

  const handleAddProcessFile = (processId: string, fileRecord: ProcessFileRecord) => {
    try {
      exportProcessRepository.addProcessFile(processId, fileRecord, activeUser.name);
      showToast('success', `Arquivo "${fileRecord.name}" salvo na pasta ${fileRecord.category}.`);
    } catch (err: any) {
      showToast('error', `Erro ao anexar arquivo: ${err.message}`);
    }
  };

  const handleUpdateProcessFileCategory = (
    processId: string,
    fileId: string,
    category: FileCategory
  ) => {
    try {
      exportProcessRepository.updateProcessFileCategory(processId, fileId, category, activeUser.name);
      showToast('info', `Arquivo movido para a pasta ${category}.`);
    } catch (err: any) {
      showToast('error', `Erro ao mover arquivo: ${err.message}`);
    }
  };

  const handleDeleteProcessFile = (processId: string, fileId: string) => {
    try {
      exportProcessRepository.deleteProcessFile(processId, fileId, activeUser.name);
      showToast('info', 'Arquivo removido da pasta do processo.');
    } catch (err: any) {
      showToast('error', `Erro ao excluir arquivo: ${err.message}`);
    }
  };

  const handleQuickSaveProforma = (processId: string, proforma: ProformaFile) => {
    try {
      const existing = exportProcessRepository.getById(processId);
      if (!existing) return;
      exportProcessRepository.update({
        ...existing,
        proforma: { ...proforma, saved: true },
        atualizadoPor: activeUser.name,
      });
      showToast('success', `Proforma salva no processo ${processId}.`);
    } catch (err: any) {
      showToast('error', `Erro ao salvar Proforma: ${err.message}`);
    }
  };

  const handleSaveProcess = (processData: ExportProcess) => {
    try {
      if (activeTab === 'edit' && selectedProcessId) {
        const updated = exportProcessRepository.update({
          ...processData,
          responsavel: processData.responsavel || activeProcess?.responsavel || activeUser.name,
          criadoPor: activeProcess?.criadoPor || processData.criadoPor || processData.responsavel,
          atualizadoPor: activeUser.name,
        });
        importerRepository.upsertFromProcess(updated);
        masterDataRepository.upsertFromProcess(updated);
        showToast('success', `Processo ${updated.id} atualizado por ${activeUser.name}!`);
        setSelectedProcessId(updated.id);
        setActiveTab('details');
      } else {
        const created = exportProcessRepository.insert({
          ...processData,
          responsavel: processData.responsavel || activeUser.name,
          criadoPor: activeUser.name,
          atualizadoPor: undefined,
        });
        importerRepository.upsertFromProcess(created);
        masterDataRepository.upsertFromProcess(created);
        showToast('success', `Novo processo ${created.id} criado por ${activeUser.name}!`);
        setSelectedProcessId(created.id);
        setActiveTab('details');
      }
    } catch (err: any) {
      showToast('error', `Erro ao salvar processo: ${err.message}`);
    }
  };

  const handleResetData = () => {
    exportProcessRepository.resetToSeedData();
    showToast('info', 'Banco de dados restaurado para os dados de exemplo.');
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
    a.download = `EXPORT_FLOW_BACKUP_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('success', 'Backup completo (processos, cadastros e modelos) baixado com sucesso!');
  };

  const handleImportJSON = (jsonStr: string) => {
    try {
      const parsed = JSON.parse(jsonStr);
      if (Array.isArray(parsed)) {
        exportProcessRepository.importJSON(jsonStr);
      } else if (parsed && Array.isArray(parsed.processes)) {
        exportProcessRepository.importJSON(JSON.stringify(parsed.processes));
        if (Array.isArray(parsed.importers)) {
          importerRepository.replaceAll(parsed.importers);
        }
        if (parsed.masterData) {
          masterDataRepository.replaceStore(parsed.masterData);
        }
        if (Array.isArray(parsed.checklistTemplates)) {
          checklistTemplateRepository.replaceAll(parsed.checklistTemplates);
        }
      } else {
        throw new Error('Formato de backup inválido. Selecione um JSON exportado pelo EXPORT_FLOW.');
      }
      showToast('success', 'Backup de dados importado e sincronizado com sucesso!');
    } catch (err: any) {
      showToast('error', err.message);
    }
  };

  const handleSelectUser = (userId: string) => {
    try {
      const user = userRepository.setActiveUser(userId);
      showToast('info', `Usuário ativo alterado para ${user.name}`);
    } catch (err: any) {
      showToast('error', err.message);
    }
  };

  const handleCreateUser = (newUser: Omit<User, 'id'>) => {
    try {
      const created = userRepository.createUser(newUser);
      showToast('success', `Usuário ${created.name} cadastrado e ativado!`);
    } catch (err: any) {
      showToast('error', err.message);
    }
  };

  const handleUpdateUser = (userId: string, data: Partial<User>) => {
    try {
      const updated = userRepository.updateUser(userId, data);
      showToast('success', `Dados do usuário ${updated.name} atualizados com sucesso!`);
    } catch (err: any) {
      showToast('error', err.message);
    }
  };

  const handleDeleteUser = (userId: string) => {
    try {
      userRepository.deleteUser(userId);
      showToast('info', 'Usuário removido da lista.');
    } catch (err: any) {
      showToast('error', err.message);
    }
  };

  const handleLoginSuccess = (
    user: User,
    options?: { keepConnected?: boolean }
  ) => {
    userRepository.setPersistedSession(options?.keepConnected ? user.id : null);
    setActiveUser(user);
    setIsAuthenticated(true);
    setActiveTab('dashboard');
    showToast('success', `Bem-vindo(a), ${user.name}!`);
  };

  const handleLogout = () => {
    userRepository.setPersistedSession(null);
    setIsAuthenticated(false);
    setIsUserModalOpen(false);
    setSelectedProcessId(null);
    setActiveTab('dashboard');
  };

  if (showSplash) {
    return <Splash onFinish={() => setShowSplash(false)} />;
  }

  if (!isAuthenticated) {
    return (
      <>
        <LoginScreen onLoginSuccess={handleLoginSuccess} />
        <OfflineIndicator />
      </>
    );
  }

  return (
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
              initialSearchText={quickSearchText}
              onViewProcess={handleViewProcess}
              onEditProcess={handleEditProcess}
              onDuplicateProcess={handleDuplicateProcess}
              onDeleteProcess={handleDeleteRequest}
              onNewProcess={() => setActiveTab('new')}
              onMoveStatus={handleMoveStatus}
              onToggleChecklistItem={handleToggleChecklistItem}
              onQuickAddChecklistItem={handleQuickAddChecklistItem}
            />
          )}

          {activeTab === 'files' && (
            <FileCenterScreen
              processes={processes}
              activeUserName={activeUser.name}
              onViewProcess={handleViewProcess}
              onAddFile={handleAddProcessFile}
              onUpdateFileCategory={handleUpdateProcessFileCategory}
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
              activeUserName={activeUser.name}
              onBack={() => setActiveTab('processes')}
              onEdit={handleEditProcess}
              onDuplicate={handleDuplicateProcess}
              onDelete={handleDeleteRequest}
              onUpdateStatus={handleUpdateStatus}
              onToggleChecklistItem={handleToggleChecklistItem}
              onAddChecklistItem={handleAddChecklistItem}
              onUpdateChecklistItem={handleUpdateChecklistItem}
              onDeleteChecklistItem={handleDeleteChecklistItem}
              onApplyChecklistTemplate={handleApplyChecklistTemplate}
              onAddProcessFile={handleAddProcessFile}
              onUpdateProcessFileCategory={handleUpdateProcessFileCategory}
              onDeleteProcessFile={handleDeleteProcessFile}
            />
          )}

          {(activeTab === 'new' || (activeTab === 'edit' && activeProcess)) && (
            <ProcessFormScreen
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
            <InsightsScreen processes={processes} kpis={kpis} currency={currency} />
          )}

          {activeTab === 'calculator' && <CalculatorScreen />}

          {activeTab === 'settings' && (
            <SettingsScreen
              selectedCurrency={currency}
              onCurrencyChange={setCurrency}
              onResetData={handleResetData}
              onExportJSON={handleExportJSON}
              onImportJSON={handleImportJSON}
            />
          )}
        </main>
      </div>

      {/* User Management & Switching Modal */}
      <UserModal
        isOpen={isUserModalOpen}
        onClose={() => setIsUserModalOpen(false)}
        users={usersList}
        activeUser={activeUser}
        onSelectUser={handleSelectUser}
        onCreateUser={handleCreateUser}
        onUpdateUser={handleUpdateUser}
        onDeleteUser={handleDeleteUser}
        onLogout={handleLogout}
      />

      {/* Delete Confirmation Modal Dialog */}
      <ConfirmDialog
        isOpen={deleteDialog.isOpen}
        title="Excluir Processo de Exportação?"
        message={`Tem certeza que deseja excluir permanentemente o processo ${deleteDialog.processId}? Esta ação removerá os dados do banco de dados e não pode ser desfeita.`}
        confirmLabel="Sim, Excluir"
        cancelLabel="Cancelar"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteDialog({ isOpen: false, processId: null })}
      />

      {/* Snackbar Toasts */}
      <SnackbarContainer toasts={toasts} onDismiss={handleDismissToast} />

      {/* Offline Status Badge */}
      <OfflineIndicator />
    </div>
  );
}
