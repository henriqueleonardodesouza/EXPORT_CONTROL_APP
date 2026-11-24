import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  text: string;
}

interface SnackbarProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const SnackbarContainer: React.FC<SnackbarProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col space-y-2.5 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => {
        const bgMap = {
          success: 'bg-emerald-900 border-emerald-700 text-emerald-50',
          error: 'bg-rose-900 border-rose-700 text-rose-50',
          warning: 'bg-amber-900 border-amber-700 text-amber-50',
          info: 'bg-slate-900 border-slate-700 text-slate-50',
        };

        const IconMap = {
          success: CheckCircle2,
          error: AlertCircle,
          warning: AlertCircle,
          info: Info,
        };

        const Icon = IconMap[toast.type];

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center justify-between p-3.5 rounded-xl border shadow-lg text-sm font-medium transition-all duration-300 animate-slideUp ${bgMap[toast.type]}`}
          >
            <div className="flex items-center space-x-3 pr-2">
              <Icon className="w-5 h-5 shrink-0" />
              <span>{toast.text}</span>
            </div>
            <button
              onClick={() => onDismiss(toast.id)}
              className="p-1 rounded-md opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
