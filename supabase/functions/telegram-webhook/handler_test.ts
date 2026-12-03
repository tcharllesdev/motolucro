import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import {
  createTelegramWebhookHandler,
  extractSafeErrorSummary,
  MAX_PAYLOAD_BYTES,
  normalizeStoredTime,
  readLimitedJsonBody,
  redactSecrets,
  timingSafeEqual,
} from './handler.ts';

function assert(condition: boolean, message = 'assertion failed'): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

function assertEquals<T>(actual: T, expected: T, message?: string): void {
  const same = JSON.stringify(actual) === JSON.stringify(expected);
  if (!same) {
    throw new Error(
      `${message ? `${message}: ` : ''}expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
    );
  }
}

const TEST_SECRET = 'whsec_test_secret_token_9876543210';
const TEST_BOT_TOKEN = '123456789:AAFakeBotTokenForLocalUnitTestOnly';
const TEST_SERVICE_KEY = 'sb_service_role_fake_key_9999999999';
const TEST_SUPABASE_URL = 'https://example.supabase.co';
const FIXED_NOW = new Date('2026-11-19T15:00:00Z');

interface MockState {
  processedUpdates: Set<number>;
  links: Array<Record<string, unknown>>;
  dailyLogs: Array<Record<string, unknown>>;
  bikeSettings: Array<Record<string, unknown>>;
  maintenanceItems: Array<Record<string, unknown>>;
  unexpectedExpenses: Array<Record<string, unknown>>;
  redeemResult: { status: string; linked_user_id: string | null };
  failOnTable?: string;
  failOnDeleteProcessed?: boolean;
  lastRpcArgs?: Record<string, unknown>;
}

function createMockSupabase(state: MockState): SupabaseClient {
  function matchesFilters(
    row: Record<string, unknown>,
    filters: Array<{ op: string; col: string; val: unknown }>
  ): boolean {
    for (const f of filters) {
      const v = row[f.col];
      if (f.op === 'eq' && v !== f.val) return false;
      if (f.op === 'gte' && String(v) < String(f.val)) return false;
      if (f.op === 'lte' && String(v) > String(f.val)) return false;
    }
    return true;
  }

  function getTable(name: string): Array<Record<string, unknown>> {
    switch (name) {
      case 'telegram_links':
        return state.links;
      case 'daily_logs':
        return state.dailyLogs;
      case 'bike_settings':
        return state.bikeSettings;
      case 'maintenance_items':
        return state.maintenanceItems;
      case 'unexpected_expenses':
        return state.unexpectedExpenses;
      default:
        return [];
    }
  }

  const client = {
    rpc(_fn: string, args: Record<string, unknown>) {
      state.lastRpcArgs = args;
      return Promise.resolve({ data: [state.redeemResult], error: null });
    },
    from(table: string) {
      const filters: Array<{ op: string; col: string; val: unknown }> = [];
      let mode: 'select' | 'insert' | 'update' | 'delete' = 'select';
      let payload: Record<string, unknown> | null = null;
      let limitCount: number | null = null;

      const exec = (): Promise<{ data: unknown; error: Record<string, unknown> | null }> => {
        if (state.failOnTable === table && mode !== 'delete') {
          return Promise.resolve({
            data: null,
            error: {
              code: '50000',
              message: `DB failure leaking ${TEST_SERVICE_KEY} and ${TEST_BOT_TOKEN}`,
            },
          });
        }

        if (table === 'telegram_processed_updates') {
          if (mode === 'insert') {
            const uid = Number(payload?.update_id);
            if (state.processedUpdates.has(uid)) {
              return Promise.resolve({ data: null, error: { code: '23505', message: 'duplicate' } });
            }
            state.processedUpdates.add(uid);
            return Promise.resolve({ data: null, error: null });
          }
          if (mode === 'delete') {
            if (state.failOnDeleteProcessed) {
              return Promise.reject(new Error(`Cleanup failed with ${TEST_SECRET}`));
            }
            for (const f of filters) {
              if (f.op === 'eq' && f.col === 'update_id') {
                state.processedUpdates.delete(Number(f.val));
              }
            }
            return Promise.resolve({ data: null, error: null });
          }
        }

        const rows = getTable(table);

        if (mode === 'insert' && payload) {
          rows.push({ ...payload, created_at: FIXED_NOW.toISOString() });
          return Promise.resolve({ data: null, error: null });
        }

        if (mode === 'update' && payload) {
          for (let i = 0; i < rows.length; i += 1) {
            if (matchesFilters(rows[i], filters)) {
              rows[i] = { ...rows[i], ...payload };
            }
          }
          return Promise.resolve({ data: null, error: null });
        }

        if (mode === 'delete') {
          for (let i = rows.length - 1; i >= 0; i -= 1) {
            if (matchesFilters(rows[i], filters)) {
              rows.splice(i, 1);
            }
          }
          return Promise.resolve({ data: null, error: null });
        }

        let matched = rows.filter((r) => matchesFilters(r, filters));
        if (limitCount !== null) {
          matched = matched.slice(0, limitCount);
        }
        return Promise.resolve({ data: matched, error: null });
      };

      const builder: Record<string, unknown> = {
        select() {
          mode = 'select';
          return builder;
        },
        insert(row: Record<string, unknown>) {
          mode = 'insert';
          payload = row;
          return exec();
        },
        update(row: Record<string, unknown>) {
          mode = 'update';
          payload = row;
          return builder;
        },
        delete() {
          mode = 'delete';
          return builder;
        },
        eq(col: string, val: unknown) {
          filters.push({ op: 'eq', col, val });
          return builder;
        },
        gte(col: string, val: unknown) {
          filters.push({ op: 'gte', col, val });
          return builder;
        },
        lte(col: string, val: unknown) {
          filters.push({ op: 'lte', col, val });
          return builder;
        },
        order() {
          return builder;
        },
        limit(n: number) {
          limitCount = n;
          return builder;
        },
        async maybeSingle() {
          const res = await exec();
          if (res.error) return res;
          const arr = Array.isArray(res.data) ? res.data : [];
          return { data: arr[0] ?? null, error: null };
        },
        then(
          onFulfilled?: (value: { data: unknown; error: Record<string, unknown> | null }) => unknown,
          onRejected?: (reason: unknown) => unknown
        ) {
          return exec().then(onFulfilled, onRejected);
        },
      };

      return builder;
    },
  };

  return client as unknown as SupabaseClient;
}

function makeEnv(overrides: Record<string, string | undefined> = {}) {
  const env: Record<string, string | undefined> = {
    TELEGRAM_WEBHOOK_SECRET: TEST_SECRET,
    TELEGRAM_BOT_TOKEN: TEST_BOT_TOKEN,
    SUPABASE_URL: TEST_SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: TEST_SERVICE_KEY,
    ...overrides,
  };
  return (key: string) => env[key];
}

function makeUpdateRequest(
  body: unknown,
  opts: { method?: string; secret?: string | null } = {}
): Request {
  const headers = new Headers({ 'content-type': 'application/json' });
  if (opts.secret !== null) {
    headers.set('x-telegram-bot-api-secret-token', opts.secret ?? TEST_SECRET);
  }
  const method = opts.method ?? 'POST';
  return new Request('https://webhook.local/telegram', {
    method,
    headers,
    body: method === 'GET' ? undefined : JSON.stringify(body),
  });
}

Deno.test('handler security: timingSafeEqual, redactSecrets e normalizeStoredTime', async () => {
  assertEquals(await timingSafeEqual('secret-abc-123', 'secret-abc-123'), true);
  assertEquals(await timingSafeEqual('secret-abc-123', 'secret-abc-124'), false);
  assertEquals(await timingSafeEqual('short', 'much-longer-secret'), false);
  assertEquals(await timingSafeEqual('moto🏍️', 'moto🏍️'), true);
  assertEquals(await timingSafeEqual('moto🏍️', 'moto🚗'), false);

  const redacted = redactSecrets(
    `Erro em https://api.telegram.org/bot${TEST_BOT_TOKEN}/sendMessage key=${TEST_SERVICE_KEY}`,
    [TEST_BOT_TOKEN, TEST_SERVICE_KEY]
  );
  assert(!redacted.includes(TEST_BOT_TOKEN), 'Não pode conter botToken');
  assert(!redacted.includes(TEST_SERVICE_KEY), 'Não pode conter serviceRoleKey');

  const pgErrSummary = extractSafeErrorSummary(
    { code: '23514', message: `violated constraint token=${TEST_BOT_TOKEN}` },
    [TEST_BOT_TOKEN]
  );
  assert(pgErrSummary.includes('[23514]'), 'Deve preservar código PostgREST');
  assert(!pgErrSummary.includes(TEST_BOT_TOKEN), 'Deve redigir segredo em PostgrestError');

  assertEquals(normalizeStoredTime('09:40'), '09:40');
  assertEquals(normalizeStoredTime('9:40'), '09:40');
  assertEquals(normalizeStoredTime('09:40:59'), '09:40');
  assertEquals(normalizeStoredTime('23:59:00'), '23:59');
  assertEquals(normalizeStoredTime('24:00'), null);
  assertEquals(normalizeStoredTime(''), null);
  assertEquals(normalizeStoredTime(null), null);
});

Deno.test('handler security: readLimitedJsonBody lida com chunked >64KB, UTF-8 multibyte dividido e JSON inválido', async () => {
  // 1. Chunked stream SEM Content-Length ultrapassando 64KB -> 413
  let cancelled = false;
  const bigChunk = new Uint8Array(20_000).fill(65); // 'A'
  let emitted = 0;
  const oversizedStream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (emitted >= 5) {
        controller.close();
        return;
      }
      emitted += 1;
      controller.enqueue(bigChunk);
    },
    cancel() {
      cancelled = true;
    },
  });
  const reqOversized = new Request('https://webhook.local/', {
    method: 'POST',
    body: oversizedStream,
  });
  const resOversized = await readLimitedJsonBody(reqOversized, MAX_PAYLOAD_BYTES);
  assertEquals(resOversized.ok, false);
  if (!resOversized.ok) {
    assertEquals(resOversized.status, 413);
  }
  assert(cancelled, 'Stream excedente deve ser cancelado imediatamente');

  // 2. Caractere UTF-8 multibyte (🏍️ / çã) dividido exatamente no meio entre chunks -> ok
  const rawBytes = new TextEncoder().encode(JSON.stringify({ text: 'MotoLucro 🏍️ ação café' }));
  const splitIdx = rawBytes.indexOf(0xf0) + 2; // divide no meio do emoji 4 bytes
  const chunkedUtf8 = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(rawBytes.slice(0, splitIdx));
      controller.enqueue(rawBytes.slice(splitIdx));
      controller.close();
    },
  });
  const reqUtf8 = new Request('https://webhook.local/', {
    method: 'POST',
    body: chunkedUtf8,
  });
  const resUtf8 = await readLimitedJsonBody(reqUtf8, MAX_PAYLOAD_BYTES);
  assertEquals(resUtf8.ok, true);
  if (resUtf8.ok) {
    assertEquals((resUtf8.data as { text: string }).text, 'MotoLucro 🏍️ ação café');
  }

  // 3. Bytes UTF-8 inválidos -> 400
  const invalidUtf8 = new Request('https://webhook.local/', {
    method: 'POST',
    body: new Uint8Array([0x7b, 0xff, 0xfe, 0x7d]),
  });
  const resInvalidUtf8 = await readLimitedJsonBody(invalidUtf8, MAX_PAYLOAD_BYTES);
  assertEquals(resInvalidUtf8.ok, false);
  if (!resInvalidUtf8.ok) {
    assertEquals(resInvalidUtf8.status, 400);
  }

  // 4. JSON array / primitivo / malformado -> 400
  for (const raw of ['[1,2,3]', '"hello"', '123', '{broken']) {
    const reqBad = new Request('https://webhook.local/', { method: 'POST', body: raw });
    const resBad = await readLimitedJsonBody(reqBad, MAX_PAYLOAD_BYTES);
    assertEquals(resBad.ok, false);
    if (!resBad.ok) {
      assertEquals(resBad.status, 400);
    }
  }
});

Deno.test('webhook: rejeita método não-POST, fail-closed sem env e segredo inválido/longo', async () => {
  const state: MockState = {
    processedUpdates: new Set(),
    links: [],
    dailyLogs: [],
    bikeSettings: [],
    maintenanceItems: [],
    unexpectedExpenses: [],
    redeemResult: { status: 'invalid_or_expired', linked_user_id: null },
  };
  const sent: Array<{ chatId: number; text: string }> = [];
  const errors: string[] = [];

  const handler = createTelegramWebhookHandler({
    getEnv: makeEnv(),
    createSupabaseClient: () => createMockSupabase(state),
    sendMessage: (_t, chatId, text) => {
      sent.push({ chatId, text });
      return Promise.resolve();
    },
    logError: (...args) => errors.push(args.join(' ')),
    now: () => FIXED_NOW,
  });

  const resGet = await handler(makeUpdateRequest({}, { method: 'GET' }));
  assertEquals(resGet.status, 405);

  const resNoSecret = await handler(makeUpdateRequest({ update_id: 1 }, { secret: null }));
  assertEquals(resNoSecret.status, 401);

  const resWrongSecret = await handler(makeUpdateRequest({ update_id: 1 }, { secret: 'wrong-secret' }));
  assertEquals(resWrongSecret.status, 401);

  const resHugeSecret = await handler(makeUpdateRequest({ update_id: 1 }, { secret: 'A'.repeat(600) }));
  assertEquals(resHugeSecret.status, 401);

  // Fail-closed se TELEGRAM_WEBHOOK_SECRET estiver vazio
  const misconfiguredHandler = createTelegramWebhookHandler({
    getEnv: makeEnv({ TELEGRAM_WEBHOOK_SECRET: '' }),
    createSupabaseClient: () => createMockSupabase(state),
    sendMessage: () => Promise.resolve(),
    logError: () => {},
  });
  const resMisconf = await misconfiguredHandler(makeUpdateRequest({ update_id: 1 }));
  assertEquals(resMisconf.status, 500);
  assertEquals(sent.length, 0);
});

Deno.test('webhook: bloqueia vazamento em grupos, supergrupos, canais, bots e chat_mismatch', async () => {
  const state: MockState = {
    processedUpdates: new Set(),
    links: [
      {
        user_id: '11111111-1111-4111-8111-111111111111',
        telegram_user_id: 555001,
        telegram_chat_id: 555001,
        telegram_username: 'motoboy',
        telegram_first_name: 'Carlos',
      },
    ],
    dailyLogs: [
      {
        id: '22222222-2222-4222-8222-222222222222',
        user_id: '11111111-1111-4111-8111-111111111111',
        log_date: '2026-11-19',
        earnings: 320,
        km_start: 10000,
        km_end: 10150,
        km_total: 150,
        start_time: '08:00',
        end_time: '17:00',
      },
    ],
    bikeSettings: [],
    maintenanceItems: [],
    unexpectedExpenses: [],
    redeemResult: { status: 'invalid_or_expired', linked_user_id: null },
  };
  const sent: Array<{ chatId: number; text: string }> = [];

  const handler = createTelegramWebhookHandler({
    getEnv: makeEnv(),
    createSupabaseClient: () => createMockSupabase(state),
    sendMessage: (_t, chatId, text) => {
      sent.push({ chatId, text });
      return Promise.resolve();
    },
    logError: () => {},
    now: () => FIXED_NOW,
  });

  // Grupo, supergrupo e canal tentando puxar /resumo e /ultimo do usuário vinculado
  for (const [idx, chatType] of ['group', 'supergroup', 'channel'].entries()) {
    const res = await handler(
      makeUpdateRequest({
        update_id: 100 + idx,
        message: {
          message_id: 1,
          from: { id: 555001, first_name: 'Carlos' },
          chat: { id: -100999999 - idx, type: chatType },
          text: '/resumo',
        },
      })
    );
    assertEquals(res.status, 200);
    const body = await res.json();
    assertEquals(body.ignored, 'non_private_chat');
  }

  // Bot remetente
  const resBot = await handler(
    makeUpdateRequest({
      update_id: 110,
      message: {
        message_id: 2,
        from: { id: 555001, is_bot: true, first_name: 'FakeBot' },
        chat: { id: 555001, type: 'private' },
        text: '/ultimo',
      },
    })
  );
  assertEquals((await resBot.json()).ignored, 'bot_sender');

  // Chat mismatch (user_id vinculado, mas chat.id diferente do chat vinculado)
  const resMismatch = await handler(
    makeUpdateRequest({
      update_id: 111,
      message: {
        message_id: 3,
        from: { id: 555001, first_name: 'Carlos' },
        chat: { id: 999888, type: 'private' },
        text: '/resumo',
      },
    })
  );
  assertEquals((await resMismatch.json()).ignored, 'chat_mismatch');

  // ZERO mensagens podem ter sido enviadas em todos esses cenários
  assertEquals(sent.length, 0, 'Nenhum dado financeiro pode ser enviado em chat não autorizado');
});

Deno.test('webhook: fluxo completo (/vincular, /start, /ultimo, /resumo, /hoje, upsert daily_logs e redação em erro)', async () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const state: MockState = {
    processedUpdates: new Set(),
    links: [],
    dailyLogs: [],
    bikeSettings: [],
    maintenanceItems: [],
    unexpectedExpenses: [],
    redeemResult: { status: 'linked', linked_user_id: userId },
  };
  const sent: Array<{ chatId: number; text: string }> = [];
  const loggedErrors: string[] = [];

  const handler = createTelegramWebhookHandler({
    getEnv: makeEnv(),
    createSupabaseClient: () => createMockSupabase(state),
    sendMessage: (_t, chatId, text) => {
      sent.push({ chatId, text });
      return Promise.resolve();
    },
    logError: (...args) => loggedErrors.push(args.join(' ')),
    now: () => FIXED_NOW,
  });

  // 1. /start sem argumento (não vinculado)
  const rStart = await handler(
    makeUpdateRequest({
      update_id: 200,
      message: {
        message_id: 1,
        from: { id: 777001, first_name: '<b>João</b>' },
        chat: { id: 777001, type: 'private' },
        text: '/start',
      },
    })
  );
  assertEquals(rStart.status, 200);
  assert(sent.at(-1)!.text.includes('Bem-vindo ao <b>MotoLucro</b>'));

  // 2. /vincular com espaços extras e minúsculas -> normaliza e chama RPC
  const rVinc = await handler(
    makeUpdateRequest({
      update_id: 201,
      message: {
        message_id: 2,
        from: { id: 777001, first_name: 'João', username: 'joao_moto' },
        chat: { id: 777001, type: 'private' },
        text: '  /vincular    ab12cd34ef   ',
      },
    })
  );
  assertEquals(rVinc.status, 200);
  assertEquals(state.lastRpcArgs?.p_code, 'AB12CD34EF');
  assert(sent.at(-1)!.text.includes('vinculada com sucesso'));

  // Simula vínculo persistido pela RPC
  state.links.push({
    user_id: userId,
    telegram_user_id: 777001,
    telegram_chat_id: 777001,
    telegram_username: 'joao_moto',
    telegram_first_name: 'João',
  });

  // 3. Deduplicação do mesmo update_id
  const rDup = await handler(
    makeUpdateRequest({
      update_id: 201,
      message: {
        message_id: 2,
        from: { id: 777001, first_name: 'João' },
        chat: { id: 777001, type: 'private' },
        text: '/vincular ab12cd34ef',
      },
    })
  );
  assertEquals((await rDup.json()).deduplicated, true);

  // 4. /ultimo e /resumo sem dados
  await handler(
    makeUpdateRequest({
      update_id: 202,
      message: {
        message_id: 3,
        from: { id: 777001 },
        chat: { id: 777001, type: 'private' },
        text: '/ultimo',
      },
    })
  );
  assert(sent.at(-1)!.text.includes('ainda não tem lançamentos'));

  await handler(
    makeUpdateRequest({
      update_id: 203,
      message: {
        message_id: 4,
        from: { id: 777001 },
        chat: { id: 777001, type: 'private' },
        text: '/resumo',
      },
    })
  );
  assert(sent.at(-1)!.text.includes('Nenhum lançamento encontrado'));

  // 5. Comando desconhecido /hoje -> resposta amigável sem crash
  await handler(
    makeUpdateRequest({
      update_id: 204,
      message: {
        message_id: 5,
        from: { id: 777001 },
        chat: { id: 777001, type: 'private' },
        text: '/hoje',
      },
    })
  );
  assert(sent.at(-1)!.text.includes('⚠️'));

  // 6. INSERT de daily_logs e validação contra CHECK constraints do Postgres
  await handler(
    makeUpdateRequest({
      update_id: 205,
      message: {
        message_id: 6,
        from: { id: 777001 },
        chat: { id: 777001, type: 'private' },
        text: '10490 10620 =120+85,50 09:40 18:20',
      },
    })
  );
  assertEquals(state.dailyLogs.length, 1);
  const inserted = state.dailyLogs[0];
  assert(Number(inserted.earnings) >= 0 && Number(inserted.earnings) <= 100000, 'earnings range');
  assert(Number(inserted.km_start) >= 0 && Number(inserted.km_start) <= 9999999.99, 'km_start range');
  assert(Number(inserted.km_end) >= Number(inserted.km_start), 'km_end >= km_start');
  assert(Number(inserted.km_total) >= 0 && Number(inserted.km_total) <= 9999999.99, 'km_total range');
  assert(/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(String(inserted.start_time)), 'start_time fmt');
  assert(/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(String(inserted.end_time)), 'end_time fmt');

  // 7. UPDATE preservando e normalizando start_time legado HH:MM:SS (nunca quebra CHECK constraint)
  state.dailyLogs[0].start_time = '09:40:00';
  state.dailyLogs[0].end_time = '18:20:00';
  await handler(
    makeUpdateRequest({
      update_id: 206,
      message: {
        message_id: 7,
        from: { id: 777001 },
        chat: { id: 777001, type: 'private' },
        text: '10490 10640 260',
      },
    })
  );
  assertEquals(state.dailyLogs[0].start_time, '09:40');
  assertEquals(state.dailyLogs[0].end_time, '18:20');
  assertEquals(state.dailyLogs[0].earnings, 260);

  // 8. /start quando já vinculado escapa HTML em first_name
  await handler(
    makeUpdateRequest({
      update_id: 207,
      message: {
        message_id: 8,
        from: { id: 777001, first_name: '<script>alert(1)</script>' },
        chat: { id: 777001, type: 'private' },
        text: '/start',
      },
    })
  );
  assert(!sent.at(-1)!.text.includes('<script>'), 'first_name deve ser escapado em /start');
  assert(sent.at(-1)!.text.includes('&lt;script&gt;'), 'first_name escapado esperado');

  // 9. Status de rate_limited, already_linked_telegram, already_linked_user e código inválido
  for (const [idx, [rpcStatus, expectedFragment]] of [
    ['rate_limited', 'Aguarde 15 minutos'],
    ['already_linked_telegram', 'já está conectado'],
    ['already_linked_user', 'conectada a outro Telegram'],
    ['invalid_or_expired', 'Código inválido ou expirado'],
  ].entries()) {
    state.redeemResult = { status: rpcStatus, linked_user_id: null };
    await handler(
      makeUpdateRequest({
        update_id: 210 + idx,
        message: {
          message_id: 10 + idx,
          from: { id: 777001 },
          chat: { id: 777001, type: 'private' },
          text: '/vincular AB12CD34EF',
        },
      })
    );
    assert(sent.at(-1)!.text.includes(expectedFragment), `Esperava "${expectedFragment}" para ${rpcStatus}`);
  }

  // 10. /vincular sem argumento válido não chama RPC e orienta usuário
  state.lastRpcArgs = undefined;
  await handler(
    makeUpdateRequest({
      update_id: 220,
      message: {
        message_id: 20,
        from: { id: 777001 },
        chat: { id: 777001, type: 'private' },
        text: '/vincular   ',
      },
    })
  );
  assertEquals(state.lastRpcArgs, undefined, 'Código vazio não deve invocar RPC');

  // 11. /desvincular remove vínculo
  await handler(
    makeUpdateRequest({
      update_id: 221,
      message: {
        message_id: 21,
        from: { id: 777001 },
        chat: { id: 777001, type: 'private' },
        text: '/desvincular',
      },
    })
  );
  assertEquals(state.links.length, 0, 'Vínculo deve ser removido no /desvincular');

  // Recria vínculo para testar erro interno com falha no cleanup
  state.links.push({
    user_id: userId,
    telegram_user_id: 777001,
    telegram_chat_id: 777001,
    telegram_username: 'joao_moto',
    telegram_first_name: 'João',
  });

  // 12. Erro interno com falha também no cleanup -> ainda retorna 500 JSON e redige segredos no log
  state.failOnTable = 'daily_logs';
  state.failOnDeleteProcessed = true;
  const rErr = await handler(
    makeUpdateRequest({
      update_id: 222,
      message: {
        message_id: 22,
        from: { id: 777001 },
        chat: { id: 777001, type: 'private' },
        text: '/ultimo',
      },
    })
  );
  assertEquals(rErr.status, 500);
  const errBody = await rErr.json();
  assertEquals(errBody.error, 'Internal error');
  const fullLog = loggedErrors.join('\n');
  assert(!fullLog.includes(TEST_BOT_TOKEN), 'Log de erro não pode vazar botToken');
  assert(!fullLog.includes(TEST_SERVICE_KEY), 'Log de erro não pode vazar serviceRoleKey');
  assert(!fullLog.includes(TEST_SECRET), 'Log de erro não pode vazar webhookSecret');
});
