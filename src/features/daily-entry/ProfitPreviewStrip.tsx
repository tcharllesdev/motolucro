import { AlertTriangle } from 'lucide-react';
import { DayMetrics, formatBRL, getGrossPerKmTier } from '../../calculations';
import { formatKmValue, getGrossPerKmTierMeta } from '../../utils/uiHelpers';

export interface ProfitPreviewStripProps {
  metrics: DayMetrics;
  hasActiveInput: boolean;
  unexpectedOnFormDate: number;
}

export function ProfitPreviewStrip({
  metrics,
  hasActiveInput,
  unexpectedOnFormDate,
}: ProfitPreviewStripProps) {
  const tierMeta = getGrossPerKmTierMeta(getGrossPerKmTier(metrics.grossPerKm));
  const netProfitColorClass =
    metrics.netProfit > 0
      ? 'text-profit'
      : metrics.netProfit < 0
        ? 'text-loss'
        : 'text-primary';

  return (
    <div className="bg-subtle/60 border border-border rounded-xl p-3.5 space-y-2">
      {unexpectedOnFormDate > 0 && !hasActiveInput && (
        <div className="flex items-start gap-2 text-xs text-cost bg-cost/10 border border-cost/30 rounded-lg px-2.5 py-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span className="tabular-nums">
            Há <strong>{formatBRL(unexpectedOnFormDate)}</strong> em imprevistos nesta data (entra
            no cálculo ao preencher o dia).
          </span>
        </div>
      )}

      <div className="flex items-baseline justify-between gap-2 flex-wrap">
        <div>
          <span className="text-xs font-medium text-secondary block">Lucro líquido</span>
          <span
            className={`text-[28px] font-extrabold leading-[1.15] tracking-tight tabular-nums block ${netProfitColorClass}`}
          >
            {formatBRL(metrics.netProfit)}
          </span>
        </div>

        {metrics.kmRodado > 0 && (
          <span className="text-xs font-semibold text-secondary tabular-nums">
            {formatBRL(metrics.netPerKm)}/km líquido
          </span>
        )}
      </div>

      <div className="text-xs text-secondary tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5 pt-1 border-t border-border/70">
        <span>{formatKmValue(metrics.kmRodado)} km rodados</span>
        <span aria-hidden="true">•</span>
        <span>
          Custos <strong className="text-cost font-semibold">-{formatBRL(metrics.totalCost)}</strong>
        </span>
        <span aria-hidden="true">•</span>
        <span>
          <strong
            className={`font-semibold ${metrics.kmRodado > 0 ? tierMeta.textClass : 'text-primary'}`}
          >
            {formatBRL(metrics.grossPerKm)}/km
          </strong>
          {metrics.kmRodado > 0 && (
            <span className={`ml-1 font-medium ${tierMeta.textClass}`}>({tierMeta.label})</span>
          )}
        </span>
        {metrics.hoursWorked > 0 && (
          <>
            <span aria-hidden="true">•</span>
            <span>
              {metrics.hoursWorked.toFixed(1)}h ({formatBRL(metrics.grossPerHour)}/h)
            </span>
          </>
        )}
      </div>

      <p className="text-xs text-muted tabular-nums">
        Gasolina {formatBRL(metrics.fuelCost)} • Peças {formatBRL(metrics.maintenanceCost)}
        {metrics.unexpectedCost > 0 && (
          <span className="text-loss font-medium">
            {' '}
            • Imprevistos {formatBRL(metrics.unexpectedCost)}
          </span>
        )}
      </p>
    </div>
  );
}
