import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  DashboardGoals,
  MonthlyForecast,
  WeeklyChartData,
  formatMonthLabelPT,
} from '../../dashboardCalculations';
import { MonthlyEstimateCard } from './MonthlyEstimateCard';
import { WeeklyEarningsChart } from './WeeklyEarningsChart';

export interface DashboardViewProps {
  monthStr: string;
  currentMonthStr: string;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onResetCurrentMonth: () => void;
  forecast: MonthlyForecast;
  goals: DashboardGoals;
  onUpdateDailyTarget: (nextTarget: number) => void;
  onToggleWorkday: (dayIndex: number) => void;
  weeklyChart: WeeklyChartData;
  onPrevWeek: () => void;
  onNextWeek: () => void;
  onSelectDateToLog: (dateStr: string) => void;
}

export function DashboardView({
  monthStr,
  currentMonthStr,
  onPrevMonth,
  onNextMonth,
  onResetCurrentMonth,
  forecast,
  goals,
  onUpdateDailyTarget,
  onToggleWorkday,
  weeklyChart,
  onPrevWeek,
  onNextWeek,
  onSelectDateToLog,
}: DashboardViewProps) {
  const isCurrentMonth = monthStr === currentMonthStr;

  return (
    <div className="space-y-4">
      {/* Barra compacta de navegação de mês */}
      <div className="flex items-center justify-between gap-2 bg-surface border border-border px-3 py-1.5 rounded-2xl">
        <button
          type="button"
          onClick={onPrevMonth}
          aria-label="Mês anterior"
          className="min-w-[44px] min-h-[44px] rounded-xl inline-flex items-center justify-center text-secondary hover:text-primary hover:bg-subtle transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
        >
          <ChevronLeft className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <Calendar className="w-4 h-4 text-profit shrink-0" aria-hidden="true" />
          <h1 className="text-sm sm:text-base font-bold text-primary tabular-nums">
            {formatMonthLabelPT(monthStr)}
          </h1>
          {!isCurrentMonth && (
            <button
              type="button"
              onClick={onResetCurrentMonth}
              className="min-h-[32px] px-2 rounded-lg bg-subtle border border-border text-xs font-semibold text-profit hover:border-border-strong transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
            >
              Atual
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onNextMonth}
          disabled={isCurrentMonth}
          aria-label="Próximo mês"
          className="min-w-[44px] min-h-[44px] rounded-xl inline-flex items-center justify-center text-secondary hover:text-primary hover:bg-subtle disabled:opacity-35 disabled:hover:bg-transparent transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
        >
          <ChevronRight className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Card 1: Estimativa do Mês + Ritmo + Projeção Líquida */}
      <MonthlyEstimateCard
        forecast={forecast}
        goals={goals}
        onUpdateDailyTarget={onUpdateDailyTarget}
        onToggleWorkday={onToggleWorkday}
      />

      {/* Card 2: Gráfico em Barras da Semana */}
      <WeeklyEarningsChart
        chart={weeklyChart}
        onPrevWeek={onPrevWeek}
        onNextWeek={onNextWeek}
        onSelectDateToLog={onSelectDateToLog}
      />
    </div>
  );
}
