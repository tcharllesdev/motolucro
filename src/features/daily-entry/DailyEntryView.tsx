import React from 'react';
import { Sparkles } from 'lucide-react';
import { DayMetrics } from '../../calculations';
import { BikeSettings, DailyLog, MaintenanceItem, UnexpectedExpense } from '../../types';
import { DailyEntryCard } from './DailyEntryCard';
import { RecentDaysList } from './RecentDaysList';

export interface DailyEntryViewProps {
  showDemoBanner: boolean;
  onClearDemoData: () => void;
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
  sortedDailyLogs: DailyLog[];
  settings: BikeSettings;
  maintenanceItems: MaintenanceItem[];
  unexpectedExpenses: UnexpectedExpense[];
  onEditLog: (log: DailyLog) => void;
  onViewAllHistory: () => void;
}

export function DailyEntryView({
  showDemoBanner,
  onClearDemoData,
  sortedDailyLogs,
  settings,
  maintenanceItems,
  unexpectedExpenses,
  onEditLog,
  onViewAllHistory,
  ...cardProps
}: DailyEntryViewProps) {
  return (
    <div className="space-y-4 lg:space-y-6">
      {showDemoBanner && (
        <div
          role="status"
          className="bg-surface border border-border rounded-2xl px-3.5 lg:px-5 py-2 flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-cost shrink-0" aria-hidden="true" />
            <span className="text-xs sm:text-sm font-medium text-secondary">
              Dados de exemplo para você testar o app.
            </span>
          </div>
          <button
            type="button"
            onClick={onClearDemoData}
            className="min-h-[44px] px-3 rounded-xl bg-subtle border border-border hover:border-border-strong text-xs font-bold text-primary shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
          >
            Começar zerado
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
        <div className="lg:col-span-7">
          <DailyEntryCard {...cardProps} />
        </div>

        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <RecentDaysList
            logs={sortedDailyLogs}
            totalCount={sortedDailyLogs.length}
            settings={settings}
            maintenanceItems={maintenanceItems}
            unexpectedExpenses={unexpectedExpenses}
            onEditLog={onEditLog}
            onViewAllHistory={onViewAllHistory}
          />
        </div>
      </div>
    </div>
  );
}
