import React from 'react';
import { Menu, Search, Users, UserCheck } from 'lucide-react';
import { NavTab } from './Sidebar';
import { Currency, FxRatesSnapshot } from '../../types/exportProcess';
import { User } from '../../data/repository/UserRepository';
import { PWAInstallButton } from '../common/PWAInstallButton';

interface HeaderProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onOpenMobileMenu: () => void;
  selectedCurrency: Currency;
  onCurrencyChange: (currency: Currency) => void;
  fxRates?: FxRatesSnapshot;
  quickSearchText: string;
  onQuickSearchChange: (text: string) => void;
  activeUser?: User;
  onOpenUserModal?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  onOpenMobileMenu,
  selectedCurrency,
  onCurrencyChange,
  fxRates,
  quickSearchText,
  onQuickSearchChange,
  activeUser,
  onOpenUserModal,
}) => {
  const titles: Record<NavTab, { title: string; subtitle: string }> = {
    dashboard: { title: 'Dashboard Executivo', subtitle: 'Visão consolidada das operações de exportação em tempo real' },
    processes: { title: 'Processos de Exportação', subtitle: 'Controle visual em Kanban, cards operacionais e gestão de pendências' },
    pendencies: { title: 'Central de Pendências', subtitle: 'Visão global de todas as tarefas, responsáveis e prazos de todos os processos' },
    financeiro: { title: 'Financeiro & Câmbio', subtitle: 'Recebíveis por parcela, SML/Contratos bancários e diferença cambial (PTAX BCB)' },
    calendar: { title: 'Calendário Central de Exportações', subtitle: 'Programação unificada de embarques previstos e confirmados, deadlines e atividades' },
    files: { title: 'Central de Arquivos', subtitle: 'Pasta digital por processo com pesquisa rápida por número e categorias' },
    masterdata: { title: 'Cadastro Único', subtitle: 'Base unificada de importadores, produtos, portos, parceiros e responsáveis' },
    details: { title: 'Detalhes do Processo', subtitle: 'Informações gerais, checklist, arquivos, documentos e timeline' },
    new: { title: 'Novo Processo de Exportação', subtitle: 'Formulário completo com preenchimento automático pelo Cadastro Único' },
    edit: { title: 'Editar Processo', subtitle: 'Atualização de dados cadastrais, financeiros e logísticos' },
    insights: { title: 'Insights & Analytics', subtitle: 'Indicadores avançados, gráficos de tendência e rankings de comércio exterior' },
    calculator: { title: 'Calculadora Comex', subtitle: 'Simulador financeiro de Incoterms (FOB/CIF) e câmbio oficial BCB' },
    settings: { title: 'Configurações do Sistema', subtitle: 'Preferências de exibição, backup de dados JSON e perfil' },
  };

  const currentInfo = titles[activeTab] || titles.dashboard;

  const userInitials = activeUser
    ? activeUser.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .substring(0, 2)
        .toUpperCase()
    : 'EX';

  return (
    <header className="sticky top-0 z-20 bg-zinc-950/90 backdrop-blur-md border-b border-zinc-800 px-4 lg:px-8 py-3 flex items-center justify-between shadow-md selection:bg-yellow-400 selection:text-black print:hidden">
      <div className="flex items-center space-x-3">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-900 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div>
          <h1 className="text-lg lg:text-xl font-extrabold text-white tracking-tight leading-none uppercase">
            {currentInfo.title}
          </h1>
          <p className="hidden sm:block text-xs text-zinc-400 mt-1">{currentInfo.subtitle}</p>
        </div>
      </div>

      <div className="flex items-center space-x-2 sm:space-x-4">
        {/* Quick Search on header */}
        {activeTab !== 'new' && activeTab !== 'edit' && (
          <div className="hidden md:flex relative items-center w-48 lg:w-64">
            <Search className="absolute left-3 w-3.5 h-3.5 text-zinc-400 pointer-events-none" />
            <input
              type="text"
              value={quickSearchText}
              onChange={(e) => {
                onQuickSearchChange(e.target.value);
                if (activeTab !== 'processes') {
                  onTabChange('processes');
                }
              }}
              placeholder="Pesquisa rápida..."
              className="w-full pl-8 pr-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-yellow-400 focus:bg-black transition-all"
            />
          </div>
        )}

        <PWAInstallButton variant="header" />

        {/* Live PTAX Rate + Currency Switcher */}
        <div className="flex items-center gap-2">
          {fxRates && (
            <div
              className="hidden xl:flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-[11px] font-mono text-zinc-300 tabular-nums"
              title={`Cotação BCB (${fxRates.source || 'PTAX'}): USD R$ ${fxRates.usdBrl.toFixed(4)} | EUR R$ ${fxRates.eurBrl.toFixed(4)}`}
            >
              <span>
                USD <strong className="text-yellow-400">R$ {fxRates.usdBrl.toFixed(2).replace('.', ',')}</strong>
              </span>
              <span className="text-zinc-600">·</span>
              <span>
                EUR <strong className="text-yellow-400">R$ {fxRates.eurBrl.toFixed(2).replace('.', ',')}</strong>
              </span>
            </div>
          )}

          <div className="flex items-center bg-zinc-900 p-1 rounded-xl border border-zinc-800 text-xs font-bold">
            {(['USD', 'EUR', 'BRL'] as Currency[]).map((curr) => (
              <button
                key={curr}
                onClick={() => onCurrencyChange(curr)}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                  selectedCurrency === curr
                    ? 'bg-yellow-400 text-black shadow-xs font-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {curr}
              </button>
            ))}
          </div>
        </div>

        {/* Active User Switcher Chip */}
        <button
          onClick={onOpenUserModal}
          className="flex items-center space-x-2 px-2.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs transition-all cursor-pointer"
          title="Alternar Usuário"
        >
          {activeUser?.avatarUrl ? (
            <img
              src={activeUser.avatarUrl}
              alt={activeUser.name}
              referrerPolicy="no-referrer"
              className="w-6 h-6 rounded-full object-cover shrink-0 border border-yellow-400"
            />
          ) : (
            <div
              className={`w-6 h-6 rounded-full ${
                activeUser?.avatarBg || 'bg-yellow-400'
              } ${activeUser?.avatarBg?.includes('yellow') ? 'text-black' : 'text-white'} font-black flex items-center justify-center text-[10px] shrink-0`}
            >
              {userInitials}
            </div>
          )}
          <span className="hidden sm:inline font-bold text-zinc-200 text-xs max-w-[120px] truncate">
            {activeUser?.name || 'Exportador'}
          </span>
          <Users className="w-3.5 h-3.5 text-zinc-400" />
        </button>
      </div>
    </header>
  );
};
