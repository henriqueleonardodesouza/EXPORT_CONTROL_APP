import React, { useState, useRef } from 'react';
import { Settings, Download, Upload, RotateCcw, HardDrive, Laptop, FileJson } from 'lucide-react';
import { Currency } from '../../types/exportProcess';
import { PrimaryButton, OutlinedButton, SecondaryButton } from '../common/Buttons';
import { PWAInstallButton } from '../common/PWAInstallButton';

interface SettingsScreenProps {
  selectedCurrency: Currency;
  onCurrencyChange: (curr: Currency) => void;
  onResetData: () => void;
  onExportJSON: () => void;
  onImportJSON: (jsonStr: string) => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  selectedCurrency,
  onCurrencyChange,
  onResetData,
  onExportJSON,
  onImportJSON,
}) => {
  const [importText, setImportText] = useState('');
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!importText.trim()) return;
    try {
      onImportJSON(importText);
      setImportStatus('Backup importado com sucesso!');
      setImportText('');
    } catch (err: any) {
      setImportStatus(`Erro na importação: ${err.message}`);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        try {
          onImportJSON(reader.result);
          setImportStatus(`Backup "${file.name}" importado com sucesso!`);
        } catch (err: any) {
          setImportStatus(`Erro na importação: ${err.message}`);
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-16 text-xs text-slate-700">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 text-white border border-slate-800 shadow-xl space-y-2">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-semibold">
          <Settings className="w-4 h-4" />
          <span>Configurações & Gestão de Dados</span>
        </div>
        <h2 className="text-2xl font-extrabold tracking-tight">Preferências do Sistema & Backup</h2>
        <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
          Gerencie moedas de exibição, exporte e importe backups completos em JSON e restaure dados de teste.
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
            <span>Gestão do Banco de Dados (Room / LocalStorage)</span>
          </h3>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-3.5 rounded-xl bg-zinc-900 border border-zinc-800">
              <div>
                <p className="font-bold text-white">Exportar Backup JSON</p>
                <p className="text-[11px] text-zinc-400">Baixe uma cópia completa dos seus processos</p>
              </div>
              <PrimaryButton size="sm" icon={<Download className="w-4 h-4" />} onClick={onExportJSON}>
                Exportar
              </PrimaryButton>
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-xl bg-zinc-900 border border-zinc-800">
              <div>
                <p className="font-bold text-white">Restaurar Dados de Exemplo (Seed)</p>
                <p className="text-[11px] text-zinc-400">Recarrega os processos corporativos padrão</p>
              </div>
              <OutlinedButton size="sm" icon={<RotateCcw className="w-4 h-4" />} onClick={onResetData}>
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
              <span>App Offline &amp; Revisão Local</span>
            </h3>
            <p className="text-xs text-zinc-300 max-w-2xl leading-relaxed">
              Todas as funcionalidades (Processos, Proforma PDF, Base de Importadores, Usuários, Insights e Calculadora FOB) operam localmente via Service Worker e armazenamento do navegador.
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
              Instale o EXPORT_FLOW no Windows, Mac, Android ou iPhone para abrir em janela própria e consultar seus dados mesmo sem internet.
            </p>
          </div>
          <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1.5">
            <p className="font-black text-white uppercase text-[11px]">
              2. Baixar Código-Fonte para Revisão Local
            </p>
            <p className="text-zinc-400 leading-relaxed">
              No topo do AI Studio, clique em <strong className="text-yellow-400">Download app</strong> para baixar o pacote completo do projeto (.zip) e execute <code className="px-1.5 py-0.5 rounded bg-black text-yellow-300">npm install &amp;&amp; npm run build</code>.
            </p>
          </div>
        </div>
      </div>

      {/* Import Backup JSON Form */}
      <div className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 shadow-md space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-2">
          <h3 className="text-base font-black text-white flex items-center space-x-2">
            <Upload className="w-5 h-5 text-yellow-400" />
            <span>Importar Backup JSON</span>
          </h3>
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
            placeholder="Cole aqui o JSON do backup ou selecione o arquivo .json acima..."
            className="w-full p-3 bg-zinc-900 border border-zinc-700 text-yellow-400 rounded-xl font-mono text-xs focus:bg-black focus:ring-2 focus:ring-yellow-400"
          />

          {importStatus && (
            <p className={`p-2.5 rounded-xl font-semibold text-xs ${
              importStatus.includes('sucesso') ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' : 'bg-rose-950 text-rose-300 border border-rose-800'
            }`}>
              {importStatus}
            </p>
          )}

          <div className="flex justify-end">
            <SecondaryButton type="submit" icon={<Upload className="w-4 h-4" />}>
              Importar JSON
            </SecondaryButton>
          </div>
        </form>
      </div>

      {/* User Profile Info */}
      <div className="bg-zinc-950 p-6 rounded-2xl border border-zinc-800 shadow-md space-y-4">
        <div className="flex items-center space-x-3">
          <div className="w-12 h-12 rounded-2xl bg-yellow-400 text-black font-black text-lg flex items-center justify-center shadow-md">
            EX
          </div>
          <div>
            <h4 className="text-base font-bold text-white">EXPORT_FLOW Enterprise</h4>
            <p className="text-xs text-zinc-400">Usuário Autenticado: export04@protork.com</p>
          </div>
        </div>
      </div>
    </div>
  );
};
