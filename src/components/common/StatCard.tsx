import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  iconBg?: string;
  iconColor?: string;
  trend?: {
    value: string;
    isPositive?: boolean;
    label?: string;
  };
  onClick?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  iconBg = 'bg-yellow-400/10',
  iconColor = 'text-yellow-400',
  trend,
  onClick,
}) => {
  return (
    <div
      onClick={onClick}
      className={`bg-zinc-950 rounded-2xl p-5 border border-zinc-800 shadow-md transition-all duration-200 hover:border-yellow-500/50 hover:bg-zinc-900 ${
        onClick ? 'cursor-pointer hover:-translate-y-0.5' : ''
      }`}
    >
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-[10px] font-black tracking-widest uppercase text-zinc-400">{title}</p>
          <p className="text-2xl font-black text-white tracking-tight">{value}</p>
        </div>
        <div className={`p-3 rounded-xl bg-zinc-900 border border-zinc-800 ${iconColor} flex items-center justify-center shrink-0 shadow-inner`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>

      {(subtitle || trend) && (
        <div className="mt-3 pt-3 border-t border-zinc-800/80 flex items-center justify-between text-xs">
          {subtitle && <span className="text-zinc-400 text-[11px] font-medium truncate">{subtitle}</span>}
          {trend && (
            <span
              className={`inline-flex items-center font-bold px-2 py-0.5 rounded-md text-[10px] uppercase ${
                trend.isPositive ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-800/50' : 'bg-red-950/80 text-red-400 border border-red-800/50'
              }`}
            >
              {trend.isPositive ? '↑' : '↓'} {trend.value}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

