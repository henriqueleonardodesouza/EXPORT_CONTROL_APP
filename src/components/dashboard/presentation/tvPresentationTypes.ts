import React from 'react';
import {
  ExportProcess,
  ProcessStatus,
  TransportModal,
} from '../../../types/exportProcess';
import {
  DEFAULT_INACTIVITY_THRESHOLDS,
  InactivityThresholds,
  sanitizeInactivityThresholds,
} from '../../../domain/usecases/exportUseCases';
import {
  LayoutDashboard,
  Table2,
  Ship,
  ShieldAlert,
} from 'lucide-react';

export type TVPanelId =
  | 'VISAO_GERAL'
  | 'CARTEIRA'
  | 'PROXIMOS_EMBARQUES'
  | 'PENDENCIAS_CRITICAS';

export interface PanelMeta {
  id: TVPanelId;
  shortTitle: string;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const TV_PANELS: PanelMeta[] = [
  {
    id: 'VISAO_GERAL',
    shortTitle: '1. Visão Geral',
    title: 'Visão Geral da Operação',
    subtitle: 'Indicadores consolidados de processos ativos, atrasos, concluídos e volume FOB',
    icon: LayoutDashboard,
  },
  {
    id: 'CARTEIRA',
    shortTitle: '2. Carteira',
    title: 'Carteira de Exportações Ativas',
    subtitle: 'Acompanhamento completo de todos os processos ativos e suas etapas no fluxo',
    icon: Table2,
  },
  {
    id: 'PROXIMOS_EMBARQUES',
    shortTitle: '3. Embarques',
    title: 'Programação de Próximos Embarques',
    subtitle: 'Janelas operacionais de embarque para os próximos 7, 15 e 30 dias',
    icon: Ship,
  },
  {
    id: 'PENDENCIAS_CRITICAS',
    shortTitle: '4. Pendências Críticas',
    title: 'Pendências Críticas & Atenção Imediata',
    subtitle: 'Tarefas vencidas, processos parados sem atualização e prazos críticos',
    icon: ShieldAlert,
  },
];

export const ACTIVE_PIPELINE_STAGES: ProcessStatus[] = [
  ProcessStatus.ABERTO,
  ProcessStatus.EM_ANALISE,
  ProcessStatus.DOCUMENTACAO,
  ProcessStatus.PRODUCAO,
  ProcessStatus.EMBARQUE,
  ProcessStatus.TRANSITO,
  ProcessStatus.DESEMBARACO,
];

export const MODAL_LABELS: Record<TransportModal, string> = {
  MARITIMO: 'Marítimo',
  AERO: 'Aéreo',
  RODOVIARIO: 'Rodoviário',
  FERROVIARIO: 'Ferroviário',
  MULTIMODAL: 'Multimodal',
};

export interface OverdueTaskItem {
  process: ExportProcess;
  title: string;
  responsavel: string;
  prazo: string;
  daysOverdue: number;
}

export interface AttentionTaskItem {
  process: ExportProcess;
  title: string;
  responsavel: string;
  prazo: string;
  daysUntil: number;
  reason: string;
}

export interface StalledProcessItem {
  process: ExportProcess;
  daysWithoutUpdate: number;
  level: 'ATENCAO' | 'PARADO';
}

export interface CriticalMetrics {
  overdueTasks: OverdueTaskItem[];
  stalledProcesses: StalledProcessItem[];
  attentionTasks: AttentionTaskItem[];
  alertProcessCount: number;
}

export interface ShipmentBucketEntry {
  proc: ExportProcess;
  shipDate: string;
  diffDays: number;
}

export interface ShipmentBuckets {
  overdue: ShipmentBucketEntry[];
  days7: ShipmentBucketEntry[];
  days15: ShipmentBucketEntry[];
  days30: ShipmentBucketEntry[];
}

export const TV_HIDE_FIN_KEY = 'EXPORT_FLOW_TV_HIDE_FINANCIALS';
export const TV_INTERVAL_KEY = 'EXPORT_FLOW_TV_INTERVAL_SECONDS';
export const TV_AUTO_REFRESH_KEY = 'EXPORT_FLOW_TV_AUTO_REFRESH_SECONDS';
export const KANBAN_INACTIVITY_KEY = 'EXPORT_FLOW_KANBAN_INACTIVITY_CFG';

export function loadBooleanPref(key: string, fallback: boolean): boolean {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return raw === 'true';
  } catch {
    return fallback;
  }
}

export function loadNumberPref(key: string, fallback: number): number {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = Number(localStorage.getItem(key));
    return Number.isFinite(raw) && raw > 0 ? raw : fallback;
  } catch {
    return fallback;
  }
}

export function loadInactivityThresholds(): InactivityThresholds {
  if (typeof window === 'undefined') return DEFAULT_INACTIVITY_THRESHOLDS;
  try {
    const raw = localStorage.getItem(KANBAN_INACTIVITY_KEY);
    if (!raw) return DEFAULT_INACTIVITY_THRESHOLDS;
    return sanitizeInactivityThresholds(JSON.parse(raw));
  } catch {
    return DEFAULT_INACTIVITY_THRESHOLDS;
  }
}
