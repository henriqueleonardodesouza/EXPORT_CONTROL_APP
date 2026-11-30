import React from 'react';
import { 
  LayoutDashboard, 
  FolderKanban, 
  PlusCircle, 
  BarChart3, 
  Calculator, 
  Settings, 
  Globe, 
  ChevronRight,
  UserCheck,
  Flame,
  Zap,
  FolderSearch,
  Database,
  ListChecks,
  CalendarDays,
  Landmark
} from 'lucide-react';
import { User } from '../../data/repository/UserRepository';
import { ProTorkLogo } from '../common/ProTorkLogo';
import { PWAInstallButton } from '../common/PWAInstallButton';

export type NavTab = 
  | 'dashboard' 
  | 'processes' 
  | 'pendencies'
  | 'financeiro'
  | 'calendar'
  | 'files'
  | 'masterdata'
  | 'details' 
  | 'new' 
  | 'edit' 
  | 'insights' 
  | 'calculator' 
  | 'settings';

interface SidebarProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  activeProcessesCount?: number;
  pendingTasksCount?: number;
  overdueTasksCount?: number;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
  activeUser?: User;
  onOpenUserModal?: () => void;
  onLogout?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  activeProcessesCount = 0,
  pendingTasksCount = 0,
  overdueTasksCount = 0,
  isOpenMobile = false,
  onCloseMobile,
}) => {
  const navItems = [
    {
      id: 'dashboard' as NavTab,
      label: 'Dashboard Executivo',
      icon: LayoutDashboard,
      badge: null,
    },
    {
      id: 'processes' as NavTab,
      label: 'Processos de Exportação',
      icon: FolderKanban,
      badge: activeProcessesCount > 0 ? activeProcessesCount : null,
      isAlert: false,
    },
    {
      id: 'pendencies' as NavTab,
      label: 'Central de Pendências',
      icon: ListChecks,
      badge: pendingTasksCount > 0 ? pendingTasksCount : null,
      isAlert: overdueTasksCount > 0,
    },
    {
      id: 'financeiro' as NavTab,
      label: 'Financeiro & Câmbio',
      icon: Landmark,
      badge: null,
    },
    {
      id: 'calendar' as NavTab,
      label: 'Calendário Central',
      icon: CalendarDays,
      badge: null,
    },
    {
      id: 'files' as NavTab,
      label: 'Central de Arquivos',
      icon: FolderSearch,
      badge: null,
    },
    {
      id: 'masterdata' as NavTab,
      label: 'Cadastro Único',
      icon: Database,
      badge: null,
    },
    {
      id: 'insights' as NavTab,
      label: 'Insights & Analytics',
      icon: BarChart3,
      badge: 'PRO',
    },
    {
      id: 'calculator' as NavTab,
      label: 'Calculadora FOB/CIF',
      icon: Calculator,
    },
    {
      id: 'settings' as NavTab,
      label: 'Configurações',
      icon: Settings,
    },
  ];

  const sidebarContent = (
    <div className="flex flex-col h-full bg-zinc-950 text-zinc-300 w-64 shrink-0 border-r border-zinc-800 selection:bg-yellow-400 selection:text-black">
      {/* Brand Header */}
      <div className="p-4 border-b border-zinc-800 bg-black flex items-center justify-between">
        <div className="cursor-pointer" onClick={() => onTabChange('dashboard')}>
          <ProTorkLogo size="md" variant="full" />
        </div>
      </div>

      {/* Main Nav Items */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5">
        <div className="px-3 pb-2 text-[10px] font-black tracking-widest uppercase text-zinc-500 flex items-center justify-between">
          <span>Comex Navigation</span>
          <Zap className="w-3 h-3 text-yellow-400" />
        </div>

        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id || (activeTab === 'details' && item.id === 'processes') || (activeTab === 'edit' && item.id === 'processes');

          return (
            <button
              key={item.id}
              onClick={() => {
                onTabChange(item.id);
                if (onCloseMobile) onCloseMobile();
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm transition-all cursor-pointer ${
                isActive
                  ? 'bg-zinc-900 text-yellow-400 font-extrabold border-l-4 border-yellow-400 shadow-md shadow-yellow-500/5'
                  : 'text-zinc-400 font-medium hover:text-zinc-100 hover:bg-zinc-900/60'
              }`}
            >
              <div className="flex items-center space-x-3">
                <Icon className={`w-4 h-4 ${isActive ? 'text-yellow-400' : 'text-zinc-400'}`} />
                <span>{item.label}</span>
              </div>
              {item.badge !== null && item.badge !== undefined && (
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-black tracking-wider uppercase tabular-nums ${
                    item.badge === 'PRO'
                      ? 'bg-yellow-400 text-black font-black'
                      : 'isAlert' in item && item.isAlert
                      ? 'bg-rose-950 text-rose-300 border border-rose-500/50'
                      : 'bg-zinc-800 text-zinc-200 border border-zinc-700'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* PWA Install Footer */}
      <div className="p-3 border-t border-zinc-800/80 bg-zinc-950/90">
        <PWAInstallButton variant="sidebar" />
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block h-screen sticky top-0 z-30 print:hidden">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-64 h-full animate-slideRight">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
