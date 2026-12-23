import { Calendar } from 'lucide-react';
import { calculateDayMetrics, PeriodSummaryStats } from '../../calculations';
import { BikeSettings, DailyLog, MaintenanceItem, UnexpectedExpense } from '../../types';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DailyLogRow } from './DailyLogRow';
import { HistoryHeroCard } from './HistoryHeroCard';

export interface HistoryViewProps {
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  availableMonths: string[];
  currentMonth: string;
  totalLogsCount: number;
  filteredLogs: DailyLog[];
  summaryStats: PeriodSummaryStats;
  settings: BikeSettings;
  maintenanceItems: MaintenanceItem[];
  unexpectedExpenses: UnexpectedExpense[];
  confirmDeleteId: string | null;
  onEditLog: (log: DailyLog) => void;
  onRequestDelete: (id: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (log: DailyLog) => void;
  onGoToEntry: () => void;
}

export function HistoryView({
  selectedMonth,
  onSelectMonth,
  availableMonths,
  currentMonth,
  totalLogsCount,
  filteredLogs,
  summaryStats,
  settings,
  maintenanceItems,
  unexpectedExpenses,
  confirmDeleteId,
  onEditLog,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  onGoToEntry,
}: HistoryViewProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
      {/* Coluna esquerda (sticky no desktop): Filtro de mês + Card Hero */}
      <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
        {/* Filtro de mês persistente na sessão */}
        <div className="flex items-center justify-between gap-3 bg-surface border border-border px-4 py-2.5 rounded-2xl">
          <div className="flex items-center gap-2 shrink-0">
            <Calendar className="w-4 h-4 text-secondary" aria-hidden="true" />
            <label htmlFor="history-month-filter" className="text-sm font-semibold text-primary">
              Mês:
            </label>
          </div>

          <select
            id="history-month-filter"
            name="history-month-filter"
            value={selectedMonth}
            onChange={(e) => onSelectMonth(e.target.value)}
            className="flex-1 max-w-[240px] lg:max-w-none min-h-[44px] bg-subtle border border-border rounded-xl px-3 py-2 text-base font-medium text-primary tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
          >
            <option value="all">Todos os meses ({totalLogsCount} dias)</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {m.split('-')[1]}/{m.split('-')[0]}
                {m === currentMonth ? ' (Atual)' : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Card Hero Único */}
        <HistoryHeroCard stats={summaryStats} />
      </div>

      {/* Coluna direita: Diário com rolagem nativa da página e layout tabular no desktop */}
      <div className="lg:col-span-8">
        <Card padding="none" className="overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2">
            <h1 className="text-base font-bold text-primary">Diário</h1>
            <span className="text-xs font-medium text-secondary tabular-nums">
              {filteredLogs.length} {filteredLogs.length === 1 ? 'dia' : 'dias'}
            </span>
          </div>

          {totalLogsCount === 0 ? (
            <div className="px-4 py-10 text-center space-y-3">
              <p className="text-sm text-secondary">Você ainda não fechou nenhum dia.</p>
              <Button variant="primary" size="md" onClick={onGoToEntry}>
                Fazer primeiro fechamento
              </Button>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="px-4 py-10 text-center space-y-3">
              <p className="text-sm text-secondary">Nenhum dia lançado neste mês.</p>
              <Button variant="secondary" size="md" onClick={() => onSelectMonth('all')}>
                Ver todos os meses
              </Button>
            </div>
          ) : (
            <>
              {/* Cabeçalho tabular visível apenas no desktop */}
              <div
                aria-hidden="true"
                className="hidden lg:grid lg:grid-cols-[minmax(122px,1.35fr)_minmax(84px,1fr)_minmax(80px,1fr)_minmax(96px,1fr)_128px] gap-2 xl:gap-3 px-4 py-2 bg-subtle/60 border-b border-border text-xs font-semibold text-secondary"
              >
                <span>Dia</span>
                <span className="text-right">Ganhos</span>
                <span className="text-right">Custos</span>
                <span className="text-right">Lucro líquido</span>
                <span className="text-right">Ações</span>
              </div>

              <div className="divide-y divide-border">
                {filteredLogs.map((log) => {
                  const metrics = calculateDayMetrics(
                    log,
                    settings,
                    maintenanceItems,
                    unexpectedExpenses
                  );
                  return (
                    <DailyLogRow
                      key={log.id}
                      log={log}
                      metrics={metrics}
                      isConfirmingDelete={confirmDeleteId === log.id}
                      onEdit={onEditLog}
                      onRequestDelete={onRequestDelete}
                      onCancelDelete={onCancelDelete}
                      onConfirmDelete={onConfirmDelete}
                    />
                  );
                })}
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
