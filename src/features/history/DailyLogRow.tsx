import { Pencil, Trash2 } from 'lucide-react';
import {
  DayMetrics,
  formatBRL,
  formatDateWithWeekday,
  getGrossPerKmTier,
} from '../../calculations';
import { DailyLog } from '../../types';
import {
  formatDateShort,
  formatKmValue,
  formatSignedBRL,
  getGrossPerKmTierMeta,
  getShortWeekday,
} from '../../utils/uiHelpers';

export interface DailyLogRowProps {
  log: DailyLog;
  metrics: DayMetrics;
  isConfirmingDelete: boolean;
  onEdit: (log: DailyLog) => void;
  onRequestDelete: (id: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (log: DailyLog) => void;
}

export function DailyLogRow({
  log,
  metrics,
  isConfirmingDelete,
  onEdit,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: DailyLogRowProps) {
  const weekday = getShortWeekday(log.log_date);
  const tier = getGrossPerKmTierMeta(getGrossPerKmTier(metrics.grossPerKm));
  const fullDateLabel = formatDateWithWeekday(log.log_date);

  return (
    <div className="px-4 py-3.5 space-y-2">
      {/* Nível 1: Data + KM | Lucro líquido */}
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-1.5 flex-wrap min-w-0">
          <span className="text-sm font-bold text-primary tabular-nums">
            {formatDateShort(log.log_date)}
          </span>
          {weekday && <span className="text-xs text-secondary">({weekday})</span>}
          <span className="text-xs text-muted" aria-hidden="true">
            •
          </span>
          <span className="text-xs font-medium text-secondary tabular-nums">
            {formatKmValue(metrics.kmRodado)} km
          </span>
          {log.start_time && log.end_time && (
            <span className="text-xs text-muted tabular-nums">
              • {log.start_time}–{log.end_time}
            </span>
          )}
        </div>

        <span
          className={`text-base font-extrabold tabular-nums shrink-0 ${
            metrics.netProfit >= 0 ? 'text-profit' : 'text-loss'
          }`}
        >
          {formatSignedBRL(metrics.netProfit)}
        </span>
      </div>

      {/* Nível 2: Ganhos • Custos • R$/km + Badges + Ações */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-secondary tabular-nums min-w-0">
          <span>Ganhos {formatBRL(metrics.grossEarnings)}</span>
          <span aria-hidden="true">•</span>
          <span>
            Custos <strong className="text-cost font-semibold">-{formatBRL(metrics.totalCost)}</strong>
          </span>
          <span aria-hidden="true">•</span>
          <span className={`font-semibold ${metrics.kmRodado > 0 ? tier.textClass : ''}`}>
            {formatBRL(metrics.grossPerKm)}/km
          </span>

          {log.earnings === 0 && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-cost/15 text-cost border border-cost/30">
              Completar ganhos
            </span>
          )}

          {metrics.unexpectedCost > 0 && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-loss/10 text-loss border border-loss/30">
              Imprev. -{formatBRL(metrics.unexpectedCost)}
            </span>
          )}
        </div>

        {isConfirmingDelete ? (
          <div className="flex items-center gap-1.5 bg-loss/10 border border-loss/35 px-2.5 py-1 rounded-xl">
            <span className="text-xs font-semibold text-loss px-1">Excluir?</span>
            <button
              type="button"
              onClick={() => onConfirmDelete(log)}
              className="min-h-[44px] px-3 rounded-lg bg-loss text-white dark:text-[#0E0F11] text-xs font-bold hover:brightness-110 transition-[filter] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
            >
              Confirmar
            </button>
            <button
              type="button"
              onClick={onCancelDelete}
              className="min-h-[44px] px-2.5 rounded-lg text-xs font-semibold text-secondary hover:text-primary hover:bg-subtle transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
            >
              Cancelar
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1 -mr-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(log)}
              aria-label={`Editar dia ${fullDateLabel}`}
              className="min-h-[44px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:text-primary hover:bg-subtle transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Editar</span>
            </button>

            <button
              type="button"
              onClick={() => onRequestDelete(log.id)}
              aria-label={`Excluir dia ${fullDateLabel}`}
              title="Excluir dia"
              className="min-h-[44px] min-w-[44px] rounded-xl inline-flex items-center justify-center text-muted hover:text-loss hover:bg-loss/10 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
