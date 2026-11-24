import React from 'react';
import { ProcessStatus, STATUS_CONFIGS, Incoterm, TransportModal } from '../../types/exportProcess';
import { 
  FolderPlus, 
  Search, 
  FileText, 
  Factory, 
  PackageCheck, 
  Ship, 
  Building2, 
  CheckCircle2, 
  XCircle,
  Plane,
  Truck,
  Train,
  Container
} from 'lucide-react';

interface StatusBadgeProps {
  status: ProcessStatus;
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
}

const statusIcons: Record<ProcessStatus, React.ComponentType<{ className?: string }>> = {
  [ProcessStatus.ABERTO]: FolderPlus,
  [ProcessStatus.EM_ANALISE]: Search,
  [ProcessStatus.DOCUMENTACAO]: FileText,
  [ProcessStatus.PRODUCAO]: Factory,
  [ProcessStatus.EMBARQUE]: PackageCheck,
  [ProcessStatus.TRANSITO]: Ship,
  [ProcessStatus.DESEMBARACO]: Building2,
  [ProcessStatus.FINALIZADO]: CheckCircle2,
  [ProcessStatus.CANCELADO]: XCircle,
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md', showIcon = true }) => {
  const config = STATUS_CONFIGS[status] || STATUS_CONFIGS[ProcessStatus.ABERTO];
  const IconComponent = statusIcons[status] || FolderPlus;

  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5 space-x-1',
    md: 'text-xs px-2.5 py-1 space-x-1.5 font-medium',
    lg: 'text-sm px-3 py-1.5 space-x-2 font-semibold',
  }[size];

  const iconSizes = {
    sm: 'w-3 h-3',
    md: 'w-3.5 h-3.5',
    lg: 'w-4 h-4',
  }[size];

  return (
    <span
      className={`inline-flex items-center rounded-full border shadow-2xs whitespace-nowrap ${config.bgColor} ${config.borderColor} ${config.textColor} ${sizeClasses}`}
    >
      {showIcon && <IconComponent className={iconSizes} />}
      <span>{config.label}</span>
    </span>
  );
};

export const IncotermBadge: React.FC<{ incoterm: Incoterm; size?: 'sm' | 'md' }> = ({ incoterm, size = 'md' }) => {
  return (
    <span className={`inline-flex items-center font-mono font-black tracking-wider rounded-md bg-yellow-400 text-black border border-yellow-500 shadow-2xs ${
      size === 'sm' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-xs'
    }`}>
      {incoterm}
    </span>
  );
};

export const ModalBadge: React.FC<{ modal: TransportModal }> = ({ modal }) => {
  const modalIcons: Record<TransportModal, React.ComponentType<{ className?: string }>> = {
    MARITIMO: Ship,
    AERO: Plane,
    RODOVIARIO: Truck,
    FERROVIARIO: Train,
    MULTIMODAL: Container,
  };

  const modalLabels: Record<TransportModal, string> = {
    MARITIMO: 'Marítimo',
    AERO: 'Aéreo',
    RODOVIARIO: 'Rodoviário',
    FERROVIARIO: 'Ferroviário',
    MULTIMODAL: 'Multimodal',
  };

  const IconComponent = modalIcons[modal] || Ship;

  return (
    <span className="inline-flex items-center space-x-1 text-xs font-bold px-2 py-0.5 rounded-md bg-zinc-900 text-zinc-200 border border-zinc-700">
      <IconComponent className="w-3.5 h-3.5 text-yellow-400" />
      <span>{modalLabels[modal]}</span>
    </span>
  );
};
