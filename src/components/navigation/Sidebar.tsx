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
  ShieldCheck,
  UserCheck,
  ArrowRightLeft,
  Flame,
  Zap,
  LogOut,
  FolderSearch,
  Database
} from 'lucide-react';
import { User } from '../../data/repository/UserRepository';
import { ProTorkLogo } from '../common/ProTorkLogo';
import { PWAInstallButton } from '../common/PWAInstallButton';

export type NavTab = 
  | 'dashboard' 
  | 'processes' 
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
  isOpenMobile = false,
  onCloseMobile,
  activeUser,
  onOpenUserModal,
  onLogout,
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

  const userInitials = activeUser
    ? activeUser.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .substring(0, 2)
        .toUpperCase()
    : 'PT';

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
                  className={`px-2 py-0.5 rounded-md text-[10px] font-black tracking-wider uppercase ${
                    item.badge === 'PRO'
                      ? 'bg-yellow-400 text-black font-black'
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

      {/* Pro Tork Racing Compliance Box */}
      <div className="p-3.5 m-3 rounded-2xl bg-zinc-900/90 border border-yellow-500/20 text-xs space-y-2 relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-16 h-16 bg-yellow-400/5 rounded-full blur-xl pointer-events-none group-hover:bg-yellow-400/10 transition-colors"></div>
        <div className="flex items-center space-x-2 text-yellow-400 font-extrabold text-xs">
          <ShieldCheck className="w-4 h-4 text-yellow-400" />
          <span>PRO TORK SISCOMEX</span>
        </div>
        <p className="text-zinc-400 text-[11px] leading-relaxed">
          Sincronização oficial de DU-E, LPCO, desembaraço e certificados de exportação.
        </p>
      </div>

      {/* Footer User Info, Offline Install & Switcher */}
      <div className="p-3 border-t border-zinc-800 bg-black space-y-2">
        <PWAInstallButton variant="sidebar" />
        <button
          onClick={onOpenUserModal}
          className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-zinc-900 transition-colors text-left cursor-pointer group"
          title="Gerenciar perfil e usuários"
        >
          <div className="flex items-center space-x-3 truncate">
            {activeUser?.avatarUrl ? (
              <img
                src={activeUser.avatarUrl}
                alt={activeUser.name}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover shrink-0 border border-yellow-400 shadow-sm"
              />
            ) : (
              <div
                className={`w-8 h-8 rounded-full ${
                  activeUser?.avatarBg || 'bg-yellow-400'
                } ${activeUser?.avatarBg?.includes('yellow') ? 'text-black' : 'text-white'} font-black flex items-center justify-center text-xs shrink-0 shadow-2xs`}
              >
                {userInitials}
              </div>
            )}
            <div className="truncate">
              <p className="text-xs font-bold text-white truncate flex items-center space-x-1">
                <span>{activeUser?.name || 'Henrique'}</span>
              </p>
              <p className="text-[10px] text-zinc-400 truncate">{activeUser?.role || 'Administrador Comex'}</p>
            </div>
          </div>
          <ArrowRightLeft className="w-3.5 h-3.5 text-zinc-400 group-hover:text-yellow-400 shrink-0 ml-1" />
        </button>

        {onLogout && (
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center space-x-2 py-2 px-3 rounded-xl bg-zinc-900/80 hover:bg-rose-950/70 border border-zinc-800 hover:border-rose-700/60 text-zinc-400 hover:text-rose-300 text-xs font-bold transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sair do Sistema</span>
          </button>
        )}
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
