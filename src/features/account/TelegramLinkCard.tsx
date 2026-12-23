import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  RefreshCw,
  Send,
  Unlink,
} from 'lucide-react';
import { formatDateBR } from '../../calculations';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { TelegramLink } from '../../types';

export interface TelegramLinkCardProps {
  isCloudConfigured: boolean;
  userEmail: string | null;
  userId: string | null;
  telegramLink: TelegramLink | null;
  telegramLoading: boolean;
  telegramCode: string | null;
  telegramCodeExpiresLabel: string;
  telegramCopied: boolean;
  telegramError: string;
  telegramInfo: string;
  confirmTelegramDisconnect: boolean;
  copiedTelegramExample: string | null;
  telegramBotUsername: string;
  onGenerateCode: () => void;
  onCopyCommand: () => void;
  onCopyExample: (cmd: string) => void;
  onVerifyConnection: () => void;
  onRequestDisconnect: () => void;
  onCancelDisconnect: () => void;
  onConfirmDisconnect: () => void;
}

const TELEGRAM_EXAMPLES = [
  { cmd: '10490 10620 250', desc: 'KM inicial, final e ganhos' },
  { cmd: '10490 10620 =120+85,50', desc: 'Somando vários apps com +' },
  { cmd: 'ontem 10490 10620 200', desc: 'Lançar outro dia' },
  { cmd: '/ultimo', desc: 'Ver último fechamento' },
  { cmd: '/resumo', desc: 'Resumo recente' },
] as const;

export function TelegramLinkCard({
  isCloudConfigured,
  userEmail,
  userId,
  telegramLink,
  telegramLoading,
  telegramCode,
  telegramCodeExpiresLabel,
  telegramCopied,
  telegramError,
  telegramInfo,
  confirmTelegramDisconnect,
  copiedTelegramExample,
  telegramBotUsername,
  onGenerateCode,
  onCopyCommand,
  onCopyExample,
  onVerifyConnection,
  onRequestDisconnect,
  onCancelDisconnect,
  onConfirmDisconnect,
}: TelegramLinkCardProps) {
  const isLoggedIn = Boolean(userEmail && userId);

  return (
    <Card className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <Send className="w-5 h-5 text-info shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="text-base font-bold text-primary">Lançar pelo Telegram</h2>
            <p className="text-xs text-secondary mt-0.5">
              Envie seus ganhos e KM direto no chat, sem precisar abrir o site.
            </p>
          </div>
        </div>

        {isLoggedIn && (
          <span
            className={`shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full border ${
              telegramLink
                ? 'bg-subtle border-border-strong text-primary'
                : 'bg-subtle border-border text-secondary'
            }`}
          >
            {telegramLink ? 'Conectado' : 'Desconectado'}
          </span>
        )}
      </div>

      {telegramError && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-loss/10 border border-loss/35 text-xs font-medium text-loss flex items-start gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{telegramError}</span>
        </div>
      )}

      {telegramInfo && (
        <div
          role="status"
          aria-live="polite"
          className="p-3 rounded-xl bg-info/10 border border-info/35 text-xs font-medium text-info flex items-start gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{telegramInfo}</span>
        </div>
      )}

      {!isLoggedIn ? (
        <div className="bg-subtle border border-border p-3.5 rounded-xl text-xs text-secondary">
          Entre na sua conta acima para conectar o Telegram e lançar seu dia direto pelo chat.
        </div>
      ) : telegramLink ? (
        <div className="space-y-3.5">
          <div className="bg-subtle border border-border p-3.5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <span className="text-xs text-secondary block">Conta vinculada</span>
              <span className="text-sm font-bold text-primary block truncate">
                {telegramLink.telegram_username
                  ? `@${telegramLink.telegram_username}`
                  : telegramLink.telegram_first_name || `ID ${telegramLink.telegram_user_id}`}
              </span>
              <span className="text-xs text-secondary block tabular-nums">
                Conectado em {formatDateBR(telegramLink.linked_at.slice(0, 10))}
              </span>
            </div>

            {confirmTelegramDisconnect ? (
              <div className="flex items-center gap-1.5 bg-loss/10 border border-loss/35 px-2.5 py-1.5 rounded-xl self-start sm:self-center">
                <span className="text-xs font-semibold text-loss px-1">Desconectar?</span>
                <button
                  type="button"
                  disabled={telegramLoading}
                  onClick={onConfirmDisconnect}
                  className="min-h-[44px] px-3 rounded-lg bg-loss text-white dark:text-[#111315] text-xs font-bold disabled:opacity-60 hover:brightness-110 transition-[filter] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
                >
                  {telegramLoading ? 'Saindo…' : 'Confirmar'}
                </button>
                <button
                  type="button"
                  disabled={telegramLoading}
                  onClick={onCancelDisconnect}
                  className="min-h-[44px] px-2.5 rounded-lg text-xs font-semibold text-secondary hover:text-primary hover:bg-surface transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="md"
                disabled={telegramLoading}
                onClick={onRequestDisconnect}
                className="shrink-0"
              >
                <Unlink className="w-4 h-4" aria-hidden="true" />
                <span>Desconectar</span>
              </Button>
            )}
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-primary block">
              Exemplos para mandar no chat:
            </span>
            <div className="space-y-2">
              {TELEGRAM_EXAMPLES.map((item) => {
                const isCopied = copiedTelegramExample === item.cmd;
                return (
                  <div
                    key={item.cmd}
                    className="flex items-center justify-between gap-2 bg-subtle border border-border rounded-xl px-3 py-2"
                  >
                    <div className="min-w-0">
                      <code
                        translate="no"
                        className="text-xs font-mono font-semibold text-primary block truncate tabular-nums"
                      >
                        {item.cmd}
                      </code>
                      <span className="text-xs text-secondary block">{item.desc}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onCopyExample(item.cmd)}
                      aria-label={`Copiar exemplo ${item.cmd}`}
                      className="min-h-[44px] px-3 rounded-lg bg-surface border border-border hover:border-border-strong inline-flex items-center gap-1.5 text-xs font-semibold text-primary shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-4 h-4 text-primary" aria-hidden="true" />
                          <span className="text-primary font-bold" aria-live="polite">
                            Copiado!
                          </span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4 text-secondary" aria-hidden="true" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-subtle border border-border p-3.5 rounded-xl space-y-3.5">
          {!telegramCode ? (
            <div className="space-y-3">
              <p className="text-xs text-secondary leading-relaxed">
                Gere um código rápido e envie no chat do bot no Telegram para ligar esta conta.
              </p>
              <Button
                type="button"
                variant="primary"
                size="lg"
                fullWidth
                disabled={telegramLoading || !isCloudConfigured}
                onClick={onGenerateCode}
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>{telegramLoading ? 'Gerando código…' : 'Gerar código de conexão'}</span>
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-secondary block">
                  Envie este comando no chat do bot:
                </span>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-surface border border-border rounded-xl p-3">
                  <code
                    translate="no"
                    className="font-mono text-base font-bold text-primary tracking-wide select-all break-all tabular-nums"
                  >
                    /vincular {telegramCode}
                  </code>
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    onClick={onCopyCommand}
                    className="shrink-0"
                  >
                    {telegramCopied ? (
                      <>
                        <Check className="w-4 h-4 text-primary" aria-hidden="true" />
                        <span className="text-primary font-bold" aria-live="polite">
                          Copiado!
                        </span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 text-secondary" aria-hidden="true" />
                        <span>Copiar comando</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>

              <p className="text-xs font-medium text-cost tabular-nums">
                Expira em 10 minutos
                {telegramCodeExpiresLabel ? ` (até ${telegramCodeExpiresLabel})` : ''}.
              </p>

              <div className="flex flex-col sm:flex-row flex-wrap gap-2 pt-1">
                {telegramBotUsername && (
                  <a
                    href={`https://t.me/${telegramBotUsername}?start=${encodeURIComponent(telegramCode)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[48px] px-4 rounded-xl bg-info text-white dark:text-[#111315] font-bold text-sm inline-flex items-center justify-center gap-2 hover:brightness-105 transition-[filter] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
                  >
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    <span>Abrir no Telegram</span>
                  </a>
                )}

                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  disabled={telegramLoading}
                  onClick={onVerifyConnection}
                  className="flex-1"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${telegramLoading ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{telegramLoading ? 'Verificando…' : 'Verificar conexão'}</span>
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  disabled={telegramLoading}
                  onClick={onGenerateCode}
                >
                  <span>Gerar novo código</span>
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
