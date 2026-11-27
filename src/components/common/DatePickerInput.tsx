import React, { useState, useEffect, useRef } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { getOperationalTodayIso, getOperationalCalendarParts } from '../../utils/dateUtils';

interface DatePickerInputProps {
  value?: string; // Expects YYYY-MM-DD (or empty string)
  onChange: (value: string) => void;
  placeholder?: string;
  hasError?: boolean;
  className?: string;
}

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function formatIsoToBR(isoDate?: string): string {
  if (!isoDate) return '';
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function isValidDateParts(day: number, month: number, year: number): boolean {
  if (year < 1900 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  const maxDay = new Date(year, month, 0).getDate();
  return day >= 1 && day <= maxDay;
}

function parseBRToIso(brDate: string): string | null {
  const match = brDate.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const day = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const year = parseInt(match[3], 10);
  if (!isValidDateParts(day, month, year)) return null;
  return `${match[3]}-${match[2]}-${match[1]}`;
}

export const DatePickerInput: React.FC<DatePickerInputProps> = ({
  value = '',
  onChange,
  placeholder = 'DD/MM/AAAA',
  hasError = false,
  className = '',
}) => {
  const [textValue, setTextValue] = useState<string>(formatIsoToBR(value));
  const [isOpen, setIsOpen] = useState(false);
  const [isInvalidInput, setIsInvalidInput] = useState(false);

  const initialDate = (() => {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m] = value.split('-').map(Number);
      return { year: y, month: m - 1 };
    }
    const parts = getOperationalCalendarParts();
    return { year: parts.year, month: parts.monthIndex };
  })();

  const [viewYear, setViewYear] = useState<number>(initialDate.year);
  const [viewMonth, setViewMonth] = useState<number>(initialDate.month);

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const formatted = formatIsoToBR(value);
    setTextValue(formatted);
    setIsInvalidInput(false);
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m] = value.split('-').map(Number);
      setViewYear(y);
      setViewMonth(m - 1);
    }
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;

    // Allow clearing completely
    if (!raw.trim()) {
      setTextValue('');
      setIsInvalidInput(false);
      onChange('');
      return;
    }

    // Extract digits only (up to 8 digits for DDMMYYYY)
    const digits = raw.replace(/\D/g, '').slice(0, 8);
    let formatted = digits;
    if (digits.length > 4) {
      formatted = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
    } else if (digits.length > 2) {
      formatted = `${digits.slice(0, 2)}/${digits.slice(2)}`;
    }

    setTextValue(formatted);

    if (digits.length === 8) {
      const iso = parseBRToIso(formatted);
      if (iso) {
        setIsInvalidInput(false);
        onChange(iso);
        const [y, m] = iso.split('-').map(Number);
        setViewYear(y);
        setViewMonth(m - 1);
      } else {
        setIsInvalidInput(true);
      }
    } else {
      setIsInvalidInput(false);
    }
  };

  const handleBlur = () => {
    if (!textValue.trim()) {
      setIsInvalidInput(false);
      if (value) onChange('');
      return;
    }
    const iso = parseBRToIso(textValue);
    if (!iso) {
      setIsInvalidInput(true);
    } else {
      setIsInvalidInput(false);
      if (iso !== value) {
        onChange(iso);
      }
    }
  };

  const handleSelectDay = (day: number) => {
    const mm = String(viewMonth + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    const iso = `${viewYear}-${mm}-${dd}`;
    setTextValue(`${dd}/${mm}/${viewYear}`);
    setIsInvalidInput(false);
    onChange(iso);
    setIsOpen(false);
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectToday = () => {
    const parts = getOperationalCalendarParts();
    const y = parts.year;
    const m = parts.monthIndex + 1;
    const d = parts.day;
    const iso = getOperationalTodayIso();
    setViewYear(y);
    setViewMonth(parts.monthIndex);
    setTextValue(`${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`);
    setIsInvalidInput(false);
    onChange(iso);
    setIsOpen(false);
  };

  const handleClear = () => {
    setTextValue('');
    setIsInvalidInput(false);
    onChange('');
    setIsOpen(false);
  };

  // Calendar grid computation
  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const todayIso = getOperationalTodayIso();

  const calendarCells: (number | null)[] = [];
  for (let i = 0; i < firstDayOfMonth; i++) {
    calendarCells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    calendarCells.push(d);
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative flex items-center">
        <input
          type="text"
          inputMode="numeric"
          value={textValue}
          onChange={handleTextChange}
          onBlur={handleBlur}
          placeholder={placeholder}
          maxLength={10}
          className={`w-full p-3 pr-16 bg-zinc-900 border rounded-xl font-bold text-white placeholder:text-zinc-500 focus:bg-black focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400 text-xs transition-all ${
            hasError || isInvalidInput
              ? 'border-rose-500 ring-1 ring-rose-500'
              : 'border-zinc-700'
          }`}
        />

        <div className="absolute right-1.5 flex items-center space-x-1">
          {textValue && (
            <button
              type="button"
              onClick={handleClear}
              title="Limpar data"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            title="Abrir calendário"
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isOpen
                ? 'bg-yellow-400 text-black'
                : 'text-yellow-400 hover:bg-zinc-800'
            }`}
          >
            <Calendar className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isInvalidInput && (
        <p className="text-[10px] text-rose-400 font-semibold mt-1">
          Data inválida. Use o formato DD/MM/AAAA ou selecione no calendário.
        </p>
      )}

      {isOpen && (
        <div className="absolute left-0 mt-2 w-72 bg-zinc-950 border border-zinc-700 rounded-2xl shadow-2xl p-4 z-50 animate-fadeIn">
          {/* Calendar Header */}
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 rounded-lg bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-yellow-400 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center space-x-1.5">
              <select
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-xs font-black text-white focus:outline-none focus:ring-1 focus:ring-yellow-400 cursor-pointer"
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={idx} className="bg-zinc-900 text-white">
                    {name}
                  </option>
                ))}
              </select>

              <input
                type="number"
                value={viewYear}
                onChange={(e) => {
                  const y = parseInt(e.target.value, 10);
                  if (!isNaN(y) && y >= 1900 && y <= 2100) {
                    setViewYear(y);
                  }
                }}
                className="w-16 bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-xs font-black text-yellow-400 text-center focus:outline-none focus:ring-1 focus:ring-yellow-400"
              />
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 rounded-lg bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-yellow-400 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Weekday Labels */}
          <div className="grid grid-cols-7 gap-1 mb-1.5 text-center">
            {WEEKDAYS.map((wd) => (
              <span key={wd} className="text-[10px] font-black uppercase text-zinc-500 py-1">
                {wd}
              </span>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {calendarCells.map((day, idx) => {
              if (day === null) {
                return <div key={`empty-${idx}`} className="h-8" />;
              }
              const cellIso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const isSelected = value === cellIso;
              const isToday = todayIso === cellIso;

              return (
                <button
                  key={cellIso}
                  type="button"
                  onClick={() => handleSelectDay(day)}
                  className={`h-8 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center ${
                    isSelected
                      ? 'bg-yellow-400 text-black font-black shadow-sm'
                      : isToday
                      ? 'bg-zinc-800 text-yellow-400 ring-1 ring-yellow-400/50 hover:bg-zinc-700'
                      : 'text-zinc-200 hover:bg-zinc-800 hover:text-white'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          {/* Footer Shortcuts */}
          <div className="flex items-center justify-between pt-3 mt-3 border-t border-zinc-800 text-[11px] font-bold">
            <button
              type="button"
              onClick={handleClear}
              className="text-zinc-400 hover:text-rose-400 transition-colors cursor-pointer"
            >
              Limpar
            </button>
            <button
              type="button"
              onClick={handleSelectToday}
              className="text-yellow-400 hover:text-yellow-300 transition-colors cursor-pointer"
            >
              Hoje
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
