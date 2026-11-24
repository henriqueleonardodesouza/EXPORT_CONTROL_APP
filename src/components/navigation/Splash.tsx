import React, { useEffect } from 'react';
import { ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import { ProTorkLogo } from '../common/ProTorkLogo';

interface SplashProps {
  onFinish: () => void;
}

export const Splash: React.FC<SplashProps> = ({ onFinish }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onFinish();
    }, 2200);
    return () => clearTimeout(timer);
  }, [onFinish]);

  return (
    <div className="fixed inset-0 z-50 min-h-screen bg-[#111113] text-[#f2efeb] font-geist grid grid-rows-[auto_1fr_auto] overflow-y-auto antialiased select-none selection:bg-[#fdf212] selection:text-[#111113]">
      {/* Technical Grid Overlay */}
      <div className="fixed inset-0 technical-grid-bg pointer-events-none z-0" />

      {/* Header */}
      <header className="relative z-10 px-5 sm:px-8 py-3.5 sm:py-4 flex flex-wrap justify-between items-center gap-3 border-b-[1.5px] border-[#f2efeb]">
        <div className="flex flex-col gap-1">
          <span className="font-space-mono text-[10px] uppercase tracking-[0.15em] opacity-60">
            System Identity
          </span>
          <ProTorkLogo size="sm" variant="full" />
        </div>

        <div className="inline-flex items-center gap-2 border border-[#fdf212] px-3 py-1.5 text-[#fdf212] font-space-mono text-[10.5px] uppercase tracking-wider">
          <span className="w-1.5 h-1.5 bg-[#fdf212] animate-pulse" />
          <span>[ LOADING MODULE ]</span>
        </div>
      </header>

      {/* Main Stage */}
      <main className="relative z-10 flex items-center justify-center px-6 sm:px-[4vw] py-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-[1fr_400px] items-center gap-8 lg:gap-12"
        >
          <div>
            <span className="font-space-mono text-[10.5px] uppercase tracking-[0.15em] opacity-60 mb-3 block">
              Logistics Hub v2.4
            </span>
            <h1 className="font-syne font-extrabold text-[clamp(2.4rem,5.2vw,4.75rem)] leading-[0.86] uppercase tracking-[-0.04em] text-[#f2efeb] mb-4">
              Export
              <br />
              Flow
              <br />
              Comex
            </h1>
            <p className="text-sm text-[#f2efeb]/55 max-w-md leading-relaxed">
              Gestão Estratégica &amp; Inteligência de Operações Internacionais Pro Tork
            </p>
          </div>

          <div className="bg-[#f2efeb]/[0.03] backdrop-blur-xl border border-[#f2efeb]/10 p-6 sm:p-8 rounded-[4px] space-y-5">
            <div className="space-y-1">
              <div className="flex items-center justify-between font-space-mono text-[10.5px] uppercase tracking-[0.12em] text-[#f2efeb]/75">
                <span>Inicializando Sistema</span>
                <span className="text-[#fdf212] font-bold">v2.4</span>
              </div>

              <div className="w-full h-3 border-[1.5px] border-[#f2efeb] bg-transparent rounded-[2px] p-[2px] mt-2">
                <motion.div
                  initial={{ width: '0%' }}
                  animate={{ width: '100%' }}
                  transition={{ duration: 2.0, ease: 'easeInOut' }}
                  className="h-full bg-[#fdf212]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-[#f2efeb]/10 font-space-mono text-[10px] uppercase tracking-wider text-[#f2efeb]/70">
              <div>
                <span className="block opacity-50 mb-0.5">Conexão</span>
                <span className="text-[#f2efeb] font-bold">Siscomex Ativo</span>
              </div>
              <div>
                <span className="block opacity-50 mb-0.5">Módulo</span>
                <span className="text-[#fdf212] font-bold">KPIs Pro Tork</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onFinish}
              className="w-full bg-[#fdf212] hover:bg-[#fdf212]/90 text-[#111113] border-0 py-3.5 px-5 font-space-mono font-bold text-xs uppercase tracking-[0.1em] cursor-pointer rounded-[2px] active:scale-[0.99] transition-all flex items-center justify-center gap-2"
            >
              <span>Entrar no Sistema</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 px-5 sm:px-8 py-3.5 border-t border-[#f2efeb]/10 flex flex-col sm:flex-row justify-between items-center gap-2 font-space-mono text-[9.5px] uppercase tracking-[0.2em] text-[#f2efeb]/75 text-center">
        <div>EST. 1988 — RACING DEVELOPMENT</div>
        <div>COORDINATES: 23.5505° S, 46.6333° W</div>
        <div>ACCESS: RESTRICTED // PORTAL_EXPORT_01</div>
      </footer>
    </div>
  );
};

