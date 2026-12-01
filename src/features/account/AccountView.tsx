import { ArrowLeft } from 'lucide-react';
import { AppearanceCard, AppearanceCardProps } from './AppearanceCard';
import { BackupCard, BackupCardProps } from './BackupCard';
import { CloudSyncCard, CloudSyncCardProps } from './CloudSyncCard';
import { TelegramLinkCard, TelegramLinkCardProps } from './TelegramLinkCard';

export interface AccountViewProps {
  onBack: () => void;
  cloudProps: CloudSyncCardProps;
  telegramProps: TelegramLinkCardProps;
  appearanceProps: AppearanceCardProps;
  backupProps: BackupCardProps;
}

export function AccountView({
  onBack,
  cloudProps,
  telegramProps,
  appearanceProps,
  backupProps,
}: AccountViewProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-3 -ml-2 rounded-xl inline-flex items-center gap-1.5 text-sm font-semibold text-secondary hover:text-primary hover:bg-subtle transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Voltar</span>
        </button>
        <h1 className="text-base font-bold text-primary">Conta</h1>
      </div>

      <CloudSyncCard {...cloudProps} />
      <TelegramLinkCard {...telegramProps} />
      <AppearanceCard {...appearanceProps} />
      <BackupCard {...backupProps} />
    </div>
  );
}
