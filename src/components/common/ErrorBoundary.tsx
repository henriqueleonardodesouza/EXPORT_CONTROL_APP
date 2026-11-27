import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isPermissionError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  public declare props: Readonly<{ children: React.ReactNode }>;
  public state: ErrorBoundaryState = {
    hasError: false,
    message: '',
    isPermissionError: false,
  };

  constructor(props: { children: React.ReactNode }) {
    super(props);
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || 'Erro inesperado no aplicativo.';
    let friendly = raw;
    let isPerm = false;

    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.error && parsed.operationType) {
        isPerm = String(parsed.error).toLowerCase().includes('permission');
        friendly = isPerm
          ? `Permissão insuficiente para operação "${parsed.operationType}" em "${parsed.path || 'banco de dados'}". Verifique se sua conta possui acesso autorizado pelo Administrador Comex.`
          : `${parsed.error} (${parsed.operationType}: ${parsed.path || ''})`;
      }
    } catch {
      // keep raw message
    }

    return {
      hasError: true,
      message: friendly,
      isPermissionError: isPerm,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('EXPORT_FLOW ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-zinc-900 border border-rose-500/60 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-rose-400">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-lg font-black uppercase tracking-tight">
                {this.state.isPermissionError
                  ? 'Erro de Permissão no Banco de Dados'
                  : 'Falha na Execução do Sistema'}
              </h2>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed break-words">
              {this.state.message}
            </p>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs inline-flex items-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Recarregar Sistema</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
