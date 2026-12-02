import { UploadCloud } from 'lucide-react';

export interface SyncBannerProps {
  pendingCount: number;
  onSyncNow: () => void;
}

export function SyncBanner({ pendingCount, onSyncNow }: SyncBannerProps) {
  const label =
    pendingCount === 1
      ? '1 alteração falta subir'
      : `${pendingCount} alterações faltam subir`;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-t border-cost/30 bg-cost/10"
    >
      <div className="max-w-xl lg:max-w-6xl mx-auto px-3 sm:px-4 lg:px-6 py-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 text-xs font-medium text-cost">
          <span
            className="w-2 h-2 rounded-full bg-cost shrink-0"
            aria-hidden="true"
          />
          <span className="truncate tabular-nums">{label}</span>
        </div>

        <button
          type="button"
          onClick={onSyncNow}
          className="min-h-[44px] px-3.5 rounded-xl bg-cost text-white dark:text-[#0E0F11] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 hover:brightness-105 active:scale-[0.98] transition-[transform,filter] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
        >
          <UploadCloud className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Subir agora</span>
        </button>
      </div>
    </div>
  );
}
