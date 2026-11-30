import React from 'react';
import {
  DOCUMENT_TYPES,
  FILE_CATEGORIES,
  FileApprovalStatus,
  FileCategory,
} from '../../../types/exportProcess';
import { FolderSearch, Search, X } from 'lucide-react';

interface FileCenterToolbarProps {
  totalActiveCount: number;
  totalSupersededCount: number;
  processesCount: number;
  searchQuery: string;
  onSearchQueryChange: (val: string) => void;
  categoryFilter: FileCategory | 'ALL';
  onCategoryFilterChange: (val: FileCategory | 'ALL') => void;
  docTypeFilter: string;
  onDocTypeFilterChange: (val: string) => void;
  approvalFilter: FileApprovalStatus | 'ALL';
  onApprovalFilterChange: (val: FileApprovalStatus | 'ALL') => void;
  dateFrom: string;
  onDateFromChange: (val: string) => void;
  dateTo: string;
  onDateToChange: (val: string) => void;
  versionScope: 'ACTIVE' | 'ALL' | 'SUPERSEDED';
  onVersionScopeChange: (val: 'ACTIVE' | 'ALL' | 'SUPERSEDED') => void;
  hasActiveFilters: boolean;
  onClearAllFilters: () => void;
}

export const FileCenterToolbar: React.FC<FileCenterToolbarProps> = ({
  totalActiveCount,
  totalSupersededCount,
  processesCount,
  searchQuery,
  onSearchQueryChange,
  categoryFilter,
  onCategoryFilterChange,
  docTypeFilter,
  onDocTypeFilterChange,
  approvalFilter,
  onApprovalFilterChange,
  dateFrom,
  onDateFromChange,
  dateTo,
  onDateToChange,
  versionScope,
  onVersionScopeChange,
  hasActiveFilters,
  onClearAllFilters,
}) => {
  return (
    <div className="bg-zinc-950 p-5 rounded-2xl border border-zinc-800 shadow-md space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
            <FolderSearch className="w-5 h-5 text-yellow-400" />
            <span>Central de Documentos &amp; Dossiês</span>
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Repositório unificado com pesquisa por NF-e, DU-E, BL e Booking, pré-visualização de PDF, controle de versões e pacote ZIP por processo.
          </p>
        </div>

        <div className="text-xs text-zinc-400 shrink-0 tabular-nums">
          <span className="font-black text-yellow-400 text-base">{totalActiveCount}</span> vigentes
          {totalSupersededCount > 0 && (
            <>
              <span className="mx-1.5 text-zinc-600">·</span>
              <span className="font-bold text-zinc-300">{totalSupersededCount}</span> substituídos
            </>
          )}
          <span className="mx-1.5 text-zinc-600">·</span>
          <span className="font-bold text-white">{processesCount}</span> processos
        </div>
      </div>

      {/* Main Search + Facets */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
        <div className="md:col-span-5 relative">
          <Search className="w-4 h-4 text-yellow-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Buscar processo, cliente, arquivo, NF-e, DU-E, BL, Booking ou autor..."
            className="w-full pl-10 pr-4 py-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-xs font-semibold text-white placeholder:text-zinc-500 focus:bg-black focus:border-yellow-400 focus:outline-none"
          />
        </div>

        <div className="md:col-span-2">
          <select
            value={categoryFilter}
            onChange={(e) => onCategoryFilterChange(e.target.value as FileCategory | 'ALL')}
            className="w-full px-3 py-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-xs font-bold text-white focus:border-yellow-400 focus:outline-none cursor-pointer"
          >
            <option value="ALL">Todas Categorias</option>
            {FILE_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <select
            value={docTypeFilter}
            onChange={(e) => onDocTypeFilterChange(e.target.value)}
            className="w-full px-3 py-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-xs font-bold text-white focus:border-yellow-400 focus:outline-none cursor-pointer"
          >
            <option value="ALL">Todos os Tipos de Documento</option>
            {DOCUMENT_TYPES.map((dt) => (
              <option key={dt} value={dt}>
                {dt}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            value={approvalFilter}
            onChange={(e) => onApprovalFilterChange(e.target.value as FileApprovalStatus | 'ALL')}
            className="w-full px-3 py-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-xs font-bold text-white focus:border-yellow-400 focus:outline-none cursor-pointer"
          >
            <option value="ALL">Qualquer Aprovação</option>
            <option value="PENDENTE">Pendente</option>
            <option value="EM_ANALISE">Em Análise</option>
            <option value="APROVADO">Aprovado</option>
            <option value="REJEITADO">Rejeitado</option>
          </select>
        </div>
      </div>

      {/* Second Filter Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-800/80 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-zinc-400">Inclusão de:</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => onDateFromChange(e.target.value)}
              className="px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-zinc-200 focus:border-yellow-400 focus:outline-none"
            />
            <span className="text-[11px] font-bold text-zinc-400">até:</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => onDateToChange(e.target.value)}
              className="px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-zinc-200 focus:border-yellow-400 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-zinc-400">Versões:</span>
            <select
              value={versionScope}
              onChange={(e) =>
                onVersionScopeChange(e.target.value as 'ACTIVE' | 'ALL' | 'SUPERSEDED')
              }
              className="px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-bold text-zinc-200 focus:border-yellow-400 focus:outline-none cursor-pointer"
            >
              <option value="ACTIVE">Somente Vigentes</option>
              <option value="ALL">Incluir Substituídos</option>
              <option value="SUPERSEDED">Somente Substituídos</option>
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearAllFilters}
            className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-bold text-zinc-200 hover:text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Limpar filtros</span>
          </button>
        )}
      </div>
    </div>
  );
};
