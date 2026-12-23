import { ArrowRight, Pencil } from 'lucide-react';
import {
  calculateDayMetrics,
  formatBRL,
  formatDateWithWeekday,
  getGrossPerKmTier,
} from '../../calculations';
import { BikeSettings, DailyLog, MaintenanceItem, UnexpectedExpense } from '../../types';
import { Card } from '../../components/ui/Card';
import {
  formatDateShort,
  formatKmValue,
  formatSignedBRL,
  getGrossPerKmTierMeta,
  getShortWeekday,
} from '../../utils/uiHelpers';

export interface RecentDaysListProps {
  logs: DailyLog[];
  totalCount: number;
  settings: BikeSettings;
  maintenanceItems: MaintenanceItem[];
  unexpectedExpenses: UnexpectedExpense[];
  onEditLog: (log: DailyLog) => void;
  onViewAllHistory: () => void;
}

export function RecentDaysList({
  logs,
  totalCount,
  settings,
  maintenanceItems,
  unexpectedExpenses,
  onEditLog,
  onViewAllHistory,
}: RecentDaysListProps) {
  if (logs.length === 0) {
    return (
      <Card padding="md" className="hidden lg:block">
        <h2 className="text-sm font-bold text-primary mb-2">Últimos dias</h2>
        <p className="text-sm text-secondary leading-relaxed">
          Seus últimos fechamentos vão aparecer aqui assim que você salvar o primeiro dia.
        </p>
      </Card>
    );
  }

  return (
    <Card padding="none" className="overflow-hidden">
      <div className="px-4 py-2.5 border-b border-border flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-primary">Últimos dias</h2>
        <button
          type="button"
          onClick={onViewAllHistory}
          className="min-h-[44px] -mr-2 px-2.5 rounded-lg inline-flex items-center gap-1 text-xs font-semibold text-primary hover:bg-subtle transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary tabular-nums"
        >
          <span>Ver todos ({totalCount})</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="divide-y divide-border">
        {logs.slice(0, 6).map((log, index) => {
          const m = calculateDayMetrics(log, settings, maintenanceItems, unexpectedExpenses);
          const weekday = getShortWeekday(log.log_date);
          const tier = getGrossPerKmTierMeta(getGrossPerKmTier(m.grossPerKm));

          return (
            <div
              key={log.id}
              className={`px-4 py-3 space-y-1.5 ${index >= 5 ? 'hidden lg:block' : ''}`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-1.5 min-w-0 flex-wrap">
                  <span className="text-sm font-bold text-primary tabular-nums">
                    {formatDateShort(log.log_date)}
                  </span>
                  {weekday && (
                    <span className="text-xs text-secondary">({weekday})</span>
                  )}
                  <span className="text-xs text-muted" aria-hidden="true">
                    •
                  </span>
                  <span className="text-xs font-medium text-secondary tabular-nums">
                    {formatKmValue(m.kmRodado)} km
                  </span>
                </div>

                <span
                  className={`text-base font-extrabold tabular-nums shrink-0 ${
                    m.netProfit > 0 ? 'text-profit' : m.netProfit < 0 ? 'text-loss' : 'text-primary'
                  }`}
                >
                  {formatSignedBRL(m.netProfit)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-secondary tabular-nums min-w-0">
                  <span>Ganhos {formatBRL(m.grossEarnings)}</span>
                  <span aria-hidden="true">•</span>
                  <span className="text-cost">-{formatBRL(m.totalCost)}</span>
                  <span aria-hidden="true">•</span>
                  <span className={`font-semibold ${m.kmRodado > 0 ? tier.textClass : ''}`}>
                    {formatBRL(m.grossPerKm)}/km
                  </span>

                  {log.earnings === 0 && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-cost/15 text-cost border border-cost/30">
                      Completar ganhos
                    </span>
                  )}
                  {m.unexpectedCost > 0 && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-loss/10 text-loss border border-loss/30">
                      Imprev.
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onEditLog(log)}
                  aria-label={`Editar dia ${formatDateWithWeekday(log.log_date)}`}
                  className="min-h-[44px] min-w-[44px] -mr-2 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-secondary hover:text-primary hover:bg-subtle transition-colors duration-150 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Editar</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
