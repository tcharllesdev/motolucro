import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { formatBRL } from '../calculations';
import { evaluateEarningsExpression, formatEarningsInputValue } from '../earningsExpression';

export interface EarningsInputProps {
  id: string;
  value: string;
  onChange: (nextValue: string) => void;
  variant?: 'default' | 'compact';
  required?: boolean;
  placeholder?: string;
  name?: string;
  disabled?: boolean;
  resetKey?: string;
}

interface LastCalculationNote {
  formula: string;
  total: number;
  resolvedValue: string;
}

export function EarningsInput({
  id,
  value,
  onChange,
  variant = 'default',
  required = false,
  placeholder,
  name,
  disabled = false,
  resetKey,
}: EarningsInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [lastCalculation, setLastCalculation] = useState<LastCalculationNote | null>(null);

  const evaluation = useMemo(() => evaluateEarningsExpression(value), [value]);
  const feedbackId = `${id}-feedback`;
  const isCompact = variant === 'compact';

  // Limpa nota de cálculo anterior quando o valor muda externamente (reset, troca de item etc.)
  useEffect(() => {
    if (lastCalculation && value !== lastCalculation.resolvedValue) {
      setLastCalculation(null);
    }
  }, [value, lastCalculation]);

  useEffect(() => {
    setLastCalculation(null);
  }, [resetKey]);

  function resolveFormulaIfValid(): boolean {
    if (!evaluation.isFormula || evaluation.status !== 'valid' || evaluation.value === null) {
      return false;
    }

    const formatted = formatEarningsInputValue(evaluation.value);
    const formulaLabel = evaluation.normalizedFormula || value.replace(/^=/, '').trim();

    setLastCalculation({
      formula: formulaLabel,
      total: evaluation.value,
      resolvedValue: formatted,
    });
    onChange(formatted);
    return true;
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && evaluation.isFormula && evaluation.status === 'valid' && evaluation.value !== null) {
      e.preventDefault();
      resolveFormulaIfValid();
    }
  }

  function handleBlur() {
    resolveFormulaIfValid();
  }

  function handleInsertPlus() {
    if (disabled) return;
    const inputEl = inputRef.current;
    if (inputEl && document.activeElement !== inputEl) {
      inputEl.focus();
    }

    const trimmedEnd = value.trimEnd();

    // Não duplica operador nem insere '+' logo após '=', '+', '-', ',' ou '.'
    if (/[+\-=.,]$/.test(trimmedEnd)) {
      return;
    }

    setLastCalculation(null);
    const nextValue = trimmedEnd === '' ? '+' : `${trimmedEnd}+`;
    onChange(nextValue);

    requestAnimationFrame(() => {
      if (inputRef.current) {
        const len = nextValue.length;
        inputRef.current.setSelectionRange(len, len);
      }
    });
  }

  const borderClasses =
    evaluation.status === 'invalid'
      ? 'border-loss focus-visible:border-loss focus-visible:ring-loss/30'
      : evaluation.status === 'incomplete'
        ? 'border-cost focus-visible:border-cost focus-visible:ring-cost/30'
        : evaluation.isFormula && evaluation.status === 'valid'
          ? 'border-border-strong focus-visible:border-action-primary focus-visible:ring-action-primary/25'
          : 'border-border focus-visible:border-action-primary focus-visible:ring-action-primary/25';

  const hasFeedback =
    evaluation.status === 'invalid' ||
    evaluation.status === 'incomplete' ||
    (evaluation.isFormula && evaluation.status === 'valid' && evaluation.value !== null) ||
    lastCalculation !== null ||
    (evaluation.status === 'empty' && !isCompact);

  const defaultPlaceholder = isCompact ? '210,50 ou 120+85' : 'Ex.: 210,50 ou 120+85';

  return (
    <div>
      <div className="relative flex items-center">
        {!isCompact && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 text-base font-semibold text-secondary select-none"
          >
            R$
          </span>
        )}

        <input
          ref={inputRef}
          id={id}
          name={name ?? id}
          type="text"
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          maxLength={160}
          required={required}
          disabled={disabled}
          placeholder={placeholder ?? defaultPlaceholder}
          value={value}
          aria-invalid={evaluation.status === 'invalid'}
          aria-describedby={hasFeedback ? feedbackId : undefined}
          onChange={(e) => {
            setLastCalculation(null);
            onChange(e.target.value);
          }}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          className={[
            'w-full bg-subtle border text-primary placeholder:text-muted tabular-nums',
            'focus-visible:outline-none focus-visible:ring-2',
            'transition-[border-color,box-shadow] duration-150',
            borderClasses,
            isCompact
              ? 'min-h-[44px] rounded-xl pl-3 pr-12 py-2 text-base font-bold'
              : 'h-[54px] rounded-xl pl-11 pr-14 text-[22px] font-bold tracking-tight',
          ].join(' ')}
        />

        <button
          type="button"
          disabled={disabled}
          aria-label="Somar outro valor"
          title="Somar outro valor (+)"
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleInsertPlus}
          className={[
            'absolute right-1.5 flex h-11 w-11 items-center justify-center rounded-lg',
            'border border-border-strong bg-surface text-primary',
            'hover:bg-subtle active:scale-95',
            'transition-[background-color,transform] duration-150',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary',
            'disabled:opacity-40',
          ].join(' ')}
        >
          <Plus className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {hasFeedback && (
        <div
          id={feedbackId}
          aria-live="polite"
          className="mt-1.5 text-xs leading-snug tabular-nums"
        >
          {evaluation.status === 'invalid' && (
            <p className="text-loss font-medium">{evaluation.error}</p>
          )}

          {evaluation.status === 'incomplete' && (
            <p className="text-cost font-medium">
              {evaluation.previewValue > 0
                ? isCompact
                  ? `Parcial: ${formatBRL(evaluation.previewValue)}…`
                  : `Soma parcial: ${formatBRL(evaluation.previewValue)} — digite o próximo valor`
                : isCompact
                  ? 'Continue a soma…'
                  : evaluation.error || 'Digite os valores para somar (ex.: 120+85,50)'}
            </p>
          )}

          {evaluation.isFormula && evaluation.status === 'valid' && evaluation.value !== null && (
            <p className="text-primary font-semibold animate-fade-soft">
              = {formatBRL(evaluation.value)}
              {!isCompact && (
                <span className="font-normal text-secondary ml-1.5">(Enter ou sair aplica)</span>
              )}
            </p>
          )}

          {!evaluation.isFormula &&
            evaluation.status === 'valid' &&
            lastCalculation !== null && (
              <p className="text-secondary animate-fade-soft">
                Soma: {lastCalculation.formula} ={' '}
                <span className="text-primary font-semibold">
                  {formatBRL(lastCalculation.total)}
                </span>
              </p>
            )}

          {evaluation.status === 'empty' && !isCompact && (
            <p className="text-muted">Some vários apps com + (ex.: 120+85)</p>
          )}
        </div>
      )}
    </div>
  );
}
