import React, { useState } from 'react';
import { Check, Pencil, TrendingUp, X } from 'lucide-react';
import { formatBRL } from '../../calculations';
import {
  DashboardGoals,
  MonthlyForecast,
  WORKDAY_OPTIONS,
} from '../../dashboardCalculations';
import { Card } from '../../components/ui/Card';

export interface MonthlyEstimateCardProps {
  forecast: MonthlyForecast;
  goals: DashboardGoals;
  onUpdateDailyTarget: (nextTarget: number) => void;
  onToggleWorkday: (dayIndex: number) => void;
}

function formatCompactBRLTarget(value: number): string {
  if (Number.isInteger(value)) {
    return `R$ ${value.toLocaleString('pt-BR')}`;
  }
  return formatBRL(value);
}

export function MonthlyEstimateCard({
  forecast,
  goals,
  onUpdateDailyTarget,
  onToggleWorkday,
}: MonthlyEstimateCardProps) {
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetDraft, setTargetDraft] = useState('');
  const [targetError, setTargetError] = useState('');

  function openTargetEditor() {
    setTargetDraft(String(goals.dailyTarget).replace('.', ','));
    setTargetError('');
    setEditingTarget(true);
  }

  function handleSaveTarget(e: React.FormEvent) {
    e.preventDefault();
    const parsed = parseFloat(targetDraft.trim().replace(',', '.'));
    const rounded = Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : NaN;
    if (!Number.isFinite(rounded) || rounded <= 0 || rounded > 100000) {
      setTargetError('Informe um valor válido maior que zero (até R$ 100.000).');
      return;
    }
    onUpdateDailyTarget(rounded);
    setEditingTarget(false);
    setTargetError('');
  }

  const barScale = Math.max(forecast.monthlyTarget, forecast.projectedGross, 1);
  const actualBarWidth = Math.min(100, (forecast.actualGross / barScale) * 100);
  const remainingBarWidth =
    forecast.relation === 'past'
      ? 0
      : Math.min(100 - actualBarWidth, (forecast.remainingPotentialGross / barScale) * 100);

  const progressRounded = Math.round(forecast.actualProgressPercent);
  const marginPercent =
    forecast.estimatedNetMarginRatio !== null
      ? Math.round(forecast.estimatedNetMarginRatio * 100)
      : null;

  const isTargetMet = forecast.gapToTarget <= 0;
  const isOnPace =
    !isTargetMet &&
    forecast.requiredPerRemainingDay !== null &&
    forecast.requiredPerRemainingDay <= forecast.dailyTarget;

  return (
    <Card padding="md" className="space-y-4">
      {/* Cabeçalho + chip editável da meta diária */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <TrendingUp className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
          <h2 className="text-base font-bold text-primary leading-tight truncate">
            Estimativa do mês
          </h2>
        </div>

        {!editingTarget && (
          <button
            type="button"
            onClick={openTargetEditor}
            aria-label={`Meta diária atual: ${formatBRL(goals.dailyTarget)}. Editar meta`}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-2.5 rounded-xl bg-subtle border border-border hover:border-border-strong text-xs font-semibold text-primary tabular-nums shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
          >
            <span>{formatCompactBRLTarget(goals.dailyTarget)}/dia</span>
            <Pencil className="w-3.5 h-3.5 text-secondary shrink-0" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Editor inline da meta diária */}
      {editingTarget && (
        <form
          onSubmit={handleSaveTarget}
          noValidate
          className="bg-subtle border border-border-strong rounded-xl p-3 space-y-2 animate-fade-soft"
        >
          <label
            htmlFor="dashboard-daily-target"
            className="block text-xs font-semibold text-secondary"
          >
            Faturamento mínimo diário (R$)
          </label>
          <div className="flex items-center gap-2">
            <input
              id="dashboard-daily-target"
              name="dashboard-daily-target"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              maxLength={15}
              autoFocus
              value={targetDraft}
              onChange={(e) => {
                setTargetDraft(e.target.value);
                setTargetError('');
              }}
              placeholder="200,00"
              className="flex-1 min-w-0 h-11 bg-surface border border-border rounded-xl px-3 text-base font-bold text-primary tabular-nums focus-visible:outline-none focus-visible:border-action-primary focus-visible:ring-2 focus-visible:ring-action-primary/30"
            />
            <button
              type="submit"
              aria-label="Salvar meta diária"
              className="min-h-[44px] px-3.5 rounded-xl bg-action-primary text-action-primary-text text-xs font-bold inline-flex items-center gap-1 hover:bg-action-primary/85 active:bg-action-primary/75 active:scale-[0.98] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Salvar</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingTarget(false);
                setTargetError('');
              }}
              aria-label="Cancelar edição da meta"
              className="min-h-[44px] min-w-[44px] rounded-xl border border-border bg-surface text-secondary hover:text-primary inline-flex items-center justify-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          {targetError && (
            <p role="alert" className="text-xs font-medium text-loss">
              {targetError}
            </p>
          )}
        </form>
      )}

      {/* Seletor de dias trabalhados (bolinhas S T Q Q S S D) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-secondary">Dias que você roda</span>
          <span className="text-secondary tabular-nums">
            {forecast.totalWorkdaysInMonth}{' '}
            {forecast.totalWorkdaysInMonth === 1 ? 'dia no mês' : 'dias no mês'}
            {forecast.relation === 'current' && (
              <>
                {' • '}
                <strong className="text-primary font-semibold">
                  {forecast.remainingWorkdays}{' '}
                  {forecast.remainingWorkdays === 1 ? 'restante' : 'restantes'}
                </strong>
              </>
            )}
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Dias da semana trabalhados">
          {WORKDAY_OPTIONS.map((opt) => {
            const isSelected = goals.workdays.includes(opt.dayIndex);
            const isLastSelected = isSelected && goals.workdays.length <= 1;
            return (
              <button
                key={opt.dayIndex}
                type="button"
                aria-pressed={isSelected}
                aria-label={`${opt.fullName}${isSelected ? ' (selecionado)' : ''}`}
                disabled={isLastSelected}
                onClick={() => onToggleWorkday(opt.dayIndex)}
                className={[
                  'min-h-[44px] rounded-xl text-xs font-bold flex flex-col items-center justify-center transition-colors duration-150',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary',
                  isSelected
                    ? 'bg-action-primary text-action-primary-text'
                    : 'bg-subtle border border-border text-secondary hover:border-border-strong hover:text-primary',
                  isLastSelected ? 'opacity-90 cursor-default' : '',
                ].join(' ')}
              >
                <span>{opt.letter}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Hero: Projeção Bruta + Projeção de Lucro Líquido (no bolso) + Barra de Progresso */}
      <div className="bg-subtle/60 border border-border rounded-xl p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-secondary">
            {forecast.relation === 'past'
              ? 'Faturamento realizado no mês'
              : 'Projeção de fechamento'}
          </span>
          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-surface border border-border text-secondary tabular-nums">
            {progressRounded}% da meta
          </span>
        </div>

        <p className="text-[30px] leading-[1.1] font-extrabold tracking-tight text-primary tabular-nums">
          {formatBRL(forecast.projectedGross)}
        </p>

        {/* Projeção de Lucro Líquido (no bolso) */}
        {forecast.projectedNet !== null ? (
          <p className="text-sm font-semibold tabular-nums leading-snug">
            <span className="text-secondary font-medium">No bolso (líquido): </span>
            <span
              className={
                forecast.projectedNet > 0
                  ? 'text-profit'
                  : forecast.projectedNet < 0
                    ? 'text-loss'
                    : 'text-primary'
              }
            >
              {forecast.relation === 'past' ? '' : '~'}
              {formatBRL(forecast.projectedNet)}
            </span>
            {marginPercent !== null && (
              <span className="text-xs font-medium text-muted">
                {' '}
                ({marginPercent}% do bruto
                {forecast.netMarginSource === 'history' ? ' • histórico' : ''})
              </span>
            )}
          </p>
        ) : (
          <p className="text-xs text-secondary">
            Lance o 1º dia para estimar quanto sobra líquido no bolso.
          </p>
        )}

        {/* Barra de progresso em 2 camadas (feito + restante estimado) */}
        <div className="pt-1 space-y-1.5">
          <div
            className="h-2.5 w-full rounded-full bg-border/60 overflow-hidden flex"
            role="progressbar"
            aria-label="Progresso em relação à meta do mês"
            aria-valuenow={Math.min(100, progressRounded)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            {actualBarWidth > 0 && (
              <div
                className={`h-full transition-[width] duration-200 ${
                  isTargetMet ? 'bg-profit' : 'bg-action-primary'
                }`}
                style={{ width: `${actualBarWidth}%` }}
              />
            )}
            {remainingBarWidth > 0 && (
              <div
                className={`h-full transition-[width] duration-200 ${
                  isTargetMet ? 'bg-profit/30' : 'bg-action-primary/25'
                }`}
                style={{ width: `${remainingBarWidth}%` }}
              />
            )}
          </div>
          <div className="flex items-center justify-between gap-2 text-xs text-secondary tabular-nums">
            <span>Meta do mês: {formatBRL(forecast.monthlyTarget)}</span>
            {forecast.relation === 'current' && forecast.todayAlreadyLogged && (
              <span className="text-muted">Hoje já contabilizado</span>
            )}
          </div>
        </div>
      </div>

      {/* Quebra em 2 colunas: Já faturado × Restam XX dias */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="bg-subtle/60 border border-border rounded-xl p-3">
          <span className="block text-xs font-medium text-secondary">Já faturado</span>
          <span className="block text-base font-bold text-primary tabular-nums mt-0.5">
            {formatBRL(forecast.actualGross)}
          </span>
          <span className="block text-xs text-muted tabular-nums mt-0.5">
            {forecast.loggedDaysCount}{' '}
            {forecast.loggedDaysCount === 1 ? 'dia lançado' : 'dias lançados'}
          </span>
        </div>

        {forecast.relation !== 'past' ? (
          <div className="bg-subtle/60 border border-border rounded-xl p-3">
            <span className="block text-xs font-medium text-secondary">
              Restam {forecast.remainingWorkdays}{' '}
              {forecast.remainingWorkdays === 1 ? 'dia útil' : 'dias úteis'}
            </span>
            <span className="block text-base font-bold text-primary tabular-nums mt-0.5">
              +{formatBRL(forecast.remainingPotentialGross)}
            </span>
            <span className="block text-xs text-muted tabular-nums mt-0.5">
              {forecast.remainingWorkdays} × {formatBRL(forecast.dailyTarget)}
            </span>
          </div>
        ) : (
          <div className="bg-subtle/60 border border-border rounded-xl p-3">
            <span className="block text-xs font-medium text-secondary">Lucro líquido real</span>
            <span
              className={`block text-base font-bold tabular-nums mt-0.5 ${
                forecast.actualNet > 0
                  ? 'text-profit'
                  : forecast.actualNet < 0
                    ? 'text-loss'
                    : 'text-primary'
              }`}
            >
              {formatBRL(forecast.actualNet)}
            </span>
            <span className="block text-xs text-muted tabular-nums mt-0.5">
              Custos -{formatBRL(forecast.actualCost)}
            </span>
          </div>
        )}
      </div>

      {/* Faixa de Ritmo Necessário para bater a meta */}
      <div
        className={[
          'rounded-xl border px-3.5 py-2.5 text-xs font-semibold leading-snug tabular-nums',
          isTargetMet
            ? 'bg-profit/10 border-profit/25 text-profit'
            : isOnPace
              ? 'bg-subtle border-border text-primary'
              : 'bg-cost/10 border-cost/30 text-cost',
        ].join(' ')}
      >
        {forecast.gapToTarget <= 0 ? (
          <span>
            Meta do mês batida!{' '}
            {forecast.gapToTarget < 0
              ? `+${formatBRL(Math.abs(forecast.gapToTarget))} acima do objetivo.`
              : 'Objetivo alcançado.'}
          </span>
        ) : forecast.requiredPerRemainingDay !== null ? (
          forecast.requiredPerRemainingDay <= forecast.dailyTarget ? (
            <span>
              No ritmo! Precisa de{' '}
              <strong>{formatBRL(forecast.requiredPerRemainingDay)}/dia</strong> nos próximos{' '}
              {forecast.remainingWorkdays}{' '}
              {forecast.remainingWorkdays === 1 ? 'dia útil' : 'dias úteis'}.
            </span>
          ) : (
            <span>
              Para bater {formatBRL(forecast.monthlyTarget)}, precisa de{' '}
              <strong>{formatBRL(forecast.requiredPerRemainingDay)}/dia</strong> nos próximos{' '}
              {forecast.remainingWorkdays}{' '}
              {forecast.remainingWorkdays === 1 ? 'dia útil' : 'dias úteis'}.
            </span>
          )
        ) : (
          <span>
            Faltaram <strong>{formatBRL(forecast.gapToTarget)}</strong> para bater a meta de{' '}
            {formatBRL(forecast.monthlyTarget)}.
          </span>
        )}
      </div>
    </Card>
  );
}
