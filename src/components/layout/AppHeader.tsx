import { Bike, Moon, RefreshCw, Sun, User } from 'lucide-react';
import { formatBRL } from '../../calculations';
import { ResolvedTheme } from '../../hooks/useTheme';
import { MAIN_NAV_ITEMS, MainTabType } from './BottomNav';
import { SyncBanner } from './SyncBanner';

export interface AppHeaderProps {
  activeTab: MainTabType | null;
  onSelectTab: (tab: MainTabType) => void;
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
  activeTab,
  onSelectTab,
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
      <div className="max-w-xl lg:max-w-6xl mx-auto px-3 sm:px-4 lg:px-6 h-14 lg:h-16 flex items-center justify-between gap-1.5 sm:gap-2 lg:gap-4">
        <div className="flex items-center gap-1.5 sm:gap-2 lg:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onSelectTab('lancar')}
            className="min-h-[44px] inline-flex items-center gap-1.5 sm:gap-2 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary shrink-0"
          >
            <div className="w-7 h-7 sm:w-8 sm:h-8 shrink-0 rounded-lg bg-profit/15 border border-profit/30 flex items-center justify-center text-profit">
              <Bike className="w-4 h-4" aria-hidden="true" />
            </div>
            <span
              translate="no"
              className="font-extrabold text-[15px] sm:text-base tracking-tight text-primary shrink-0"
            >
              MotoLucro
            </span>
          </button>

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

        {/* Navegação Desktop centralizada no Header */}
        <nav
          aria-label="Navegação principal"
          className="hidden lg:flex items-center gap-1 bg-subtle/80 border border-border rounded-xl p-1"
        >
          {MAIN_NAV_ITEMS.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                data-onboarding-target={id === 'painel' ? 'nav-painel' : undefined}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectTab(id)}
                className={[
                  'h-9 px-3.5 rounded-lg inline-flex items-center gap-2 text-sm font-semibold',
                  'transition-[background-color,color,border-color,box-shadow] duration-150',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary',
                  isActive
                    ? 'bg-surface text-profit shadow-sm border border-border/80'
                    : 'text-secondary hover:text-primary hover:bg-surface/50 border border-transparent',
                ].join(' ')}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1 lg:gap-2 shrink-0">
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
