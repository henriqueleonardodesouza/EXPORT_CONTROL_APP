import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Database } from 'lucide-react';

export interface MasterSelectOption<T = unknown> {
  id: string;
  label: string;
  subtitle?: string;
  tag?: string;
  payload: T;
}

interface MasterSelectInputProps<T = unknown> {
  label: string;
  required?: boolean;
  value: string;
  onChangeText: (text: string) => void;
  onSelectOption: (option: MasterSelectOption<T>) => void;
  options: MasterSelectOption<T>[];
  placeholder?: string;
  hasError?: boolean;
  helperText?: string;
  accentLabel?: boolean;
}

export function MasterSelectInput<T = unknown>({
  label,
  required = false,
  value,
  onChangeText,
  onSelectOption,
  options,
  placeholder,
  hasError = false,
  helperText,
  accentLabel = false,
}: MasterSelectInputProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const q = value.trim().toLowerCase();
  const filtered =
    showAll || !q
      ? options
      : options.filter(
          (opt) =>
            opt.label.toLowerCase().includes(q) ||
            (opt.subtitle || '').toLowerCase().includes(q) ||
            (opt.tag || '').toLowerCase().includes(q)
        );

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center justify-between mb-1.5 gap-2">
        <label
          className={`block font-black uppercase text-[11px] tracking-wider ${
            accentLabel ? 'text-yellow-400' : 'text-zinc-200'
          }`}
        >
          {label} {required && '*'}
        </label>

        {options.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setShowAll(true);
              setIsOpen((prev) => !prev);
            }}
            className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-yellow-400/15 hover:bg-yellow-400/25 border border-yellow-400/30 text-yellow-400 font-black text-[10px] uppercase tracking-wider cursor-pointer transition-colors"
          >
            <Database className="w-3 h-3" />
            <span>Cadastro ({options.length})</span>
            <ChevronDown
              className={`w-3 h-3 transition-transform ${isOpen ? 'rotate-180' : ''}`}
            />
          </button>
        )}
      </div>

      <div className="relative">
        <input
          type="text"
          value={value}
          onFocus={() => {
            if (options.length > 0 && !value) {
              setShowAll(true);
              setIsOpen(true);
            }
          }}
          onChange={(e) => {
            onChangeText(e.target.value);
            setShowAll(false);
            if (options.length > 0) setIsOpen(true);
          }}
          placeholder={placeholder}
          className={`w-full p-3 pr-10 bg-zinc-900 border rounded-xl font-bold text-white placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all ${
            hasError ? 'border-rose-500 ring-1 ring-rose-500' : 'border-zinc-700'
          }`}
        />

        {options.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setShowAll(true);
              setIsOpen((prev) => !prev);
            }}
            title="Selecionar do cadastro único"
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-zinc-400 hover:text-yellow-400 hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <ChevronDown
              className={`w-4 h-4 transition-transform ${
                isOpen ? 'rotate-180 text-yellow-400' : ''
              }`}
            />
          </button>
        )}
      </div>

      {helperText && <p className="text-[10px] text-zinc-400 mt-1">{helperText}</p>}

      {isOpen && (
        <div className="absolute left-0 right-0 z-40 mt-1.5 bg-zinc-950 border border-yellow-400/50 rounded-2xl shadow-2xl overflow-hidden">
          <div className="px-3.5 py-2 bg-black border-b border-zinc-800 flex items-center justify-between gap-2">
            <span className="text-[10px] font-black text-yellow-400 uppercase tracking-wider flex items-center space-x-1.5">
              <Database className="w-3.5 h-3.5" />
              <span>Registros Salvos ({filtered.length})</span>
            </span>
            {!showAll && value && options.length > filtered.length && (
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="text-[10px] font-bold text-zinc-300 hover:text-yellow-400 underline cursor-pointer"
              >
                Ver todos ({options.length})
              </button>
            )}
          </div>

          {filtered.length === 0 ? (
            <div className="p-3.5 text-center text-[11px] text-zinc-400">
              Nenhum item encontrado para &ldquo;{value}&rdquo;. Ao salvar o processo, este novo registro será salvo automaticamente no Cadastro Único.
            </div>
          ) : (
            <div className="max-h-56 overflow-y-auto divide-y divide-zinc-800/80">
              {filtered.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onSelectOption(opt);
                    setIsOpen(false);
                    setShowAll(false);
                  }}
                  className="w-full text-left px-3.5 py-2.5 hover:bg-zinc-900 cursor-pointer transition-colors flex items-center justify-between gap-2 group"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-white group-hover:text-yellow-400 text-xs truncate transition-colors">
                      {opt.label}
                    </p>
                    {opt.subtitle && (
                      <p className="text-[11px] text-zinc-400 truncate mt-0.5">{opt.subtitle}</p>
                    )}
                  </div>
                  {opt.tag && (
                    <span className="px-2 py-0.5 rounded bg-zinc-800 text-yellow-400 font-bold text-[10px] shrink-0">
                      {opt.tag}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
