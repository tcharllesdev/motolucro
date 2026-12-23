import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  LogIn,
  LogOut,
  RefreshCw,
  UploadCloud,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';

export type AuthStatusKind = 'success' | 'warning' | 'error' | 'info';

export interface AuthStatusMessage {
  kind: AuthStatusKind;
  text: string;
}

export interface CloudSyncCardProps {
  isCloudConfigured: boolean;
  userEmail: string | null;
  userId: string | null;
  syncing: boolean;
  hasPendingLocalChanges: boolean;
  pendingCount: number;
  authMode: 'login' | 'signup';
  authEmailInput: string;
  authPasswordInput: string;
  authStatus: AuthStatusMessage | null;
  onAuthEmailChange: (val: string) => void;
  onAuthPasswordChange: (val: string) => void;
  onToggleAuthMode: () => void;
  onSubmitAuth: (e: React.FormEvent) => void;
  onLogout: () => void;
  onPushAll: () => void;
  onPullFromCloud: () => void;
}

const STATUS_STYLES: Record<AuthStatusKind, string> = {
  success: 'bg-subtle border-border-strong text-primary',
  info: 'bg-info/10 border-info/35 text-info',
  warning: 'bg-cost/10 border-cost/35 text-cost',
  error: 'bg-loss/10 border-loss/35 text-loss',
};

export function CloudSyncCard({
  isCloudConfigured,
  userEmail,
  userId,
  syncing,
  hasPendingLocalChanges,
  pendingCount,
  authMode,
  authEmailInput,
  authPasswordInput,
  authStatus,
  onAuthEmailChange,
  onAuthPasswordChange,
  onToggleAuthMode,
  onSubmitAuth,
  onLogout,
  onPushAll,
  onPullFromCloud,
}: CloudSyncCardProps) {
  const isLoggedIn = Boolean(userEmail && userId);

  const badgeText =
    hasPendingLocalChanges && isLoggedIn
      ? `${pendingCount} ${pendingCount === 1 ? 'pendente' : 'pendentes'}`
      : isLoggedIn
        ? 'Salvo na nuvem'
        : 'Só neste aparelho';

  const badgeClass = hasPendingLocalChanges
    ? 'bg-cost/15 border-cost/35 text-cost'
    : isLoggedIn
      ? 'bg-subtle border-border-strong text-primary'
      : 'bg-subtle border-border text-secondary';

  return (
    <Card className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-primary">Conta e nuvem</h2>
          <p className="text-xs text-secondary mt-0.5">
            Entre para guardar seus dados na nuvem e acessar de outro celular.
          </p>
        </div>

        <span
          className={`shrink-0 inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border tabular-nums ${badgeClass}`}
        >
          {hasPendingLocalChanges || !isLoggedIn ? (
            <CloudOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <Cloud className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{badgeText}</span>
        </span>
      </div>

      {!isCloudConfigured && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-cost/10 border border-cost/35 text-xs text-cost flex items-start gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            A nuvem está desativada neste endereço. Seus lançamentos continuam salvos com segurança neste aparelho.
          </span>
        </div>
      )}

      {authStatus && (
        <div
          role={authStatus.kind === 'error' || authStatus.kind === 'warning' ? 'alert' : 'status'}
          aria-live="polite"
          className={`p-3 rounded-xl border text-xs font-medium flex items-start gap-2 ${STATUS_STYLES[authStatus.kind]}`}
        >
          {(authStatus.kind === 'error' || authStatus.kind === 'warning') && (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          {authStatus.kind === 'success' && (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span>{authStatus.text}</span>
        </div>
      )}

      {isLoggedIn ? (
        <div className="space-y-3 bg-subtle border border-border p-3.5 rounded-xl">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-xs text-secondary block">Conectado como</span>
              <span className="text-sm font-bold text-primary block truncate">{userEmail}</span>
            </div>

            <Button type="button" variant="secondary" size="md" onClick={onLogout} className="shrink-0">
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Sair</span>
            </Button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <Button
              type="button"
              variant="primary"
              size="lg"
              disabled={syncing}
              onClick={onPushAll}
              className="flex-1"
            >
              {syncing ? (
                <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <UploadCloud className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{syncing ? 'Sincronizando…' : 'Subir para nuvem'}</span>
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="lg"
              disabled={syncing}
              onClick={onPullFromCloud}
              className="sm:w-auto"
            >
              <span>Atualizar da nuvem</span>
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={onSubmitAuth} className="space-y-3" noValidate>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-primary flex items-center gap-1.5">
              <LogIn className="w-4 h-4 text-secondary" aria-hidden="true" />
              <span>{authMode === 'login' ? 'Entrar na sua conta' : 'Criar nova conta'}</span>
            </h3>

            <button
              type="button"
              onClick={onToggleAuthMode}
              className="min-h-[44px] px-2 -mr-2 text-xs font-semibold text-primary underline decoration-border-strong underline-offset-2 hover:decoration-primary rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
            >
              {authMode === 'login' ? 'Criar conta' : 'Já tenho conta'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="auth-email" className="block text-xs font-semibold text-secondary mb-1.5">
                E-mail
              </label>
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                spellCheck={false}
                maxLength={254}
                required
                placeholder="seuemail@exemplo.com"
                value={authEmailInput}
                onChange={(e) => onAuthEmailChange(e.target.value)}
                className="w-full h-12 bg-subtle border border-border focus-visible:border-action-primary focus-visible:ring-2 focus-visible:ring-action-primary/30 focus-visible:outline-none rounded-xl px-3.5 text-base text-primary placeholder:text-muted"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-semibold text-secondary mb-1.5">
                Senha
              </label>
              <input
                id="auth-password"
                name="password"
                type="password"
                autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                required
                minLength={authMode === 'signup' ? 8 : 6}
                maxLength={128}
                placeholder={authMode === 'signup' ? 'Mínimo 8 caracteres' : 'Sua senha'}
                value={authPasswordInput}
                onChange={(e) => onAuthPasswordChange(e.target.value)}
                className="w-full h-12 bg-subtle border border-border focus-visible:border-action-primary focus-visible:ring-2 focus-visible:ring-action-primary/30 focus-visible:outline-none rounded-xl px-3.5 text-base text-primary placeholder:text-muted"
              />
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            disabled={syncing || !isCloudConfigured}
          >
            {syncing
              ? 'Aguarde…'
              : authMode === 'login'
                ? 'Entrar e sincronizar'
                : 'Criar conta'}
          </Button>
        </form>
      )}
    </Card>
  );
}
