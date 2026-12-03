import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import {
  computeDaySummaryMetrics,
  escapeHtml,
  formatBRL,
  formatDateWithWeekdayBR,
  getSaoPauloTodayStr,
  MAX_MESSAGE_LENGTH,
  parseDailyLogMessage,
  parseTelegramCommand,
  parseTimeToken,
  type BikeSettingsRow,
  type MaintenanceItemRow,
} from './parser.ts';

export interface TelegramUser {
  id: number;
  is_bot?: boolean;
  first_name?: string;
  username?: string;
}

export interface TelegramChat {
  id: number;
  type: string;
}

export interface TelegramMessage {
  message_id: number;
  from?: TelegramUser;
  chat: TelegramChat;
  text?: string;
}

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
}

interface TelegramLinkRow {
  user_id: string;
  telegram_user_id: number;
  telegram_chat_id: number;
  telegram_username: string | null;
  telegram_first_name: string | null;
}

interface RedeemCodeRpcRow {
  status: string;
  linked_user_id: string | null;
}

const DEFAULT_BIKE_SETTINGS: BikeSettingsRow = {
  fuel_consumption_km_l: 30,
  fuel_price_per_liter: 5.89,
};

export const MAX_PAYLOAD_BYTES = 65_536;
export const MAX_SECRET_HEADER_LENGTH = 512;
export const TELEGRAM_API_TIMEOUT_MS = 10_000;
export const LINK_CODE_REGEX = /^[A-Z0-9]{8,16}$/;

export function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'x-content-type-options': 'nosniff',
      'cache-control': 'no-store',
    },
  });
}

export async function timingSafeEqual(a: string, b: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(a)),
    crypto.subtle.digest('SHA-256', encoder.encode(b)),
  ]);
  const bytesA = new Uint8Array(hashA);
  const bytesB = new Uint8Array(hashB);
  let diff = bytesA.length ^ bytesB.length;
  for (let i = 0; i < bytesA.length; i += 1) {
    diff |= bytesA[i] ^ bytesB[i];
  }
  return diff === 0;
}

export function redactSecrets(message: string, secrets: string[]): string {
  let output = message;
  for (const secret of secrets) {
    if (secret && secret.length >= 8) {
      output = output.split(secret).join('[REDACTED]');
    }
  }
  return output;
}

export function normalizeStoredTime(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const direct = parseTimeToken(trimmed);
  if (direct) return direct;
  // Suporta legado HH:MM:SS do Postgres/navegadores antigos
  const hmsMatch = trimmed.match(/^([01]?\d|2[0-3]):([0-5]\d):[0-5]\d$/);
  if (hmsMatch) {
    return `${hmsMatch[1].padStart(2, '0')}:${hmsMatch[2]}`;
  }
  return null;
}

export function extractSafeErrorSummary(err: unknown, secrets: string[]): string {
  if (err instanceof Error) {
    return redactSecrets(err.message, secrets);
  }
  if (typeof err === 'object' && err !== null) {
    const rec = err as Record<string, unknown>;
    const code = typeof rec.code === 'string' && rec.code ? rec.code : null;
    const msg = typeof rec.message === 'string' && rec.message ? rec.message : null;
    if (code && msg) {
      return redactSecrets(`[${code}] ${msg}`, secrets);
    }
    if (code) return redactSecrets(code, secrets);
    if (msg) return redactSecrets(msg, secrets);
  }
  return redactSecrets(String(err ?? 'unknown_error'), secrets);
}

export type ReadBodyResult =
  | { ok: true; data: unknown }
  | { ok: false; status: 400 | 413; error: string };

export async function readLimitedJsonBody(req: Request, maxBytes: number): Promise<ReadBodyResult> {
  const contentLengthHeader = req.headers.get('content-length');
  if (contentLengthHeader !== null) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      return { ok: false, status: 413, error: 'Payload too large' };
    }
  }

  if (!req.body) {
    return { ok: false, status: 400, error: 'Invalid JSON' };
  }

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        return { ok: false, status: 413, error: 'Payload too large' };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400, error: 'Invalid request body' };
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // stream já encerrado ou cancelado
    }
  }

  if (totalBytes === 0) {
    return { ok: false, status: 400, error: 'Invalid JSON' };
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const rawText = new TextDecoder('utf-8', { fatal: true }).decode(combined);
    const parsed: unknown = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, status: 400, error: 'Invalid JSON' };
    }
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, status: 400, error: 'Invalid JSON' };
  }
}

function formatKmNumber(value: number): string {
  const safeVal = Number.isFinite(value) ? value : 0;
  return safeVal.toLocaleString('pt-BR', {
    minimumFractionDigits: Number.isInteger(safeVal) ? 0 : 1,
    maximumFractionDigits: 2,
  });
}

export async function sendTelegramMessage(
  botToken: string,
  chatId: number,
  htmlText: string
): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: AbortSignal.timeout(TELEGRAM_API_TIMEOUT_MS),
      body: JSON.stringify({
        chat_id: chatId,
        text: htmlText,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    });
  } catch (err) {
    const safeMsg = err instanceof Error ? redactSecrets(err.message, [botToken]) : 'network_error';
    throw new Error(`Telegram sendMessage falhou na rede: ${safeMsg}`);
  }

  if (!res.ok) {
    throw new Error(`Telegram sendMessage falhou (HTTP ${res.status})`);
  }
}

function buildHelpMessage(): string {
  return [
    '<b>MotoLucro no Telegram</b> 🏍️',
    '',
    'Envie seus lançamentos direto por aqui no formato:',
    '<code>KM_INICIAL KM_FINAL VALOR</code>',
    '',
    '<b>Exemplos práticos:</b>',
    '• <code>10490 10620 250</code>',
    '• <code>10490 10620 250,50</code>',
    '• <code>10490 10620 =120+85,50</code> (soma estilo Excel)',
    '• <code>ontem 10490 10620 250</code>',
    '• <code>18/11 10490 10620 250 09:40 18:20</code>',
    '• <code>km inicial: 10490, km final: 10620, valor: 250</code>',
    '',
    '<b>Comandos disponíveis:</b>',
    '/ultimo — Mostra o último dia registrado',
    '/resumo — Resumo do mês atual',
    '/ajuda — Ver estes exemplos',
    '/desvincular — Desconectar sua conta',
  ].join('\n');
}

function buildPairingInstructionsMessage(): string {
  return [
    'Sua conta MotoLucro ainda não está vinculada a este Telegram.',
    '',
    'Para conectar:',
    '1. Abra o <b>MotoLucro</b> e vá em <b>Minha Conta</b>.',
    '2. No card <b>Bot no Telegram</b>, clique em <b>Gerar Código de Vínculo</b>.',
    '3. Envie aqui: <code>/vincular SEUCODIGO</code>',
  ].join('\n');
}

async function fetchUserCostContext(
  supabase: SupabaseClient,
  userId: string
): Promise<{
  settings: BikeSettingsRow;
  hasSavedSettings: boolean;
  bikeName: string;
  maintenanceItems: MaintenanceItemRow[];
}> {
  const [settingsRes, maintRes] = await Promise.all([
    supabase
      .from('bike_settings')
      .select('bike_name, fuel_consumption_km_l, fuel_price_per_liter')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase
      .from('maintenance_items')
      .select('cost, duration_km')
      .eq('user_id', userId),
  ]);

  if (settingsRes.error) throw settingsRes.error;
  if (maintRes.error) throw maintRes.error;

  const hasSavedSettings = Boolean(settingsRes.data);
  const settings: BikeSettingsRow = settingsRes.data
    ? {
        fuel_consumption_km_l: Number(settingsRes.data.fuel_consumption_km_l),
        fuel_price_per_liter: Number(settingsRes.data.fuel_price_per_liter),
      }
    : DEFAULT_BIKE_SETTINGS;

  const bikeName =
    typeof settingsRes.data?.bike_name === 'string' && settingsRes.data.bike_name.trim()
      ? settingsRes.data.bike_name.trim()
      : 'Minha Moto';

  const maintenanceItems: MaintenanceItemRow[] = (maintRes.data ?? []).map(
    (m: Record<string, unknown>) => ({
      cost: Number(m.cost),
      duration_km: Number(m.duration_km),
    })
  );

  return { settings, hasSavedSettings, bikeName, maintenanceItems };
}

async function fetchUnexpectedSumForDate(
  supabase: SupabaseClient,
  userId: string,
  logDate: string
): Promise<number> {
  const { data, error } = await supabase
    .from('unexpected_expenses')
    .select('amount')
    .eq('user_id', userId)
    .eq('expense_date', logDate);

  if (error) throw error;
  return (data ?? []).reduce(
    (sum: number, row: Record<string, unknown>) => sum + (Number(row.amount) || 0),
    0
  );
}

export interface WebhookHandlerDeps {
  getEnv: (key: string) => string | undefined;
  createSupabaseClient: (url: string, serviceRoleKey: string) => SupabaseClient;
  sendMessage?: (botToken: string, chatId: number, htmlText: string) => Promise<void>;
  logError?: (...args: unknown[]) => void;
  now?: () => Date;
}

export function createTelegramWebhookHandler(
  deps: WebhookHandlerDeps
): (req: Request) => Promise<Response> {
  const sendMessage = deps.sendMessage ?? sendTelegramMessage;
  const logError = deps.logError ?? console.error;
  const getNow = deps.now ?? (() => new Date());

  return async (req: Request): Promise<Response> => {
    if (req.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed' }, 405);
    }

    const webhookSecret = deps.getEnv('TELEGRAM_WEBHOOK_SECRET') ?? '';
    const botToken = deps.getEnv('TELEGRAM_BOT_TOKEN') ?? '';
    const supabaseUrl = deps.getEnv('SUPABASE_URL') ?? '';
    const serviceRoleKey = deps.getEnv('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    // Fail-closed: recusa tráfego se segredos obrigatórios não estiverem configurados
    if (!webhookSecret || !botToken || !supabaseUrl || !serviceRoleKey) {
      logError('Missing required environment variables in telegram-webhook');
      return jsonResponse({ error: 'Server misconfigured' }, 500);
    }

    const receivedSecret = req.headers.get('x-telegram-bot-api-secret-token') ?? '';
    if (
      !receivedSecret ||
      receivedSecret.length > MAX_SECRET_HEADER_LENGTH ||
      !(await timingSafeEqual(receivedSecret, webhookSecret))
    ) {
      return jsonResponse({ error: 'Unauthorized' }, 401);
    }

    const bodyResult = await readLimitedJsonBody(req, MAX_PAYLOAD_BYTES);
    if (!bodyResult.ok) {
      return jsonResponse({ error: bodyResult.error }, bodyResult.status);
    }

    const update = bodyResult.data as Partial<TelegramUpdate>;
    if (
      typeof update?.update_id !== 'number' ||
      !Number.isSafeInteger(update.update_id) ||
      update.update_id <= 0
    ) {
      return jsonResponse({ ok: true, ignored: true });
    }

    const updateId = update.update_id;
    const supabase = deps.createSupabaseClient(supabaseUrl, serviceRoleKey);

    // Deduplicação idempotente de retries do Telegram
    const { error: dedupErr } = await supabase
      .from('telegram_processed_updates')
      .insert({ update_id: updateId });

    if (dedupErr) {
      if (dedupErr.code === '23505') {
        return jsonResponse({ ok: true, deduplicated: true });
      }
      logError('Failed to record processed update_id:', dedupErr.code ?? 'db_error');
      return jsonResponse({ error: 'Internal error' }, 500);
    }

    try {
      const message = update.message;
      if (!message || !message.chat) {
        return jsonResponse({ ok: true, ignored: 'no_message' });
      }

      if (message.chat.type !== 'private') {
        return jsonResponse({ ok: true, ignored: 'non_private_chat' });
      }

      if (message.from?.is_bot) {
        return jsonResponse({ ok: true, ignored: 'bot_sender' });
      }

      const chatId = message.chat.id;
      const telegramUserId = message.from?.id;
      if (
        typeof telegramUserId !== 'number' ||
        !Number.isSafeInteger(telegramUserId) ||
        telegramUserId <= 0 ||
        typeof chatId !== 'number' ||
        !Number.isSafeInteger(chatId) ||
        chatId <= 0
      ) {
        return jsonResponse({ ok: true, ignored: 'invalid_sender' });
      }

      const rawText = typeof message.text === 'string' ? message.text.trim() : '';
      if (!rawText) {
        await sendMessage(
          botToken,
          chatId,
          'Envie uma mensagem de texto com <code>KM_INICIAL KM_FINAL VALOR</code> (ex.: <code>10490 10620 250</code>) ou /ajuda.'
        );
        return jsonResponse({ ok: true });
      }

      if (rawText.length > MAX_MESSAGE_LENGTH) {
        await sendMessage(
          botToken,
          chatId,
          '⚠️ Mensagem muito longa. Envie no formato: <code>KM_INICIAL KM_FINAL VALOR</code> (ex.: <code>10490 10620 250</code>).'
        );
        return jsonResponse({ ok: true });
      }

      const telegramUsername =
        typeof message.from?.username === 'string'
          ? message.from.username.trim().slice(0, 64) || null
          : null;
      const telegramFirstName =
        typeof message.from?.first_name === 'string'
          ? message.from.first_name.trim().slice(0, 128) || null
          : null;

      const { data: existingLinkData, error: linkFetchErr } = await supabase
        .from('telegram_links')
        .select('user_id, telegram_user_id, telegram_chat_id, telegram_username, telegram_first_name')
        .eq('telegram_user_id', telegramUserId)
        .maybeSingle();

      if (linkFetchErr) throw linkFetchErr;
      const existingLink = existingLinkData as TelegramLinkRow | null;

      const command = parseTelegramCommand(rawText);

      if (command?.type === 'ajuda') {
        await sendMessage(botToken, chatId, buildHelpMessage());
        return jsonResponse({ ok: true });
      }

      if (command?.type === 'start' && !command.code) {
        if (existingLink) {
          if (existingLink.telegram_chat_id !== chatId) {
            return jsonResponse({ ok: true, ignored: 'chat_mismatch' });
          }
          const greeting = telegramFirstName
            ? `Olá, <b>${escapeHtml(telegramFirstName)}</b>!`
            : 'Olá!';
          await sendMessage(
            botToken,
            chatId,
            `${greeting} Sua conta MotoLucro já está conectada.\n\n${buildHelpMessage()}`
          );
        } else {
          await sendMessage(
            botToken,
            chatId,
            `Bem-vindo ao <b>MotoLucro</b>! 🏍️\n\n${buildPairingInstructionsMessage()}`
          );
        }
        return jsonResponse({ ok: true });
      }

      if (
        (command?.type === 'start' && command.code) ||
        command?.type === 'vincular'
      ) {
        const code = command.code?.trim().toUpperCase() ?? '';
        if (!LINK_CODE_REGEX.test(code)) {
          await sendMessage(
            botToken,
            chatId,
            'Informe o código gerado na aba <b>Minha Conta</b> do MotoLucro.\nExemplo: <code>/vincular AB12CD34EF</code>'
          );
          return jsonResponse({ ok: true });
        }

        // Consumo atômico transacional com rate-limit anti-brute-force e anti-sequestro de vínculo
        const { data: redeemData, error: redeemErr } = await supabase.rpc(
          'redeem_telegram_link_code',
          {
            p_code: code,
            p_telegram_user_id: telegramUserId,
            p_telegram_chat_id: chatId,
            p_telegram_username: telegramUsername,
            p_telegram_first_name: telegramFirstName,
          }
        );

        if (redeemErr) throw redeemErr;

        const redeemRow = (Array.isArray(redeemData) ? redeemData[0] : redeemData) as
          | RedeemCodeRpcRow
          | null
          | undefined;
        const redeemStatus = redeemRow?.status ?? 'invalid_or_expired';

        if (redeemStatus === 'rate_limited') {
          await sendMessage(
            botToken,
            chatId,
            '⏳ Muitas tentativas seguidas. Aguarde 15 minutos antes de tentar vincular novamente.'
          );
          return jsonResponse({ ok: true });
        }

        if (redeemStatus === 'already_linked_telegram') {
          await sendMessage(
            botToken,
            chatId,
            'Este Telegram já está conectado a uma conta MotoLucro. Se quiser trocar de conta, envie /desvincular primeiro e depois use o novo código.'
          );
          return jsonResponse({ ok: true });
        }

        if (redeemStatus === 'already_linked_user') {
          await sendMessage(
            botToken,
            chatId,
            'Essa conta MotoLucro já está conectada a outro Telegram. Desconecte-o no app em <b>Conta → Lançar pelo Telegram</b> antes de vincular aqui.'
          );
          return jsonResponse({ ok: true });
        }

        if (redeemStatus !== 'linked') {
          await sendMessage(
            botToken,
            chatId,
            'Código inválido ou expirado. Gere um novo código no MotoLucro em <b>Conta → Lançar pelo Telegram</b>.'
          );
          return jsonResponse({ ok: true });
        }

        await sendMessage(
          botToken,
          chatId,
          [
            '✅ <b>Conta MotoLucro vinculada com sucesso!</b>',
            '',
            'Agora basta mandar uma mensagem aqui no formato:',
            '<code>10490 10620 250</code>',
            '',
            'Ou com soma estilo Excel:',
            '<code>10490 10620 =120+85,50</code>',
            '',
            'Use /ajuda a qualquer momento para ver todos os formatos.',
          ].join('\n')
        );
        return jsonResponse({ ok: true });
      }

      // A partir daqui, exige conta vinculada no mesmo chat privado
      if (!existingLink) {
        await sendMessage(botToken, chatId, buildPairingInstructionsMessage());
        return jsonResponse({ ok: true });
      }

      if (existingLink.telegram_chat_id !== chatId) {
        return jsonResponse({ ok: true, ignored: 'chat_mismatch' });
      }

      const userId = existingLink.user_id;

      if (command?.type === 'desvincular') {
        const { error: delErr } = await supabase
          .from('telegram_links')
          .delete()
          .eq('telegram_user_id', telegramUserId)
          .eq('user_id', userId);
        if (delErr) throw delErr;

        await sendMessage(
          botToken,
          chatId,
          '🔌 Sua conta foi desvinculada deste Telegram. Quando quiser reconectar, gere um novo código em <b>Minha Conta</b> no MotoLucro.'
        );
        return jsonResponse({ ok: true });
      }

      if (command?.type === 'ultimo') {
        const { data: lastLog, error: lastErr } = await supabase
          .from('daily_logs')
          .select('id, log_date, earnings, km_start, km_end, km_total, start_time, end_time')
          .eq('user_id', userId)
          .order('log_date', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (lastErr) throw lastErr;

        if (!lastLog) {
          await sendMessage(
            botToken,
            chatId,
            'Você ainda não tem lançamentos salvos na nuvem. Envie seu primeiro dia assim: <code>10490 10620 250</code>'
          );
          return jsonResponse({ ok: true });
        }

        const logDate = String(lastLog.log_date);
        const kmStart = Number(lastLog.km_start);
        const kmEnd = Number(lastLog.km_end);
        const kmTotal = Number(lastLog.km_total) || Math.max(0, kmEnd - kmStart);
        const earnings = Number(lastLog.earnings);

        const [{ settings, maintenanceItems }, unexpectedCost] = await Promise.all([
          fetchUserCostContext(supabase, userId),
          fetchUnexpectedSumForDate(supabase, userId, logDate),
        ]);

        const metrics = computeDaySummaryMetrics(
          kmTotal,
          earnings,
          settings,
          maintenanceItems,
          unexpectedCost
        );

        const timeLine =
          lastLog.start_time && lastLog.end_time
            ? `🕒 Horário: ${escapeHtml(String(lastLog.start_time))} → ${escapeHtml(String(lastLog.end_time))}\n`
            : '';

        await sendMessage(
          botToken,
          chatId,
          [
            `📋 <b>Último lançamento — ${escapeHtml(formatDateWithWeekdayBR(logDate))}</b>`,
            `🛣️ KM: ${formatKmNumber(kmStart)} → ${formatKmNumber(kmEnd)} (<b>${formatKmNumber(kmTotal)} km</b>)`,
            timeLine ? timeLine.trimEnd() : null,
            `💵 Valor bruto: <b>${escapeHtml(formatBRL(metrics.grossEarnings))}</b> (${escapeHtml(formatBRL(metrics.grossPerKm))}/km)`,
            `⛽ Custos est.: ${escapeHtml(formatBRL(metrics.totalCost))} (comb. ${escapeHtml(formatBRL(metrics.fuelCost))} + desg. ${escapeHtml(formatBRL(metrics.maintenanceCost))}${metrics.unexpectedCost > 0 ? ` + imprev. ${escapeHtml(formatBRL(metrics.unexpectedCost))}` : ''})`,
            `💰 Lucro líquido est.: <b>${escapeHtml(formatBRL(metrics.netProfit))}</b> (${escapeHtml(formatBRL(metrics.netPerKm))}/km)`,
          ]
            .filter(Boolean)
            .join('\n')
        );
        return jsonResponse({ ok: true });
      }

      if (command?.type === 'resumo') {
        const todayStr = getSaoPauloTodayStr(getNow());
        const monthPrefix = todayStr.slice(0, 7);
        const monthStart = `${monthPrefix}-01`;
        const [yearStr, monthStr] = monthPrefix.split('-');
        const lastDay = new Date(Date.UTC(Number(yearStr), Number(monthStr), 0)).getUTCDate();
        const monthEnd = `${monthPrefix}-${String(lastDay).padStart(2, '0')}`;

        const [logsRes, costCtx, unexpRes] = await Promise.all([
          supabase
            .from('daily_logs')
            .select('log_date, earnings, km_start, km_end, km_total')
            .eq('user_id', userId)
            .gte('log_date', monthStart)
            .lte('log_date', monthEnd),
          fetchUserCostContext(supabase, userId),
          supabase
            .from('unexpected_expenses')
            .select('amount')
            .eq('user_id', userId)
            .gte('expense_date', monthStart)
            .lte('expense_date', monthEnd),
        ]);

        if (logsRes.error) throw logsRes.error;
        if (unexpRes.error) throw unexpRes.error;

        const logs = logsRes.data ?? [];
        if (logs.length === 0) {
          await sendMessage(
            botToken,
            chatId,
            `📊 Nenhum lançamento encontrado em <b>${monthStr}/${yearStr}</b> ainda.`
          );
          return jsonResponse({ ok: true });
        }

        let totalGross = 0;
        let totalKm = 0;
        for (const row of logs) {
          const kmStart = Number(row.km_start) || 0;
          const kmEnd = Number(row.km_end) || 0;
          const km = Number(row.km_total) || Math.max(0, kmEnd - kmStart);
          totalKm += km;
          totalGross += Number(row.earnings) || 0;
        }

        const totalUnexpected = (unexpRes.data ?? []).reduce(
          (acc: number, row: Record<string, unknown>) => acc + (Number(row.amount) || 0),
          0
        );

        const metrics = computeDaySummaryMetrics(
          totalKm,
          totalGross,
          costCtx.settings,
          costCtx.maintenanceItems,
          totalUnexpected
        );

        await sendMessage(
          botToken,
          chatId,
          [
            `📊 <b>Resumo de ${monthStr}/${yearStr}</b> (${logs.length} ${logs.length === 1 ? 'dia' : 'dias'})`,
            `🛣️ Rodagem total: <b>${formatKmNumber(totalKm)} km</b>`,
            `💵 Faturamento bruto: <b>${escapeHtml(formatBRL(metrics.grossEarnings))}</b> (${escapeHtml(formatBRL(metrics.grossPerKm))}/km)`,
            `⛽ Custos estimados: ${escapeHtml(formatBRL(metrics.totalCost))}`,
            `💰 Lucro líquido est.: <b>${escapeHtml(formatBRL(metrics.netProfit))}</b> (${escapeHtml(formatBRL(metrics.netPerKm))}/km)`,
          ].join('\n')
        );
        return jsonResponse({ ok: true });
      }

      // Caso padrão: interpretar mensagem como lançamento diário
      const parsed = parseDailyLogMessage(rawText, getNow());
      if (!parsed.ok) {
        await sendMessage(botToken, chatId, `⚠️ ${escapeHtml(parsed.error)}`);
        return jsonResponse({ ok: true });
      }

      const entry = parsed.data;

      // Verifica se já existe lançamento para essa data (mantendo consistência 1 registro/dia do app)
      const { data: existingDay, error: dayErr } = await supabase
        .from('daily_logs')
        .select('id, start_time, end_time, notes')
        .eq('user_id', userId)
        .eq('log_date', entry.logDate)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (dayErr) throw dayErr;

      let wasUpdated = false;
      if (existingDay) {
        wasUpdated = true;
        const { error: updateErr } = await supabase
          .from('daily_logs')
          .update({
            earnings: entry.earnings,
            km_start: entry.kmStart,
            km_end: entry.kmEnd,
            km_total: entry.kmTotal,
            start_time: entry.startTime ?? normalizeStoredTime(existingDay.start_time),
            end_time: entry.endTime ?? normalizeStoredTime(existingDay.end_time),
          })
          .eq('id', existingDay.id)
          .eq('user_id', userId);
        if (updateErr) throw updateErr;
      } else {
        const { error: insertErr } = await supabase.from('daily_logs').insert({
          id: crypto.randomUUID(),
          user_id: userId,
          log_date: entry.logDate,
          earnings: entry.earnings,
          km_start: entry.kmStart,
          km_end: entry.kmEnd,
          km_total: entry.kmTotal,
          start_time: entry.startTime,
          end_time: entry.endTime,
          notes: null,
        });
        if (insertErr) throw insertErr;
      }

      const [costCtx, unexpectedCost] = await Promise.all([
        fetchUserCostContext(supabase, userId),
        fetchUnexpectedSumForDate(supabase, userId, entry.logDate),
      ]);

      const metrics = computeDaySummaryMetrics(
        entry.kmTotal,
        entry.earnings,
        costCtx.settings,
        costCtx.maintenanceItems,
        unexpectedCost
      );

      const header = wasUpdated
        ? `✏️ <b>Lançamento atualizado — ${escapeHtml(formatDateWithWeekdayBR(entry.logDate))}</b>`
        : `✅ <b>Lançamento registrado — ${escapeHtml(formatDateWithWeekdayBR(entry.logDate))}</b>`;

      const formulaDetail =
        entry.isFormula && entry.normalizedFormula
          ? ` (<code>${escapeHtml(entry.normalizedFormula)}</code>)`
          : '';

      const timeDetail =
        entry.startTime && entry.endTime
          ? `🕒 Horário: ${escapeHtml(entry.startTime)} → ${escapeHtml(entry.endTime)}`
          : null;

      const settingsHint = !costCtx.hasSavedSettings
        ? '\n<i>Dica: clique em "Sincronizar Dados com a Nuvem" no app para usar o consumo e peças exatos da sua moto.</i>'
        : '';

      await sendMessage(
        botToken,
        chatId,
        [
          header,
          `🛣️ KM: ${formatKmNumber(entry.kmStart)} → ${formatKmNumber(entry.kmEnd)} (<b>${formatKmNumber(entry.kmTotal)} km</b>)`,
          timeDetail,
          `💵 Valor bruto: <b>${escapeHtml(formatBRL(metrics.grossEarnings))}</b>${formulaDetail} • ${escapeHtml(formatBRL(metrics.grossPerKm))}/km`,
          `⛽ Custos est.: ${escapeHtml(formatBRL(metrics.totalCost))} (comb. ${escapeHtml(formatBRL(metrics.fuelCost))} + desg. ${escapeHtml(formatBRL(metrics.maintenanceCost))}${metrics.unexpectedCost > 0 ? ` + imprev. ${escapeHtml(formatBRL(metrics.unexpectedCost))}` : ''})`,
          `💰 Lucro líquido est.: <b>${escapeHtml(formatBRL(metrics.netProfit))}</b> (${escapeHtml(formatBRL(metrics.netPerKm))}/km)${settingsHint}`,
        ]
          .filter(Boolean)
          .join('\n')
      );

      return jsonResponse({ ok: true });
    } catch (err) {
      const safeMsg = extractSafeErrorSummary(err, [botToken, serviceRoleKey, webhookSecret]);
      logError('Error processing telegram-webhook update:', safeMsg);
      // Libera update_id para permitir retry legítimo do Telegram em caso de erro transitório
      try {
        await supabase
          .from('telegram_processed_updates')
          .delete()
          .eq('update_id', updateId);
      } catch {
        // Não deixa falha de limpeza mascarar o retorno HTTP 500 JSON controlado
      }

      return jsonResponse({ error: 'Internal error' }, 500);
    }
  };
}
