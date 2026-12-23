import { useEffect, useState } from 'react';
import { BarChart3, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatBRL, getGrossPerKmTier } from '../../calculations';
import { WeeklyChartData } from '../../dashboardCalculations';
import {
  formatKmValue,
  formatSignedBRL,
  getGrossPerKmTierMeta,
} from '../../utils/uiHelpers';
import { Card } from '../../components/ui/Card';

export interface WeeklyEarningsChartProps {
  chart: WeeklyChartData;
  onPrevWeek: () => void;
  onNextWeek: () => void;
  onSelectDateToLog: (dateStr: string) => void;
}

function formatCompactBarValue(value: number): string {
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1).replace('.', ',')}k`;
  }
  return String(Math.round(value));
}

export function WeeklyEarningsChart({
  chart,
  onPrevWeek,
  onNextWeek,
  onSelectDateToLog,
}: WeeklyEarningsChartProps) {
  const [selectedDate, setSelectedDate] = useState<string>('');

  // Ao trocar de semana, seleciona o último dia com lançamento (ou hoje, ou segunda)
  useEffect(() => {
    const lastLogged = [...chart.days].reverse().find((d) => d.hasLog);
    const todayInWeek = chart.days.find((d) => d.isToday);
    setSelectedDate(lastLogged?.dateStr ?? todayInWeek?.dateStr ?? chart.days[0]?.dateStr ?? '');
  }, [chart.startDateStr]);

  const selectedDay =
    chart.days.find((d) => d.dateStr === selectedDate) ??
    chart.days.find((d) => d.isToday) ??
    chart.days[0];

  return (
    <Card padding="md" className="space-y-4">
      {/* Cabeçalho + Badge de meta */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <BarChart3 className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
          <h2 className="text-base font-bold text-primary leading-tight">
            Faturamento na semana
          </h2>
        </div>

        {chart.daysLogged > 0 && (
          <span className="shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full bg-subtle border border-border text-secondary tabular-nums">
            {chart.daysHitTarget}/{chart.daysLogged} na meta
          </span>
        )}
      </div>

      {/* Seletor semanal limpo (sem truncamento em 360px) */}
      <div className="flex items-center justify-between gap-2 bg-subtle border border-border rounded-xl px-1 py-0.5">
        <button
          type="button"
          onClick={onPrevWeek}
          aria-label="Semana anterior"
          className="min-w-[44px] min-h-[44px] rounded-lg inline-flex items-center justify-center text-secondary hover:text-primary hover:bg-surface transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
        >
          <ChevronLeft className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="text-center min-w-0">
          <span className="block text-xs font-bold text-primary leading-tight">
            {chart.weekTitle}
          </span>
          <span className="block text-xs text-secondary tabular-nums leading-tight">
            {chart.rangeLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={onNextWeek}
          disabled={chart.weekOffset >= 0}
          aria-label="Próxima semana"
          className="min-w-[44px] min-h-[44px] rounded-lg inline-flex items-center justify-center text-secondary hover:text-primary hover:bg-surface disabled:opacity-35 disabled:hover:bg-transparent transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
        >
          <ChevronRight className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Resumo compacto da semana */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-2xl font-extrabold text-primary tabular-nums">
          {formatBRL(chart.totalGross)}
        </span>
        <span className="text-xs font-semibold tabular-nums">
          <span className="text-secondary font-medium">Líquido </span>
          <span
            className={
              chart.totalNet > 0
                ? 'text-profit'
                : chart.totalNet < 0
                  ? 'text-loss'
                  : 'text-primary'
            }
          >
            {formatBRL(chart.totalNet)}
          </span>
        </span>
      </div>

      {/* Legenda discreta da linha da meta */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-secondary tabular-nums">
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="w-4 border-t-2 border-dashed border-cost"
          />
          <span className="font-semibold text-cost">Meta {formatBRL(chart.dailyTarget)}</span>
        </span>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="w-2.5 h-2.5 rounded-sm bg-profit" />
            <span>Na meta</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="w-2.5 h-2.5 rounded-sm bg-cost" />
            <span>Abaixo</span>
          </span>
        </div>
      </div>

      {/* Gráfico em barras (Seg → Dom) com coordenada exata compartilhada com a linha da meta */}
      <div>
        <div className="relative h-40 lg:h-52">
          {/* Linha tracejada da meta diária na mesma caixa 0..100% das barras */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-cost/85 z-0"
            style={{ bottom: `${chart.targetLinePercent}%` }}
          />

          <div
            className="relative z-10 grid grid-cols-7 gap-1.5 sm:gap-2 h-full"
            role="group"
            aria-label="Barras de faturamento por dia da semana"
          >
            {chart.days.map((day) => {
              const isSelected = selectedDay?.dateStr === day.dateStr;
              const barColorClass = day.hitTarget
                ? 'bg-profit'
                : day.grossEarnings > 0
                  ? 'bg-cost'
                  : 'bg-border/75';

              return (
                <button
                  key={day.dateStr}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={`${day.fullLabel}: ${
                    day.hasLog
                      ? `${formatBRL(day.grossEarnings)} bruto (${day.hitTarget ? 'na meta' : 'abaixo da meta'})`
                      : 'sem lançamento'
                  }`}
                  onClick={() => setSelectedDate(day.dateStr)}
                  className="relative h-full w-full rounded-lg group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
                >
                  {day.grossEarnings > 0 && (
                    <span
                      className="pointer-events-none absolute inset-x-0 flex justify-center"
                      style={{ bottom: `calc(${day.heightPercent}% + 5px)` }}
                    >
                      <span
                        className={`px-1 rounded bg-surface/90 text-xs font-bold tabular-nums tracking-tighter leading-none ${
                          isSelected ? 'text-primary' : 'text-secondary'
                        }`}
                      >
                        {formatCompactBarValue(day.grossEarnings)}
                      </span>
                    </span>
                  )}

                  <span
                    className={[
                      'block absolute bottom-0 inset-x-0.5 transition-[height,opacity,background-color] duration-200',
                      day.grossEarnings > 0 ? 'rounded-t-lg' : 'rounded-full h-1.5',
                      barColorClass,
                      isSelected
                        ? 'ring-2 ring-primary/50 ring-offset-1 ring-offset-surface'
                        : 'opacity-85 group-hover:opacity-100',
                    ].join(' ')}
                    style={
                      day.grossEarnings > 0
                        ? { height: `${day.heightPercent}%` }
                        : undefined
                    }
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Rótulos dos dias da semana + data DD/MM abaixo das barras */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2 mt-1.5 text-center">
          {chart.days.map((day) => {
            const isSelected = selectedDay?.dateStr === day.dateStr;
            return (
              <button
                key={day.dateStr}
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                onClick={() => setSelectedDate(day.dateStr)}
                className={[
                  'min-h-[40px] py-1 rounded-lg flex flex-col items-center justify-center gap-1.5 transition-colors duration-150',
                  day.isToday
                    ? 'bg-subtle text-primary font-extrabold'
                    : isSelected
                      ? 'text-primary font-bold'
                      : 'text-secondary font-medium',
                ].join(' ')}
              >
                <span
                  className={`text-xs leading-none ${
                    isSelected ? 'underline decoration-2 underline-offset-2' : ''
                  }`}
                >
                  {day.shortLabel}
                </span>
                <span
                  className={`text-[11px] leading-none tabular-nums tracking-tight ${
                    day.isToday
                      ? 'text-primary font-semibold'
                      : isSelected
                        ? 'text-secondary font-semibold'
                        : 'text-muted font-normal'
                  }`}
                >
                  {day.dateShort}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Detalhe interativo do dia selecionado */}
      {selectedDay && (
        <div className="bg-subtle/60 border border-border rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          {selectedDay.hasLog ? (
            <>
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-primary">{selectedDay.fullLabel}</span>
                  <span className="text-secondary tabular-nums">
                    {formatKmValue(selectedDay.kmRodado)} km
                  </span>
                  <span
                    className={`font-semibold px-2 py-0.5 rounded-full bg-surface border ${
                      selectedDay.hitTarget
                        ? 'border-profit/30 text-profit'
                        : 'border-cost/35 text-cost'
                    }`}
                  >
                    {selectedDay.hitTarget ? 'Meta batida' : 'Abaixo da meta'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-secondary tabular-nums">
                  <span>Ganhos {formatBRL(selectedDay.grossEarnings)}</span>
                  <span aria-hidden="true">•</span>
                  <span>Custos -{formatBRL(selectedDay.totalCost)}</span>
                  {selectedDay.kmRodado > 0 && (
                    <>
                      <span aria-hidden="true">•</span>
                      <span
                        className={`font-semibold ${
                          getGrossPerKmTierMeta(getGrossPerKmTier(selectedDay.grossPerKm)).textClass
                        }`}
                      >
                        {formatBRL(selectedDay.grossPerKm)}/km bruto
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="ml-auto text-right shrink-0">
                <span className="block text-muted">Lucro líquido</span>
                <span
                  className={`text-sm font-extrabold tabular-nums ${
                    selectedDay.netProfit > 0
                      ? 'text-profit'
                      : selectedDay.netProfit < 0
                        ? 'text-loss'
                        : 'text-primary'
                  }`}
                >
                  {formatSignedBRL(selectedDay.netProfit)}
                </span>
              </div>
            </>
          ) : (
            <div className="w-full flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="font-bold text-primary">{selectedDay.fullLabel}</span>
                <span className="text-secondary">
                  {selectedDay.isFuture
                    ? ' • Dia futuro'
                    : ' • Sem lançamento neste dia'}
                </span>
              </div>
              {!selectedDay.isFuture && (
                <button
                  type="button"
                  onClick={() => onSelectDateToLog(selectedDay.dateStr)}
                  className="min-h-[44px] px-3 -my-1.5 -mr-1.5 rounded-xl bg-surface border border-border-strong hover:bg-canvas text-xs font-bold text-primary shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
                >
                  Lançar dia
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
