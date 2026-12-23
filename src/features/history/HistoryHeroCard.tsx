import { formatBRL, getGrossPerKmTier, PeriodSummaryStats } from '../../calculations';
import { Card } from '../../components/ui/Card';
import { getGrossPerKmTierMeta } from '../../utils/uiHelpers';

export interface HistoryHeroCardProps {
  stats: PeriodSummaryStats;
}

export function HistoryHeroCard({ stats }: HistoryHeroCardProps) {
  const netProfitColorClass =
    stats.netProfit > 0
      ? 'text-profit'
      : stats.netProfit < 0
        ? 'text-loss'
        : 'text-primary';
  const tier = getGrossPerKmTierMeta(getGrossPerKmTier(stats.avgGrossPerKm));

  return (
    <Card className="space-y-4">
      <div className="flex items-baseline justify-between gap-2 flex-wrap">
        <div>
          <span className="text-xs font-semibold text-secondary block">Lucro líquido</span>
          <span
            className={`text-[32px] font-extrabold leading-[1.1] tracking-tight tabular-nums block mt-0.5 ${netProfitColorClass}`}
          >
            {formatBRL(stats.netProfit)}
          </span>
        </div>

        {stats.totalKm > 0 && (
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-subtle border border-border text-secondary tabular-nums">
            {formatBRL(stats.avgNetPerKm)}/km líquido
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 pt-3 border-t border-border">
        <div className="min-w-0">
          <span className="text-xs font-medium text-secondary block">Ganhos</span>
          <span className="text-lg font-bold text-primary tabular-nums block mt-0.5">
            {formatBRL(stats.totalGross)}
          </span>
          <span className="text-xs tabular-nums block mt-0.5 text-secondary">
            <strong className={stats.totalKm > 0 ? `${tier.textClass} font-semibold` : 'text-secondary font-medium'}>
              {formatBRL(stats.avgGrossPerKm)}/km
            </strong>
            {stats.totalKm > 0 && (
              <span className={`ml-1 font-medium ${tier.textClass}`}>({tier.label})</span>
            )}
          </span>
        </div>

        <div className="min-w-0">
          <span className="text-xs font-medium text-secondary block">Custos</span>
          <span className="text-lg font-bold text-cost tabular-nums block mt-0.5">
            -{formatBRL(stats.totalCost)}
          </span>
          <span className="text-xs text-muted tabular-nums block mt-0.5 leading-snug">
            Gas. {formatBRL(stats.totalFuel)} • Peças {formatBRL(stats.totalMaint)}
            {stats.totalUnexpected > 0 && ` • Imprev. ${formatBRL(stats.totalUnexpected)}`}
          </span>
        </div>
      </div>

      <div className="pt-2.5 border-t border-border flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-secondary tabular-nums">
        <span>
          <strong className="text-primary font-semibold">{stats.daysCount}</strong>{' '}
          {stats.daysCount === 1 ? 'dia' : 'dias'}
        </span>
        <span aria-hidden="true">•</span>
        <span>
          <strong className="text-primary font-semibold">
            {stats.totalKm.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} km
          </strong>{' '}
          rodados
        </span>
        {stats.totalHours > 0 && (
          <>
            <span aria-hidden="true">•</span>
            <span>{formatBRL(stats.avgGrossPerHour)}/h</span>
          </>
        )}
      </div>
    </Card>
  );
}
