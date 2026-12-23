import React from 'react';
import { AlertTriangle, Calendar, ChevronDown, Clock, Minus, Plus } from 'lucide-react';
import { DayMetrics } from '../../calculations';
import { DateInput } from '../../components/DateInput';
import { EarningsInput } from '../../components/EarningsInput';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { formatDateChipLabel, formatDateShort } from '../../utils/uiHelpers';
import { ProfitPreviewStrip } from './ProfitPreviewStrip';

export interface DailyEntryCardProps {
  todayStr: string;
  logDate: string;
  onDateChange: (nextDate: string) => void;
  earnings: string;
  onEarningsChange: (nextValue: string) => void;
  kmStart: string;
  onKmStartChange: (nextValue: string) => void;
  kmEnd: string;
  onKmEndChange: (nextValue: string) => void;
  latestKmEnd: number;
  highlightKmInherited: boolean;
  startTime: string;
  onStartTimeChange: (nextValue: string) => void;
  endTime: string;
  onEndTimeChange: (nextValue: string) => void;
  showTimes: boolean;
  onToggleTimes: () => void;
  onSetStartNow: () => void;
  onSetEndNow: () => void;
  isEditing: boolean;
  editingLogId: string | null;
  liveMetrics: DayMetrics;
  hasActivePreviewInput: boolean;
  unexpectedOnFormDate: number;
  formError: string;
  onSubmit: (e: React.FormEvent) => void;
  onCancelEdit: () => void;
}

export function DailyEntryCard({
  todayStr,
  logDate,
  onDateChange,
  earnings,
  onEarningsChange,
  kmStart,
  onKmStartChange,
  kmEnd,
  onKmEndChange,
  latestKmEnd,
  highlightKmInherited,
  startTime,
  onStartTimeChange,
  endTime,
  onEndTimeChange,
  showTimes,
  onToggleTimes,
  onSetStartNow,
  onSetEndNow,
  isEditing,
  editingLogId,
  liveMetrics,
  hasActivePreviewInput,
  unexpectedOnFormDate,
  formError,
  onSubmit,
  onCancelEdit,
}: DailyEntryCardProps) {
  const dateChipText = formatDateChipLabel(logDate, todayStr);
  const showUseLatestKm = latestKmEnd > 0 && kmStart.trim() !== String(latestKmEnd);

  return (
    <Card variant={isEditing ? 'editing' : 'default'}>
      {/* Cabeçalho do card: título + chip editável de data alinhados verticalmente */}
      <div className="mb-3.5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-base font-bold text-primary leading-tight min-w-0">
            Fechamento do dia
          </h1>

          {/* Chip compacto editável de data usando DateInput nativo */}
          <div className="relative group inline-flex items-center min-h-[44px] shrink-0">
            <div
              aria-hidden="true"
              className="pointer-events-none inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-subtle border border-border group-hover:border-border-strong group-focus-within:ring-2 group-focus-within:ring-action-primary text-xs sm:text-sm font-semibold text-primary tabular-nums transition-[border-color,box-shadow] duration-150"
            >
              <Calendar className="w-4 h-4 text-secondary shrink-0" />
              <span className="whitespace-nowrap">{dateChipText}</span>
              <ChevronDown className="w-3.5 h-3.5 text-secondary shrink-0" />
            </div>
            <DateInput
              id="log-date"
              name="log-date"
              required
              value={logDate}
              aria-label={`Data do fechamento: ${dateChipText}`}
              onChange={(e) => onDateChange(e.target.value)}
              className="absolute inset-0 w-full h-full opacity-0 text-base cursor-pointer focus-visible:opacity-100 focus-visible:w-auto focus-visible:min-w-[156px] focus-visible:right-0 focus-visible:left-auto focus-visible:bg-subtle focus-visible:text-primary focus-visible:rounded-xl focus-visible:px-2.5 focus-visible:ring-2 focus-visible:ring-action-primary focus-visible:outline-none"
            />
          </div>
        </div>

        {isEditing && (
          <div className="mt-1.5">
            <span className="inline-flex text-xs font-bold px-2.5 py-0.5 rounded-full bg-cost/15 text-cost border border-cost/40 tabular-nums">
              Editando {formatDateShort(logDate)}
            </span>
          </div>
        )}
      </div>

      <form onSubmit={onSubmit} className="space-y-3.5" noValidate>
        {/* Campo #1: Ganhos (protagonista) */}
        <div data-onboarding-target="daily-earnings">
          <label
            htmlFor="log-earnings"
            className="block text-sm font-semibold text-primary mb-1.5"
          >
            Quanto você ganhou? (R$)
          </label>
          <EarningsInput
            id="log-earnings"
            name="log-earnings"
            variant="default"
            required
            placeholder="Ex.: 210,50 ou 120+85"
            value={earnings}
            resetKey={`${editingLogId ?? 'new'}:${logDate}`}
            onChange={onEarningsChange}
          />
        </div>

        {/* Campo #2: KM inicial e KM final lado a lado */}
        <div data-onboarding-target="daily-km" className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="log-km-start"
              className="block text-xs font-semibold text-secondary mb-1.5"
            >
              KM inicial
            </label>
            <input
              id="log-km-start"
              name="log-km-start"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              maxLength={15}
              required
              placeholder="Ex.: 42150"
              value={kmStart}
              onChange={(e) => onKmStartChange(e.target.value)}
              className={[
                'w-full h-12 bg-subtle border rounded-xl px-3.5 text-base font-semibold text-primary placeholder:text-muted tabular-nums',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary/30 focus-visible:border-action-primary',
                'transition-[border-color,box-shadow] duration-200',
                highlightKmInherited
                  ? 'border-action-primary ring-2 ring-action-primary/25'
                  : 'border-border',
              ].join(' ')}
            />
            {showUseLatestKm && (
              <button
                type="button"
                onClick={() => onKmStartChange(String(latestKmEnd))}
                className="mt-1 min-h-[44px] w-full px-2.5 rounded-lg text-xs font-semibold text-primary underline decoration-border-strong underline-offset-2 hover:bg-subtle hover:decoration-primary text-left tabular-nums transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
              >
                Usar último: {latestKmEnd.toLocaleString('pt-BR')} km
              </button>
            )}
          </div>

          <div>
            <label
              htmlFor="log-km-end"
              className="block text-xs font-semibold text-secondary mb-1.5"
            >
              KM final
            </label>
            <input
              id="log-km-end"
              name="log-km-end"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              maxLength={15}
              required
              placeholder="Ex.: 42262"
              value={kmEnd}
              onChange={(e) => onKmEndChange(e.target.value)}
              className="w-full h-12 bg-subtle border border-border focus-visible:border-action-primary focus-visible:ring-2 focus-visible:ring-action-primary/30 focus-visible:outline-none rounded-xl px-3.5 text-base font-semibold text-primary placeholder:text-muted tabular-nums transition-[border-color,box-shadow] duration-150"
            />
          </div>
        </div>

        {/* Horários opcionais (recolhidos por padrão) */}
        <div>
          <button
            type="button"
            aria-expanded={showTimes}
            aria-controls="optional-times-panel"
            onClick={onToggleTimes}
            className="min-h-[44px] w-full flex items-center justify-between px-3 rounded-xl text-sm font-medium text-secondary hover:text-primary hover:bg-subtle transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
          >
            <span className="flex items-center gap-2">
              {showTimes ? (
                <Minus className="w-4 h-4 text-secondary" aria-hidden="true" />
              ) : (
                <Plus className="w-4 h-4 text-secondary" aria-hidden="true" />
              )}
              <span>
                {showTimes ? 'Ocultar horários' : 'Informar horários (opcional)'}
              </span>
            </span>
            {!showTimes && (startTime || endTime) && (
              <span className="text-xs font-semibold text-primary tabular-nums">
                {startTime || '--:--'} – {endTime || '--:--'}
              </span>
            )}
          </button>

          {showTimes && (
            <div
              id="optional-times-panel"
              className="mt-2 grid grid-cols-2 gap-3 animate-fade-soft"
            >
              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <label
                    htmlFor="log-start-time"
                    className="text-xs font-medium text-secondary flex items-center gap-1"
                  >
                    <Clock className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                    Início
                  </label>
                  <button
                    type="button"
                    onClick={onSetStartNow}
                    className="min-h-[44px] min-w-[44px] -my-2 px-2 text-xs font-semibold text-primary underline decoration-border-strong underline-offset-2 hover:decoration-primary rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
                  >
                    Agora
                  </button>
                </div>
                <input
                  id="log-start-time"
                  name="log-start-time"
                  type="time"
                  value={startTime}
                  onChange={(e) => onStartTimeChange(e.target.value)}
                  className="w-full h-12 bg-subtle border border-border focus-visible:border-action-primary focus-visible:ring-2 focus-visible:ring-action-primary/30 focus-visible:outline-none rounded-xl px-3 text-base text-primary tabular-nums"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <label
                    htmlFor="log-end-time"
                    className="text-xs font-medium text-secondary flex items-center gap-1"
                  >
                    <Clock className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                    Fim
                  </label>
                  <button
                    type="button"
                    onClick={onSetEndNow}
                    className="min-h-[44px] min-w-[44px] -my-2 px-2 text-xs font-semibold text-primary underline decoration-border-strong underline-offset-2 hover:decoration-primary rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
                  >
                    Agora
                  </button>
                </div>
                <input
                  id="log-end-time"
                  name="log-end-time"
                  type="time"
                  value={endTime}
                  onChange={(e) => onEndTimeChange(e.target.value)}
                  className="w-full h-12 bg-subtle border border-border focus-visible:border-action-primary focus-visible:ring-2 focus-visible:ring-action-primary/30 focus-visible:outline-none rounded-xl px-3 text-base text-primary tabular-nums"
                />
              </div>
            </div>
          )}
        </div>

        {/* Faixa de resultado hierárquica */}
        <ProfitPreviewStrip
          metrics={liveMetrics}
          hasActiveInput={hasActivePreviewInput}
          unexpectedOnFormDate={unexpectedOnFormDate}
        />

        {/* Erro de validação inline */}
        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2 text-loss text-xs font-medium bg-loss/10 border border-loss/35 px-3.5 py-2.5 rounded-xl"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}

        {/* CTA principal */}
        <div className="flex flex-col sm:flex-row gap-2.5 pt-0.5">
          <Button
            type="submit"
            variant={isEditing ? 'cost' : 'primary'}
            size="lg"
            fullWidth
          >
            {isEditing ? 'Salvar alterações' : 'Salvar fechamento'}
          </Button>

          {isEditing && (
            <Button
              type="button"
              variant="secondary"
              size="lg"
              onClick={onCancelEdit}
              className="sm:w-auto shrink-0"
            >
              Cancelar
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}
