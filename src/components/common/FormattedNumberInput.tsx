import React, { useState, useEffect, useRef } from 'react';

interface FormattedNumberInputProps {
  value: number;
  onChange: (value: number) => void;
  decimals: number;
  placeholder?: string;
  className?: string;
}

export function formatPtBrNumber(value: number | undefined, decimals: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, Number(value)) : 0;
  return safe.toLocaleString('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatLivePtBr(raw: string, decimals: number): { formatted: string; numeric: number } {
  // Remove dots (thousand separators) and invalid chars; keep digits and comma
  const stripped = raw.replace(/\./g, '').replace(/[^0-9,]/g, '');

  if (!stripped) {
    return { formatted: '', numeric: 0 };
  }

  const firstCommaIdx = stripped.indexOf(',');
  const hasComma = firstCommaIdx !== -1;

  let intPart = hasComma ? stripped.slice(0, firstCommaIdx) : stripped;
  let decPart = hasComma ? stripped.slice(firstCommaIdx + 1).replace(/,/g, '') : '';

  intPart = intPart.replace(/^0+(?=\d)/, '');
  if (decimals > 0) {
    decPart = decPart.slice(0, decimals);
  } else {
    decPart = '';
  }

  const formattedInt = intPart
    ? intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
    : hasComma
    ? '0'
    : '';

  const formatted =
    hasComma && decimals > 0 ? `${formattedInt || '0'},${decPart}` : formattedInt;

  const numStr = `${intPart || '0'}.${decPart || '0'}`;
  const numeric = parseFloat(numStr);

  return {
    formatted,
    numeric: Number.isFinite(numeric) ? numeric : 0,
  };
}

export const FormattedNumberInput: React.FC<FormattedNumberInputProps> = ({
  value,
  onChange,
  decimals,
  placeholder,
  className = '',
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [displayValue, setDisplayValue] = useState<string>(() =>
    formatPtBrNumber(value, decimals)
  );
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isFocused) {
      setDisplayValue(formatPtBrNumber(value, decimals));
    }
  }, [value, decimals, isFocused]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const cursorPos = e.target.selectionStart ?? raw.length;

    // Count significant characters ([0-9,]) before cursor to preserve caret cleanly
    let sigBefore = 0;
    for (let i = 0; i < cursorPos; i++) {
      if (/[0-9,]/.test(raw[i])) {
        sigBefore++;
      }
    }

    const { formatted, numeric } = formatLivePtBr(raw, decimals);
    setDisplayValue(formatted);
    onChange(numeric);

    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el || document.activeElement !== el) return;
      let seen = 0;
      let nextPos = formatted.length;
      for (let i = 0; i < formatted.length; i++) {
        if (/[0-9,]/.test(formatted[i])) {
          seen++;
        }
        if (seen >= sigBefore) {
          nextPos = sigBefore === 0 ? 0 : i + 1;
          break;
        }
      }
      if (sigBefore === 0) nextPos = 0;
      el.setSelectionRange(nextPos, nextPos);
    });
  };

  const handleFocus = () => {
    setIsFocused(true);
  };

  const handleBlur = () => {
    setIsFocused(false);
    setDisplayValue(formatPtBrNumber(value, decimals));
  };

  return (
    <input
      ref={inputRef}
      type="text"
      inputMode="decimal"
      value={displayValue}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      placeholder={placeholder}
      className={className}
    />
  );
};

interface OptionalFormattedNumberInputProps {
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  decimals: number;
  placeholder?: string;
  className?: string;
}

export const OptionalFormattedNumberInput: React.FC<OptionalFormattedNumberInputProps> = ({
  value,
  onChange,
  decimals,
  placeholder,
  className = '',
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [displayValue, setDisplayValue] = useState<string>(() =>
    value === undefined || value === null ? '' : formatPtBrNumber(value, decimals)
  );
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isFocused) {
      setDisplayValue(
        value === undefined || value === null ? '' : formatPtBrNumber(value, decimals)
      );
    }
  }, [value, decimals, isFocused]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const stripped = raw.replace(/\./g, '').replace(/[^0-9,]/g, '');

    if (!stripped) {
      setDisplayValue('');
      onChange(undefined);
      return;
    }

    const cursorPos = e.target.selectionStart ?? raw.length;
    let sigBefore = 0;
    for (let i = 0; i < cursorPos; i++) {
      if (/[0-9,]/.test(raw[i])) {
        sigBefore++;
      }
    }

    const { formatted, numeric } = formatLivePtBr(raw, decimals);
    setDisplayValue(formatted);
    onChange(numeric);

    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el || document.activeElement !== el) return;
      let seen = 0;
      let nextPos = formatted.length;
      for (let i = 0; i < formatted.length; i++) {
        if (/[0-9,]/.test(formatted[i])) {
          seen++;
        }
        if (seen >= sigBefore) {
          nextPos = sigBefore === 0 ? 0 : i + 1;
          break;
        }
      }
      if (sigBefore === 0) nextPos = 0;
      el.setSelectionRange(nextPos, nextPos);
    });
  };

  return (
    <input
      ref={inputRef}
      type="text"
      inputMode="decimal"
      value={displayValue}
      onChange={handleChange}
      onFocus={() => setIsFocused(true)}
      onBlur={() => {
        setIsFocused(false);
        setDisplayValue(
          value === undefined || value === null ? '' : formatPtBrNumber(value, decimals)
        );
      }}
      placeholder={placeholder}
      className={className}
    />
  );
};

