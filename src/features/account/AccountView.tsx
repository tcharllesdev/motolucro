import { ArrowLeft, Compass } from 'lucide-react';
import { AppearanceCard, AppearanceCardProps } from './AppearanceCard';
import { BackupCard, BackupCardProps } from './BackupCard';
import { CloudSyncCard, CloudSyncCardProps } from './CloudSyncCard';
import { TelegramLinkCard, TelegramLinkCardProps } from './TelegramLinkCard';

export interface AccountViewProps {
  onBack: () => void;
  onReplayOnboarding: () => void;
  cloudProps: CloudSyncCardProps;
  telegramProps: TelegramLinkCardProps;
  appearanceProps: AppearanceCardProps;
  backupProps: BackupCardProps;
}

export function AccountView({
  onBack,
  onReplayOnboarding,
  cloudProps,
  telegramProps,
  appearanceProps,
  backupProps,
}: AccountViewProps) {
  return (
    <div className="space-y-4 lg:space-y-6">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-3 -ml-2 rounded-xl inline-flex items-center gap-1.5 text-sm font-semibold text-secondary hover:text-primary hover:bg-subtle transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Voltar</span>
          </button>
          <h1 className="text-base lg:text-lg font-bold text-primary">Conta</h1>
        </div>

        <button
          type="button"
          onClick={onReplayOnboarding}
          className="min-h-[44px] px-3 rounded-xl border border-border bg-surface hover:border-border-strong inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:text-primary transition-colors duration-150 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
        >
          <Compass className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
          <span>Rever guia rápido</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
        <div className="lg:col-span-6 space-y-4 lg:space-y-6">
          <CloudSyncCard {...cloudProps} />
          <AppearanceCard {...appearanceProps} />
          <BackupCard {...backupProps} />
        </div>

        <div className="lg:col-span-6">
          <TelegramLinkCard {...telegramProps} />
        </div>
      </div>
    </div>
  );
}
