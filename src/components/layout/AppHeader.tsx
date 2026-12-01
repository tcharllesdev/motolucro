import { Bike, Moon, RefreshCw, Sun, User } from 'lucide-react';
import { formatBRL } from '../../calculations';
import { ResolvedTheme } from '../../hooks/useTheme';
import { SyncBanner } from './SyncBanner';

export interface AppHeaderProps {
  totalFixedCostPerKm: number;
  resolvedTheme: ResolvedTheme;
  onToggleTheme: () => void;
  onOpenMotoCosts: () => void;
  onOpenAccount: () => void;
  isAccountOpen: boolean;
  userEmail: string | null;
  userId: string | null;
  syncing: boolean;
  hasPendingLocalChanges: boolean;
  pendingCount: number;
  onSyncNow: () => void;
}

export function AppHeader({
  totalFixedCostPerKm,
  resolvedTheme,
  onToggleTheme,
  onOpenMotoCosts,
  onOpenAccount,
  isAccountOpen,
  userEmail,
  userId,
  syncing,
  hasPendingLocalChanges,
  pendingCount,
  onSyncNow,
}: AppHeaderProps) {
  const isLoggedIn = Boolean(userEmail && userId);
  const showSyncBanner = isLoggedIn && hasPendingLocalChanges && !syncing;

  const accountActionText = isAccountOpen ? 'Fechar Conta' : 'Abrir Conta';
  const accountAriaLabel = syncing
    ? `Sincronizando com a nuvem. ${accountActionText}`
    : hasPendingLocalChanges
      ? isLoggedIn
        ? `${pendingCount} ${pendingCount === 1 ? 'alteração falta subir' : 'alterações faltam subir'}. ${accountActionText}`
        : `Dados salvos apenas neste aparelho. ${accountActionText}`
      : isLoggedIn
        ? `Salvo na nuvem. ${accountActionText}`
        : accountActionText;

  const statusDotClass = hasPendingLocalChanges
    ? 'bg-cost'
    : isLoggedIn
      ? 'bg-profit'
      : null;

  return (
    <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur border-b border-border">
      <div className="max-w-xl mx-auto px-3 sm:px-4 h-14 flex items-center justify-between gap-1.5 sm:gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <div className="w-7 h-7 sm:w-8 sm:h-8 shrink-0 rounded-lg bg-profit/15 border border-profit/30 flex items-center justify-center text-profit">
            <Bike className="w-4 h-4" aria-hidden="true" />
          </div>
          <span
            translate="no"
            className="font-extrabold text-[15px] sm:text-base tracking-tight text-primary shrink-0"
          >
            MotoLucro
          </span>

          <button
            type="button"
            onClick={onOpenMotoCosts}
            aria-label={`Seu custo fixo é ${formatBRL(totalFixedCostPerKm)} por km. Abrir custos da moto`}
            className="min-h-[44px] inline-flex items-center px-0.5 sm:px-1 -mx-0.5 sm:-mx-1 group focus-visible:outline-none min-w-0"
          >
            <span className="inline-flex items-center px-2 sm:px-2.5 py-1 rounded-full bg-subtle border border-border group-hover:border-border-strong group-focus-visible:ring-2 group-focus-visible:ring-action-primary text-xs font-semibold text-profit tabular-nums whitespace-nowrap transition-colors duration-150">
              {formatBRL(totalFixedCostPerKm)}/km
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              resolvedTheme === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'
            }
            title={resolvedTheme === 'dark' ? 'Tema claro' : 'Tema escuro'}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-secondary hover:text-primary hover:bg-subtle transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Moon className="w-5 h-5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenAccount}
            aria-label={accountAriaLabel}
            aria-current={isAccountOpen ? 'page' : undefined}
            className={[
              'min-h-[44px] px-2.5 sm:px-3 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5',
              'transition-[background-color,border-color,color] duration-150',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary',
              isAccountOpen
                ? 'bg-subtle border-border-strong text-primary shadow-sm'
                : 'bg-subtle border-border hover:border-border-strong text-primary',
            ].join(' ')}
          >
            {syncing ? (
              <RefreshCw className="w-4 h-4 animate-spin text-info shrink-0" aria-hidden="true" />
            ) : (
              <User
                className={`w-4 h-4 shrink-0 ${isAccountOpen ? 'text-primary' : 'text-secondary'}`}
                aria-hidden="true"
              />
            )}
            <span>Conta</span>
            {!syncing && statusDotClass && (
              <span
                aria-hidden="true"
                className={`w-2 h-2 rounded-full shrink-0 ${statusDotClass}`}
              />
            )}
          </button>
        </div>
      </div>

      {showSyncBanner && (
        <SyncBanner pendingCount={pendingCount} onSyncNow={onSyncNow} />
      )}
    </header>
  );
}
