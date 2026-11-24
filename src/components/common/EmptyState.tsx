import React from 'react';
import { FolderSearch, Plus } from 'lucide-react';
import { PrimaryButton } from './Buttons';

interface EmptyStateProps {
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title = 'Nenhum processo de exportação encontrado',
  description = 'Não foram encontrados resultados correspondentes aos seus filtros de busca ou ainda não existem registros cadastrados.',
  actionLabel,
  onAction,
}) => {
  return (
    <div className="bg-zinc-950 rounded-2xl p-10 border border-zinc-800 shadow-md text-center flex flex-col items-center justify-center space-y-4 my-6">
      <div className="w-16 h-16 rounded-2xl bg-yellow-400/10 border border-yellow-400/30 flex items-center justify-center text-yellow-400 shadow-sm">
        <FolderSearch className="w-8 h-8" />
      </div>
      <div className="max-w-md space-y-1">
        <h3 className="text-lg font-black text-white uppercase tracking-tight">{title}</h3>
        <p className="text-sm text-zinc-400 leading-relaxed">{description}</p>
      </div>
      {actionLabel && onAction && (
        <PrimaryButton icon={<Plus className="w-4 h-4" />} onClick={onAction} className="mt-2">
          {actionLabel}
        </PrimaryButton>
      )}
    </div>
  );
};
