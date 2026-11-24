import React from 'react';
import { BookOpen, Layers, Database, Code, CheckCircle2, ShieldCheck, GitBranch, Cpu } from 'lucide-react';

export const TechnicalDocsScreen: React.FC = () => {
  return (
    <div className="space-y-6 animate-fadeIn pb-16 text-xs text-slate-700">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-3xl p-6 text-white border border-slate-800 shadow-xl space-y-2">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-semibold">
          <BookOpen className="w-4 h-4" />
          <span>Documentação Técnica de Arquitetura & Engenharia</span>
        </div>
        <h2 className="text-2xl font-extrabold tracking-tight">EXPORT_FLOW - Especificação de Sistema</h2>
        <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
          Guia completo de arquitetura Clean Code, MVVM, Room Database, UseCases, Repositories e fluxo de comércio exterior.
        </p>
      </div>

      {/* Grid: Clean Architecture + Room DB */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Clean Architecture Diagram */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
            <Layers className="w-5 h-5 text-indigo-600" />
            <h3 className="text-base font-bold text-slate-900">Arquitetura em Camadas (Clean Arch + MVVM)</h3>
          </div>

          <div className="space-y-3">
            <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-100 space-y-1">
              <span className="font-extrabold text-indigo-900 text-sm">UI Layer (View / Jetpack Compose / React)</span>
              <p className="text-indigo-800 text-[11px] leading-relaxed">
                Screens, Components, Theme MD3, StateFlow e Observers. Totalmente desacoplada de lógica de negócios.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-purple-50 border border-purple-100 space-y-1">
              <span className="font-extrabold text-purple-900 text-sm">ViewModel & UiState Layer</span>
              <p className="text-purple-800 text-[11px] leading-relaxed">
                Reatividade com StateFlow (`ExportUiState`), gerencia Loading, Success, Error, Editing e Saving.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-100 space-y-1">
              <span className="font-extrabold text-blue-900 text-sm">Domain Layer (UseCases & Rules)</span>
              <p className="text-blue-800 text-[11px] leading-relaxed">
                `calculateKPIs`, `filterAndSortProcesses`, `validateExportProcess`, `calculateCIF`.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-100 space-y-1">
              <span className="font-extrabold text-emerald-900 text-sm">Data Layer (Repository & Room DAO)</span>
              <p className="text-emerald-800 text-[11px] leading-relaxed">
                `ExportProcessRepository`, DAO Room Database, LocalStorage / IndexedDB fallback, reatividade com Observer pattern.
              </p>
            </div>
          </div>
        </div>

        {/* Room Database Entity Schema */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
            <Database className="w-5 h-5 text-emerald-600" />
            <h3 className="text-base font-bold text-slate-900">Esquema da Entidade Room (`ExportProcess`)</h3>
          </div>

          <div className="bg-slate-900 text-slate-200 p-4 rounded-xl font-mono text-[11px] overflow-x-auto space-y-1">
            <p className="text-indigo-400 font-bold">@Entity(tableName = "export_processes")</p>
            <p className="text-purple-400">data class ExportProcess(</p>
            <p className="pl-4"><span className="text-emerald-400">@PrimaryKey</span> val id: String, // EX-2026-001</p>
            <p className="pl-4">val uuid: String,</p>
            <p className="pl-4">val cliente: String,</p>
            <p className="pl-4">val empresa: String,</p>
            <p className="pl-4">val produto: String,</p>
            <p className="pl-4">val paisDestino: String,</p>
            <p className="pl-4">val portoOrigem: String, portoDestino: String,</p>
            <p className="pl-4">val modal: TransportModal, // MARITIMO, AERO...</p>
            <p className="pl-4">val incoterm: Incoterm, // FOB, CIF, EXW...</p>
            <p className="pl-4">val status: ProcessStatus, // ABERTO...FINALIZADO</p>
            <p className="pl-4">val valorFOB: Double, valorCIF: Double,</p>
            <p className="pl-4">val frete: Double, seguro: Double,</p>
            <p className="pl-4">val abertura: String, previsao: String,</p>
            <p className="pl-4">val documentacao: List&lt;DocumentItem&gt;,</p>
            <p className="pl-4">val timeline: List&lt;TimelineEvent&gt;</p>
            <p className="text-purple-400">)</p>
          </div>
        </div>
      </div>

      {/* Tech Stack Pills */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-2">
          Tecnologias Utilizadas no Projeto Comercial EXPORT_FLOW
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-semibold text-slate-800">
          {[
            { name: 'Kotlin / TypeScript', desc: 'Type safety rigoroso' },
            { name: 'Jetpack Compose / React', desc: 'UI declarativa reativa' },
            { name: 'Material Design 3', desc: 'Sistema visual enterprise' },
            { name: 'Clean Architecture', desc: 'Acréscimo modular' },
            { name: 'Room Database', desc: 'Persistência local offline-first' },
            { name: 'Coroutines & StateFlow', desc: 'Programação assíncrona' },
            { name: 'Hilt Dependency Injection', desc: 'Baixo acoplamento' },
            { name: 'Recharts BI', desc: 'Gráficos e dashboards' },
          ].map((tech) => (
            <div key={tech.name} className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-0.5">
              <div className="flex items-center space-x-1.5 text-indigo-600">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span className="text-slate-900 font-bold">{tech.name}</span>
              </div>
              <p className="text-[10px] text-slate-500">{tech.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
