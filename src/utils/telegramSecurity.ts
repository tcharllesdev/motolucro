export const TELEGRAM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const DEFAULT_TELEGRAM_CODE_LENGTH = 10;
const TELEGRAM_BOT_USERNAME_REGEX = /^[A-Za-z0-9_]{5,32}$/;

/**
 * Gera código alfanumérico de pareamento criptograficamente seguro
 * usando rejection sampling (elimina qualquer viés de módulo).
 */
export function generateTelegramPairingCode(
  length = DEFAULT_TELEGRAM_CODE_LENGTH,
  alphabet = TELEGRAM_CODE_ALPHABET
): string {
  const safeLength = Math.max(8, Math.min(16, Math.floor(length)));
  const alphabetLen = alphabet.length;
  if (alphabetLen < 2 || alphabetLen > 256) {
    throw new Error('Alfabeto inválido para geração de código');
  }

  const maxUnbiased = Math.floor(256 / alphabetLen) * alphabetLen;
  const result: string[] = [];
  const batch = new Uint8Array(Math.max(16, safeLength * 2));

  while (result.length < safeLength) {
    crypto.getRandomValues(batch);
    for (let i = 0; i < batch.length && result.length < safeLength; i += 1) {
      const byte = batch[i];
      if (byte < maxUnbiased) {
        result.push(alphabet[byte % alphabetLen]);
      }
    }
  }

  return result.join('');
}

/**
 * Sanitiza e valida o username do bot Telegram para impedir injeção de caminho/URL.
 */
export function sanitizeTelegramBotUsername(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().replace(/^@+/, '');
  return TELEGRAM_BOT_USERNAME_REGEX.test(cleaned) ? cleaned : '';
}
