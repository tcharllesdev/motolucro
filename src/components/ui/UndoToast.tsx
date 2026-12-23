import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, RotateCcw, X } from 'lucide-react';

export interface UndoToastProps {
  message: string;
  onUndo: () => void;
  onDismiss: () => void;
  durationMs?: number;
}

export function UndoToast({
  message,
  onUndo,
  onDismiss,
  durationMs = 6000,
}: UndoToastProps) {
  const [paused, setPaused] = useState(false);
  const remainingRef = useRef<number>(durationMs);
  const startedAtRef = useRef<number>(Date.now());
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  // Reinicia contagem quando muda o item excluído
  useEffect(() => {
    remainingRef.current = durationMs;
    startedAtRef.current = Date.now();
  }, [message, durationMs]);

  useEffect(() => {
    if (paused) {
      const elapsed = Date.now() - startedAtRef.current;
      remainingRef.current = Math.max(0, remainingRef.current - elapsed);
      return;
    }

    startedAtRef.current = Date.now();
    const delay = Math.max(150, remainingRef.current);
    const timer = window.setTimeout(() => {
      onDismissRef.current();
    }, delay);

    return () => window.clearTimeout(timer);
  }, [paused, message, durationMs]);

  return (
    <div
      className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:inset-x-auto lg:right-6 lg:bottom-6 lg:w-full lg:max-w-md z-40 pointer-events-none"
      role="status"
      aria-live="polite"
    >
      <div
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocusCapture={() => setPaused(true)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setPaused(false);
          }
        }}
        className="pointer-events-auto max-w-xl mx-auto lg:mx-0 bg-surface border border-cost/60 rounded-2xl px-3.5 py-2 shadow-lg flex items-center justify-between gap-2 animate-fade-soft"
      >
        <span className="text-sm font-medium text-primary truncate">{message}</span>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onUndo}
            className="min-h-[44px] px-3.5 rounded-xl bg-cost text-white dark:text-[#111315] font-bold text-sm flex items-center gap-1.5 hover:brightness-105 active:scale-[0.98] transition-[transform,filter] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
          >
            <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Desfazer</span>
          </button>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Fechar aviso de desfazer"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-secondary hover:text-primary hover:bg-subtle transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

export interface SaveToastProps {
  message: string;
  onDismiss: () => void;
}

export function SaveToast({ message, onDismiss }: SaveToastProps) {
  return (
    <div
      className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:inset-x-auto lg:right-6 lg:bottom-6 lg:w-full lg:max-w-md z-40 pointer-events-none"
      role="status"
      aria-live="polite"
    >
      <div className="pointer-events-auto max-w-xl mx-auto lg:mx-0 bg-surface border border-border-strong rounded-2xl px-4 py-2.5 shadow-lg flex items-center justify-between gap-2 animate-fade-soft">
        <div className="flex items-center gap-2 min-w-0">
          <CheckCircle2 className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
          <span className="text-sm font-medium text-primary">{message}</span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Fechar confirmação"
          className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-secondary hover:text-primary hover:bg-subtle transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
