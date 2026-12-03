import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

async function importTsModule(relPath) {
  const absPath = path.resolve(ROOT_DIR, relPath);
  const result = await esbuild.build({
    entryPoints: [absPath],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    target: 'es2022',
    write: false,
    logLevel: 'silent',
  });
  const code = result.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
  return import(dataUrl);
}

function collectFiles(dir, exts) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

const earningsMod = await importTsModule('src/earningsExpression.ts');
const tgParserMod = await importTsModule('supabase/functions/telegram-webhook/parser.ts');
const calcMod = await importTsModule('src/calculations.ts');
const dashMod = await importTsModule('src/dashboardCalculations.ts');
const syncMod = await importTsModule('src/syncState.ts');
const tgSecMod = await importTsModule('src/utils/telegramSecurity.ts');
const seedMod = await importTsModule('src/seedData.ts');
const sanitizerMod = await importTsModule('src/utils/dataSanitizers.ts');

// ============================================================================
// 1. FUZZING & ABUSO: src/earningsExpression.ts
// ============================================================================
describe('1. Fuzzing & Hardening: src/earningsExpression.ts', () => {
  test('rejeita payloads de XSS, SQLi, template injection e prototype pollution', () => {
    const adversarialInputs = [
      '<script>alert(1)</script>',
      'javascript:alert(1)',
      "1' OR '1'='1",
      '100; DROP TABLE daily_logs;--',
      '__proto__',
      'constructor',
      'prototype',
      '${7*7}',
      '{{7*7}}',
      '100+alert(1)',
      'eval("100+50")',
      '100\x0050',
      '100\n200',
    ];

    for (const payload of adversarialInputs) {
      const res = earningsMod.evaluateEarningsExpression(payload);
      assert.equal(res.status, 'invalid', `Esperava status invalid para: ${JSON.stringify(payload)}`);
      assert.equal(res.value, null);
      assert.equal(res.previewValue, 0);
    }
  });

  test('bloqueia strings gigantes (100.000 chars) e 10.000 operadores sem DoS', () => {
    const payloads = [
      '1'.repeat(100_000),
      '1+'.repeat(50_000),
      '+'.repeat(10_000),
      '=' + '10+'.repeat(10_000) + '10',
      Array.from({ length: 35 }, () => '10').join('+'), // > MAX_EXPRESSION_TERMS (30)
      '9'.repeat(30), // > MAX_NUMBER_TOKEN_LENGTH (20)
    ];

    for (const payload of payloads) {
      const t0 = performance.now();
      const res = earningsMod.evaluateEarningsExpression(payload);
      const elapsedMs = performance.now() - t0;

      assert.equal(res.status, 'invalid');
      assert.equal(res.value, null);
      assert.ok(elapsedMs < 50, `Tempo excessivo (${elapsedMs.toFixed(2)}ms) para payload de len=${payload.length}`);
    }
  });

  test('rejeita Infinity, NaN, negativos, tipos inválidos e valores acima do teto', () => {
    for (const bad of ['Infinity', '-Infinity', 'NaN', '-50', '=100-150', '10-20', '100000,01', '=99999+10', '999999999']) {
      const res = earningsMod.evaluateEarningsExpression(bad);
      assert.equal(res.status, 'invalid', `Esperava invalid para ${bad}`);
      assert.equal(res.value, null);
    }

    // Entradas não-string defensivas
    assert.equal(earningsMod.evaluateEarningsExpression(null).status, 'empty');
    assert.equal(earningsMod.evaluateEarningsExpression(undefined).status, 'empty');
    assert.equal(earningsMod.formatEarningsInputValue(Number.NaN), '');
    assert.equal(earningsMod.formatEarningsInputValue(Number.POSITIVE_INFINITY), '');
  });

  test('preserva 100% das expressões e fórmulas legítimas', () => {
    const f1 = earningsMod.evaluateEarningsExpression('=120+85,50');
    assert.equal(f1.status, 'valid');
    assert.equal(f1.value, 205.5);
    assert.equal(f1.isFormula, true);
    assert.equal(f1.normalizedFormula, '120 + 85,50');

    const f2 = earningsMod.evaluateEarningsExpression('120+85');
    assert.equal(f2.status, 'valid');
    assert.equal(f2.value, 205);
    assert.equal(f2.isFormula, true);

    const f3 = earningsMod.evaluateEarningsExpression('1.250,50');
    assert.equal(f3.status, 'valid');
    assert.equal(f3.value, 1250.5);
    assert.equal(f3.isFormula, false);

    const f4 = earningsMod.evaluateEarningsExpression('100000');
    assert.equal(f4.status, 'valid');
    assert.equal(f4.value, 100000);

    const f5 = earningsMod.evaluateEarningsExpression('120+');
    assert.equal(f5.status, 'incomplete');
    assert.equal(f5.previewValue, 120);

    const f6 = earningsMod.evaluateEarningsExpression('210,');
    assert.equal(f6.status, 'incomplete');
    assert.equal(f6.previewValue, 210);

    const f7 = earningsMod.evaluateEarningsExpression('0');
    assert.equal(f7.status, 'valid');
    assert.equal(f7.value, 0);
  });
});

// ============================================================================
// 2. FUZZING & ABUSO: supabase/functions/telegram-webhook/parser.ts
// ============================================================================
describe('2. Fuzzing & Hardening: telegram-webhook/parser.ts', () => {
  const fixedNow = new Date('2026-11-19T15:00:00Z');

  test('bloqueia payloads gigantes e potenciais padrões ReDoS em < 50ms', () => {
    const redosCandidates = [
      'A'.repeat(100_000),
      'km inicial '.repeat(5_000) + '100',
      '10490 ' + ' '.repeat(50_000) + '10620 250',
      '10490 10620 =' + '1+'.repeat(5_000) + '1',
      'valor: ' + '9'.repeat(5_000),
      '='.repeat(10_000),
    ];

    for (const msg of redosCandidates) {
      const t0 = performance.now();
      const res = tgParserMod.parseDailyLogMessage(msg, fixedNow);
      const elapsedMs = performance.now() - t0;

      assert.equal(res.ok, false);
      assert.ok(elapsedMs < 50, `Tempo excessivo (${elapsedMs.toFixed(2)}ms) no parser Telegram`);
    }

    assert.equal(tgParserMod.parseTelegramCommand('/'.repeat(10_000)), null);
    assert.equal(tgParserMod.parseTelegramCommand('/vincular ' + 'A'.repeat(10_000)), null);
  });

  test('rejeita valores absurdos, negativos, NaN, Infinity e KM invertido', () => {
    const badMessages = [
      '10620 10490 250', // km_end < km_start
      '10490 10490 250', // km_end == km_start
      '-100 200 250',
      '10490 10620 -50',
      '10490 10620 100000,01',
      '10490 10620 99999999',
      '10490 10620 NaN',
      '10490 10620 Infinity',
      '0 999999999 250',
      '100 200000 250', // kmTotal > MAX_DAILY_KM_TOTAL (100000)
      'km inicial: -10, km final: 100, valor: 50',
      'km inicial: 100, km final: 200, valor: -10',
      '10490 10620 250 25:99 18:00',
    ];

    for (const msg of badMessages) {
      const res = tgParserMod.parseDailyLogMessage(msg, fixedNow);
      assert.equal(res.ok, false, `Esperava rejeição para: ${msg}`);
    }
  });

  test('rejeita datas impossíveis e anos fora da faixa segura', () => {
    const invalidDates = [
      '2026-02-30',
      '2026-02-31',
      '31/02/2026',
      '29/02/2025',
      '31/04/2026',
      '0000-01-01',
      '0001-01-01',
      '1999-12-31',
      '9999-12-31',
      '50/50/2026',
    ];

    for (const d of invalidDates) {
      assert.equal(tgParserMod.parseDateToken(d, '2026-11-19'), null, `Data inválida deveria ser null: ${d}`);
      const res = tgParserMod.parseDailyLogMessage(`data: ${d}, km inicial: 100, km final: 200, valor: 150`, fixedNow);
      assert.equal(res.ok, false, `Mensagem com data inválida deveria falhar: ${d}`);
    }

    // Ano bissexto válido deve ser aceito
    assert.equal(tgParserMod.parseDateToken('29/02/2024', '2026-11-19'), '2024-02-29');
    assert.equal(tgParserMod.parseDateToken('2024-02-29', '2026-11-19'), '2024-02-29');
  });

  test('escapa HTML/injeção de markup com escapeHtml completo', () => {
    const raw = `<script>alert("xss")</script> & <a href='https://evil.test'>link</a>`;
    const escaped = tgParserMod.escapeHtml(raw);
    assert.ok(!escaped.includes('<'));
    assert.ok(!escaped.includes('>'));
    assert.ok(!escaped.includes('"'));
    assert.ok(!escaped.includes("'"));
    assert.ok(escaped.includes('&lt;script&gt;'));
    assert.ok(escaped.includes('&amp;'));
    assert.ok(escaped.includes('&quot;'));
    assert.ok(escaped.includes('&#39;'));
  });

  test('preserva 100% dos formatos válidos de fechamento e comandos do bot', () => {
    const r1 = tgParserMod.parseDailyLogMessage('10490 10620 250', fixedNow);
    assert.equal(r1.ok, true);
    assert.equal(r1.data.kmStart, 10490);
    assert.equal(r1.data.kmEnd, 10620);
    assert.equal(r1.data.kmTotal, 130);
    assert.equal(r1.data.earnings, 250);
    assert.equal(r1.data.logDate, '2026-11-19');

    const r2 = tgParserMod.parseDailyLogMessage('10490 10620 =120+85,50', fixedNow);
    assert.equal(r2.ok, true);
    assert.equal(r2.data.earnings, 205.5);
    assert.equal(r2.data.isFormula, true);
    assert.equal(r2.data.normalizedFormula, '120 + 85,50');

    const r3 = tgParserMod.parseDailyLogMessage('ontem 10490 10620 250 09:40 18:20', fixedNow);
    assert.equal(r3.ok, true);
    assert.equal(r3.data.logDate, '2026-11-18');
    assert.equal(r3.data.startTime, '09:40');
    assert.equal(r3.data.endTime, '18:20');

    const r4 = tgParserMod.parseDailyLogMessage('km inicial: 10490, km final: 10620, valor: 250,50', fixedNow);
    assert.equal(r4.ok, true);
    assert.equal(r4.data.earnings, 250.5);

    assert.deepEqual(tgParserMod.parseTelegramCommand('/vincular ab12cd34ef'), {
      type: 'vincular',
      code: 'AB12CD34EF',
    });
    assert.deepEqual(tgParserMod.parseTelegramCommand('/start AB12CD34EF'), {
      type: 'start',
      code: 'AB12CD34EF',
    });
    assert.deepEqual(tgParserMod.parseTelegramCommand('/ultimo'), { type: 'ultimo' });
    assert.deepEqual(tgParserMod.parseTelegramCommand('/resumo'), { type: 'resumo' });
    assert.deepEqual(tgParserMod.parseTelegramCommand('/ajuda'), { type: 'ajuda' });
    assert.deepEqual(tgParserMod.parseTelegramCommand('/desvincular'), { type: 'desvincular' });
  });

  test('computeDaySummaryMetrics nunca propaga NaN/Infinity', () => {
    const metrics = tgParserMod.computeDaySummaryMetrics(
      Number.NaN,
      Number.POSITIVE_INFINITY,
      { fuel_consumption_km_l: 0, fuel_price_per_liter: Number.NaN },
      [{ cost: Number.NaN, duration_km: 0 }, { cost: -50, duration_km: 100 }],
      Number.NEGATIVE_INFINITY
    );

    for (const [k, v] of Object.entries(metrics)) {
      assert.ok(Number.isFinite(v), `Métrica ${k} não é finita: ${v}`);
    }
  });
});

// ============================================================================
// 3. INVARIANTES ESTÁTICAS DE SEGURANÇA SQL / RLS
// ============================================================================
describe('3. Invariantes de Segurança SQL / RLS (schema.sql + migration Onda 2)', () => {
  const schemaSql = fs.readFileSync(path.join(ROOT_DIR, 'supabase/schema.sql'), 'utf8');
  const migrationSql = fs.readFileSync(
    path.join(ROOT_DIR, 'supabase/migrations/20261203000001_onda2_hardening_publico.sql'),
    'utf8'
  );

  const allTables = [
    'bike_settings',
    'maintenance_items',
    'daily_logs',
    'unexpected_expenses',
    'telegram_links',
    'telegram_link_codes',
    'telegram_processed_updates',
    'telegram_link_attempts',
  ];

  for (const [label, sql] of [
    ['supabase/schema.sql', schemaSql],
    ['20261203000001_onda2_hardening_publico.sql', migrationSql],
  ]) {
    test(`${label}: ENABLE + FORCE RLS e REVOKE ALL em todas as 8 tabelas`, () => {
      const lower = sql.toLowerCase();
      for (const table of allTables) {
        assert.match(
          lower,
          new RegExp(`alter\\s+table\\s+public\\.${table}\\s+enable\\s+row\\s+level\\s+security\\s*;`),
          `${label}: faltando ENABLE RLS em ${table}`
        );
        assert.match(
          lower,
          new RegExp(`alter\\s+table\\s+public\\.${table}\\s+force\\s+row\\s+level\\s+security\\s*;`),
          `${label}: faltando FORCE RLS em ${table}`
        );
        assert.match(
          lower,
          new RegExp(`revoke\\s+all\\s+on\\s+table\\s+public\\.${table}\\s+from\\s+public,\\s*anon,\\s*authenticated\\s*;`),
          `${label}: faltando REVOKE ALL em ${table}`
        );
      }
    });

    test(`${label}: zero policies permissivas, zero acesso anon, telegram_links/codes estritos`, () => {
      const lower = sql.toLowerCase();

      // Nenhuma policy aberta
      assert.doesNotMatch(lower, /using\s*\(\s*true\s*\)/, `${label}: encontrada policy USING (true)!`);
      assert.doesNotMatch(lower, /with\s+check\s*\(\s*true\s*\)/, `${label}: encontrada policy WITH CHECK (true)!`);

      // Nenhum grant para anon ou public
      assert.doesNotMatch(lower, /grant\s+[^;]+\s+to\s+(?:[^;]*,\s*)?(?:anon|public)\b/, `${label}: encontrado GRANT para anon/public!`);

      // telegram_links: sem INSERT/UPDATE para authenticated
      assert.doesNotMatch(
        lower,
        /grant\s+[^;]*(?:insert|update)[^;]*\s+on\s+table\s+public\.telegram_links\s+to\s+authenticated/,
        `${label}: authenticated NÃO pode ter INSERT/UPDATE em telegram_links!`
      );
      assert.doesNotMatch(
        lower,
        /create\s+policy\s+"[^"]+"\s+on\s+public\.telegram_links\b[^;]*?\bfor\s+(?:all|insert|update)\b/,
        `${label}: policy não pode liberar ALL/INSERT/UPDATE em telegram_links!`
      );

      // telegram_link_codes: sem UPDATE para authenticated e INSERT restringe used_at + expires_at <= 15 min
      assert.doesNotMatch(
        lower,
        /grant\s+[^;]*update[^;]*\s+on\s+table\s+public\.telegram_link_codes\s+to\s+authenticated/,
        `${label}: authenticated NÃO pode ter UPDATE em telegram_link_codes!`
      );
      assert.match(
        lower,
        /create\s+policy\s+"users insert own telegram_link_codes"\s+on\s+public\.telegram_link_codes\b[^;]*?used_at\s+is\s+null[^;]*?expires_at\s*<=\s*now\(\)\s*\+\s*interval\s*'15 minutes'/,
        `${label}: policy INSERT em telegram_link_codes precisa restringir used_at IS NULL e janela <= 15 min`
      );

      // Tabelas internas exclusivas service_role: nenhum grant para authenticated
      assert.doesNotMatch(lower, /grant\s+[^;]+\s+on\s+table\s+public\.telegram_processed_updates\s+to\s+authenticated/);
      assert.doesNotMatch(lower, /grant\s+[^;]+\s+on\s+table\s+public\.telegram_link_attempts\s+to\s+authenticated/);

      // Toda função SECURITY DEFINER sempre com SET search_path = public, pg_temp e REVOKE de public/anon/authenticated
      const fnBlocks = lower.match(/create\s+(?:or\s+replace\s+)?function\b[\s\S]*?as\s+\$\$/g) ?? [];
      const secDefBlocks = fnBlocks.filter((blk) => /\bsecurity\s+definer\b/.test(blk));
      assert.ok(secDefBlocks.length >= 1, `${label}: esperada função SECURITY DEFINER redeem_telegram_link_code`);
      for (const blk of secDefBlocks) {
        assert.match(
          blk,
          /set\s+search_path\s*=\s*public,\s*pg_temp/,
          `${label}: função SECURITY DEFINER sem SET search_path = public, pg_temp!`
        );
      }
      assert.match(
        lower,
        /revoke\s+all\s+on\s+function\s+public\.redeem_telegram_link_code[^;]*?from\s+public,\s*anon,\s*authenticated\s*;/
      );
      assert.match(
        lower,
        /grant\s+execute\s+on\s+function\s+public\.redeem_telegram_link_code[^;]*?to\s+service_role\s*;/
      );
    });

    test(`${label}: todas as 20 CHECK constraints, trigger anti-clock-skew e hardening da RPC presentes`, () => {
      const lower = sql.toLowerCase();
      const expectedConstraints = [
        'chk_bike_settings_bike_name_len',
        'chk_bike_settings_fuel_consumption_range',
        'chk_bike_settings_fuel_price_range',
        'chk_maintenance_items_name_len',
        'chk_maintenance_items_cost_range',
        'chk_maintenance_items_duration_range',
        'chk_daily_logs_earnings_range',
        'chk_daily_logs_km_start_range',
        'chk_daily_logs_km_end_range',
        'chk_daily_logs_km_total_range',
        'chk_daily_logs_start_time_fmt',
        'chk_daily_logs_end_time_fmt',
        'chk_daily_logs_notes_len',
        'chk_unexpected_expenses_desc_len',
        'chk_unexpected_expenses_amount_range',
        'chk_telegram_links_ids_valid',
        'chk_telegram_links_username_len',
        'chk_telegram_links_first_name_len',
        'chk_telegram_link_codes_code_fmt',
        'chk_telegram_link_codes_expiry_window',
      ];
      for (const name of expectedConstraints) {
        assert.ok(lower.includes(name), `${label}: faltando constraint ${name}`);
      }

      // Apenas chats privados (IDs positivos) em telegram_links e RPC
      assert.match(lower, /telegram_user_id\s*>\s*0\s+and\s+telegram_chat_id\s*>\s*0/);
      assert.match(lower, /p_telegram_chat_id\s+is\s+null\s+or\s+p_telegram_chat_id\s*<=\s*0/);

      // Expressão IMMUTABLE na janela de expiração de telegram_link_codes
      assert.match(lower, /\(expires_at\s*-\s*created_at\)\s*<=\s*interval\s*'+15 minutes'+/);

      // Trigger BEFORE INSERT anti-clock-skew + anti-flooding
      assert.match(lower, /create\s+or\s+replace\s+function\s+public\.enforce_telegram_link_code_integrity/);
      assert.match(lower, /create\s+trigger\s+trg_enforce_telegram_link_code_integrity\s+before\s+insert\s+on\s+public\.telegram_link_codes/);
      assert.match(lower, /new\.expires_at\s*:=\s*now\(\)\s*\+\s*interval\s*'10 minutes'/);
      assert.match(lower, /v_active_count\s*>=\s*5/);

      // Advisory lock 64-bit e diagnóstico preciso de unique_violation na RPC
      assert.match(lower, /hashtextextended\(/);
      assert.match(lower, /get\s+stacked\s+diagnostics/);

      // Revogação da sequence implícita de telegram_link_attempts
      assert.match(lower, /pg_get_serial_sequence\('public\.telegram_link_attempts',\s*'id'\)/);
    });
  }
});

// ============================================================================
// 4. INVARIANTES ESTÁTICAS: EDGE FUNCTION, HEADERS/CSP (vercel.json) E FRONTEND
// ============================================================================
describe('4. Invariantes de Segurança: Edge Function, Headers/CSP e Frontend', () => {
  test('telegram-webhook (index.ts + handler.ts) aplica fail-closed, timing-safe, 64KB, bloqueio de grupos e RPC atômica', () => {
    const indexSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'supabase/functions/telegram-webhook/index.ts'),
      'utf8'
    );
    const handlerSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'supabase/functions/telegram-webhook/handler.ts'),
      'utf8'
    );
    const combined = `${indexSrc}\n${handlerSrc}`;

    assert.match(indexSrc, /Deno\.serve\(/);
    assert.match(handlerSrc, /if\s*\(\s*req\.method\s*!==\s*'POST'\s*\)/);
    assert.match(handlerSrc, /if\s*\(\s*!webhookSecret\s*\|\|\s*!botToken\s*\|\|\s*!supabaseUrl\s*\|\|\s*!serviceRoleKey\s*\)/);
    assert.match(handlerSrc, /x-telegram-bot-api-secret-token/);
    assert.match(handlerSrc, /crypto\.subtle\.digest\(\s*'SHA-256'/);
    assert.match(handlerSrc, /MAX_PAYLOAD_BYTES\s*=\s*65_536/);
    assert.match(handlerSrc, /413/);
    assert.match(handlerSrc, /message\.chat\.type\s*!==\s*'private'/);
    assert.match(handlerSrc, /chat_mismatch/);
    assert.match(handlerSrc, /normalizeStoredTime/);
    assert.match(handlerSrc, /\.rpc\(\s*[\r\n\s]*'redeem_telegram_link_code'/);
    assert.match(handlerSrc, /rate_limited/);
    assert.match(handlerSrc, /already_linked_telegram/);
    assert.match(handlerSrc, /already_linked_user/);
    assert.match(handlerSrc, /redactSecrets/);
    // Não interpola user_id/telegram_user_id em PostgREST .or()
    assert.doesNotMatch(combined, /\.or\(\s*`[^`]*\$\{/);
  });

  test('index.html e dist/index.html respeitam rigorosamente CSP script-src self (zero inline scripts/handlers)', () => {
    const htmlCandidates = [
      path.join(ROOT_DIR, 'index.html'),
      path.join(ROOT_DIR, 'dist/index.html'),
    ].filter((p) => fs.existsSync(p));

    assert.ok(htmlCandidates.length >= 1, 'index.html precisa existir');

    for (const htmlPath of htmlCandidates) {
      const html = fs.readFileSync(htmlPath, 'utf8');
      const rel = path.relative(ROOT_DIR, htmlPath);

      // Toda tag <script> deve ter atributo src="/..." same-origin e nenhum conteúdo inline
      const scriptTags = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
      assert.ok(scriptTags.length >= 1, `${rel} deve conter scripts de boot`);
      for (const [, attrs, body] of scriptTags) {
        assert.match(
          attrs,
          /\bsrc=["']\/[^"']+["']/,
          `${rel}: <script> sem src same-origin violaria script-src 'self': <script${attrs}>`
        );
        assert.equal(
          body.trim(),
          '',
          `${rel}: <script> com conteúdo inline violaria script-src 'self'`
        );
      }

      // Nenhum event handler inline (onclick=, onload=, onerror=, etc.) nem javascript:
      assert.doesNotMatch(html, /\son[a-z]+\s*=/i, `${rel}: event handler inline encontrado`);
      assert.doesNotMatch(html, /javascript:/i, `${rel}: URI javascript: encontrada`);
    }
  });

  test('vercel.json contém HSTS, COOP, CORP, XFO, nosniff e CSP endurecida compatível', () => {
    const vercelConfig = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'vercel.json'), 'utf8'));
    const headersList = vercelConfig.headers?.[0]?.headers ?? [];
    const headerMap = new Map(headersList.map((h) => [h.key.toLowerCase(), h.value]));

    assert.equal(headerMap.get('strict-transport-security'), 'max-age=63072000; includeSubDomains');
    assert.equal(headerMap.get('cross-origin-opener-policy'), 'same-origin');
    assert.equal(headerMap.get('cross-origin-resource-policy'), 'same-origin');
    assert.equal(headerMap.get('x-frame-options'), 'DENY');
    assert.equal(headerMap.get('x-content-type-options'), 'nosniff');
    assert.equal(headerMap.get('referrer-policy'), 'strict-origin-when-cross-origin');

    const csp = headerMap.get('content-security-policy') ?? '';
    assert.ok(csp.includes("default-src 'self'"));
    assert.ok(csp.includes("script-src 'self'"));
    assert.ok(csp.includes("frame-ancestors 'none'"));
    assert.ok(csp.includes("frame-src 'none'"));
    assert.ok(csp.includes("object-src 'none'"));
    assert.ok(csp.includes("base-uri 'self'"));
    assert.ok(csp.includes("form-action 'self'"));
    assert.ok(csp.includes('upgrade-insecure-requests'));
    assert.ok(csp.includes('https://acrpfisrulqqruwbfopz.supabase.co'));
    assert.ok(csp.includes('wss://acrpfisrulqqruwbfopz.supabase.co'));
    assert.ok(csp.includes('https://fonts.googleapis.com'));
    assert.ok(csp.includes('https://fonts.gstatic.com'));
    assert.ok(!csp.includes('unsafe-eval'), 'CSP não pode permitir unsafe-eval');
    assert.doesNotMatch(csp, /script-src[^;]*'unsafe-inline'/, 'script-src não pode permitir unsafe-inline');
  });

  test('src/ e public/ não contêm sinks XSS, eval ou segredos de backend', () => {
    const files = [
      ...collectFiles(path.join(ROOT_DIR, 'src'), ['.ts', '.tsx', '.js']),
      ...collectFiles(path.join(ROOT_DIR, 'public'), ['.js']),
    ];

    const forbiddenPatterns = [
      /\bdangerouslySetInnerHTML\b/,
      /\.innerHTML\b/,
      /\.outerHTML\b/,
      /\bdocument\.write\s*\(/,
      /\beval\s*\(/,
      /\bnew\s+Function\s*\(/,
      /\bservice_role\b/i,
      /\bSUPABASE_SERVICE_ROLE_KEY\b/,
      /\bTELEGRAM_BOT_TOKEN\b/,
      /\bTELEGRAM_WEBHOOK_SECRET\b/,
    ];

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      const rel = path.relative(ROOT_DIR, file);
      for (const regex of forbiddenPatterns) {
        assert.doesNotMatch(content, regex, `Padrão proibido ${regex} encontrado em ${rel}`);
      }

      // Todo target="_blank" deve ter rel="noopener noreferrer" na mesma tag
      const anchorMatches = content.match(/<a\b[^>]*target=["']_blank["'][^>]*>/gs) ?? [];
      for (const tag of anchorMatches) {
        assert.match(
          tag,
          /rel=["'][^"']*noopener[^"']*noreferrer[^"']*["']/,
          `Link target="_blank" sem rel="noopener noreferrer" em ${rel}`
        );
      }
    }
  });

  test('handleLogout limpa chaves/estados/race-condition, handleGenerateTelegramCode evita clock skew e backup não vaza segredos', () => {
    const appSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/App.tsx'), 'utf8');
    const logoutStart = appSrc.indexOf('async function handleLogout()');
    const logoutEnd = appSrc.indexOf('function handleExportBackup()');
    assert.ok(logoutStart > 0 && logoutEnd > logoutStart);
    const logoutBody = appSrc.slice(logoutStart, logoutEnd);

    for (const requiredCall of [
      'authSessionGenerationRef.current += 1',
      'LS_SETTINGS_KEY',
      'LS_MAINT_KEY',
      'LS_LOGS_KEY',
      'LS_UNEXPECTED_KEY',
      'LS_LEGACY_SUPABASE_URL_KEY',
      'LS_LEGACY_SUPABASE_ANON_KEY',
      'resetDashboardGoals()',
      'clearPendingSyncState()',
      "signOut({ scope: 'local' })",
      'setUndoData(null)',
      'setTelegramCode(null)',
      "setAuthPasswordInput('')",
    ]) {
      assert.ok(logoutBody.includes(requiredCall), `handleLogout deve chamar/limpar: ${requiredCall}`);
    }

    // handleGenerateTelegramCode não deve enviar expires_at do relógio do cliente no INSERT
    const genStart = appSrc.indexOf('async function handleGenerateTelegramCode()');
    const genEnd = appSrc.indexOf('async function handleCopyTelegramCommand()');
    assert.ok(genStart > 0 && genEnd > genStart);
    const genBody = appSrc.slice(genStart, genEnd);
    assert.doesNotMatch(
      genBody,
      /\.insert\(\s*\{[^}]*\bexpires_at\s*:/,
      'handleGenerateTelegramCode não deve enviar expires_at do relógio do cliente'
    );
    assert.match(genBody, /\.select\(\s*'expires_at'\s*\)/, 'Deve ler expires_at oficial do servidor');

    // handleExportBackup não exporta credenciais/identificadores sensíveis
    const backupStart = appSrc.indexOf('function handleExportBackup()');
    const backupEnd = appSrc.indexOf('function handleSelectBottomTab(');
    assert.ok(backupStart > 0 && backupEnd > backupStart);
    const backupBody = appSrc.slice(backupStart, backupEnd);
    for (const forbidden of ['userId', 'userEmail', 'telegramLink', 'telegramCode', 'authPassword', 'token']) {
      assert.ok(!backupBody.includes(forbidden), `handleExportBackup não pode exportar ${forbidden}`);
    }
  });

  test('generateTelegramPairingCode (rejection sampling) e sanitizeTelegramBotUsername', () => {
    const seen = new Set();
    for (let i = 0; i < 500; i += 1) {
      const code = tgSecMod.generateTelegramPairingCode();
      assert.equal(code.length, 10);
      assert.match(code, /^[A-Z0-9]{8,16}$/);
      for (const ch of code) {
        assert.ok(tgSecMod.TELEGRAM_CODE_ALPHABET.includes(ch));
      }
      seen.add(code);
    }
    assert.equal(seen.size, 500, '500 códigos de 50 bits devem ser 100% únicos');

    // Testa rejection sampling com alfabeto de tamanho não potência de 2 (ex: 30 chars)
    const customAlpha = 'ABCDEFGHJKLMNPQRSTUVWXYZ234567';
    const customCode = tgSecMod.generateTelegramPairingCode(12, customAlpha);
    assert.equal(customCode.length, 12);
    for (const ch of customCode) {
      assert.ok(customAlpha.includes(ch));
    }

    // Sanitização de bot username
    assert.equal(tgSecMod.sanitizeTelegramBotUsername('@MotoLucro_Bot'), 'MotoLucro_Bot');
    assert.equal(tgSecMod.sanitizeTelegramBotUsername('motolucro_bot'), 'motolucro_bot');
    assert.equal(tgSecMod.sanitizeTelegramBotUsername('../evil'), '');
    assert.equal(tgSecMod.sanitizeTelegramBotUsername('bot?start=hack'), '');
    assert.equal(tgSecMod.sanitizeTelegramBotUsername('abc'), '');
    assert.equal(tgSecMod.sanitizeTelegramBotUsername(null), '');
  });
});

// ============================================================================
// 5. INTEGRIDADE: calculations.ts, dashboardCalculations.ts e syncState.ts
// ============================================================================
describe('5. Integridade de calculations.ts, dashboardCalculations.ts e syncState.ts', () => {
  const validSettings = {
    bike_name: 'CG 160',
    fuel_consumption_km_l: 35,
    fuel_price_per_liter: 6,
  };
  const validMaint = [
    { id: 'm1', name: 'Óleo', cost: 60, duration_km: 1000 },
  ];

  test('calculations.ts lida com km_start > km_end, 0 km, NaN e Infinity sem propagar NaN', () => {
    const invertedLog = {
      id: 'l1',
      log_date: '2026-11-19',
      earnings: 200,
      km_start: 10500,
      km_end: 10400,
      km_total: 0,
      start_time: '09:00',
      end_time: '17:00',
    };
    const mInv = calcMod.calculateDayMetrics(invertedLog, validSettings, validMaint, []);
    assert.equal(mInv.kmRodado, 0);
    assert.equal(mInv.grossPerKm, 0);
    assert.equal(mInv.netPerKm, 0);
    assert.equal(mInv.hoursWorked, 8);

    const poisonedLog = {
      id: 'l2',
      log_date: '2026-11-19',
      earnings: Number.NaN,
      km_start: Number.POSITIVE_INFINITY,
      km_end: Number.NaN,
      km_total: Number.NEGATIVE_INFINITY,
      start_time: '99:99',
      end_time: '-5:00',
    };
    const mBad = calcMod.calculateDayMetrics(
      poisonedLog,
      { bike_name: 'x', fuel_consumption_km_l: Number.NaN, fuel_price_per_liter: Number.POSITIVE_INFINITY },
      [{ id: 'm', name: 'bad', cost: Number.NaN, duration_km: 0 }],
      [{ id: 'u', expense_date: '2026-11-19', description: 'bad', amount: Number.NaN }]
    );
    for (const [k, v] of Object.entries(mBad)) {
      assert.ok(Number.isFinite(v), `DayMetrics.${k} deve ser finito, veio: ${v}`);
    }
    assert.equal(mBad.hoursWorked, 0);

    // Cálculo válido preservado
    const goodLog = {
      id: 'l3',
      log_date: '2026-11-19',
      earnings: 250,
      km_start: 10000,
      km_end: 10140,
      km_total: 140,
      start_time: '22:00',
      end_time: '02:00',
    };
    const mGood = calcMod.calculateDayMetrics(goodLog, validSettings, validMaint, []);
    assert.equal(mGood.kmRodado, 140);
    assert.equal(mGood.hoursWorked, 4);
    assert.ok(Math.abs(mGood.fuelCost - 24) < 0.001);
    assert.ok(Math.abs(mGood.maintenanceCost - 8.4) < 0.001);
    assert.ok(Math.abs(mGood.netProfit - 217.6) < 0.001);
  });

  test('dashboardCalculations.ts trata metas/offsets NaN e Infinity com segurança', () => {
    const forecast = dashMod.calculateMonthlyForecast(
      '2026-11',
      '2026-11-19',
      [],
      validSettings,
      validMaint,
      [{ id: 'u1', expense_date: '2026-11-19', description: 'x', amount: Number.NaN }],
      { dailyTarget: Number.NaN, workdays: [] }
    );
    assert.equal(forecast.dailyTarget, 200);
    assert.ok(Number.isFinite(forecast.projectedGross));
    assert.ok(Number.isFinite(forecast.monthlyTarget));

    const chart = dashMod.calculateWeeklyChart(
      '2026-11-19',
      Number.POSITIVE_INFINITY,
      [],
      validSettings,
      validMaint,
      [],
      { dailyTarget: Number.NEGATIVE_INFINITY, workdays: [1, 2, 3, 4, 5] }
    );
    assert.equal(chart.weekOffset, 0);
    assert.equal(chart.days.length, 7);
    assert.ok(Number.isFinite(chart.maxChartValue));
  });

  test('syncState.ts faz merge offline/remoto sem perda de dados e tolera storage corrompido', () => {
    const fakeStorage = {
      map: new Map([['motolucro_pending_sync_v1', '{invalid-json']]),
      getItem(k) {
        return this.map.get(k) ?? null;
      },
      setItem(k, v) {
        this.map.set(k, v);
      },
      removeItem(k) {
        this.map.delete(k);
      },
    };

    const recovered = syncMod.loadPendingSyncState(fakeStorage);
    assert.equal(syncMod.hasPendingSyncChanges(recovered), false);

    const logRemoteKeep = {
      id: '11111111-1111-4111-8111-111111111111',
      log_date: '2026-11-17',
      earnings: 180,
      km_start: 1000,
      km_end: 1100,
      km_total: 100,
      start_time: '',
      end_time: '',
    };
    const logRemoteToDelete = {
      id: '22222222-2222-4222-8222-222222222222',
      log_date: '2026-11-18',
      earnings: 150,
      km_start: 1100,
      km_end: 1200,
      km_total: 100,
      start_time: '',
      end_time: '',
    };
    const logLocalNew = {
      id: '33333333-3333-4333-8333-333333333333',
      log_date: '2026-11-19',
      earnings: 260,
      km_start: 1200,
      km_end: 1330,
      km_total: 130,
      start_time: '09:00',
      end_time: '18:00',
    };

    let pending = syncMod.createEmptyPendingSyncState(null);
    pending = syncMod.markItemUpsert(pending, 'log', logLocalNew.id, null);
    pending = syncMod.markItemDelete(pending, 'log', logRemoteToDelete.id, null);

    const merged = syncMod.mergePendingDataWithRemote(
      {
        settings: validSettings,
        maintenanceItems: validMaint,
        dailyLogs: [logLocalNew],
        unexpectedExpenses: [],
      },
      {
        settings: validSettings,
        maintenanceItems: validMaint,
        dailyLogs: [logRemoteKeep, logRemoteToDelete],
        unexpectedExpenses: [],
      },
      pending,
      'user-uuid-123'
    );

    const mergedIds = merged.dailyLogs.map((l) => l.id);
    assert.deepEqual(mergedIds, [logLocalNew.id, logRemoteKeep.id]);
    assert.deepEqual(merged.pendingSync.upsertLogIds, [logLocalNew.id]);
    assert.deepEqual(merged.pendingSync.deleteLogIds, [logRemoteToDelete.id]);
    assert.equal(merged.pendingSync.pendingUserId, 'user-uuid-123');
  });
});

// ============================================================================
// 6. PARIDADE COM CHECK CONSTRAINTS DO POSTGRES: seedData.ts + dataSanitizers.ts
// ============================================================================
describe('6. Paridade com CHECK constraints do PostgreSQL: seedData.ts & dataSanitizers.ts', () => {
  const HHMM_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

  test('todos os registros demo de src/seedData.ts respeitam 100% das CHECK constraints do Postgres', () => {
    const s = seedMod.DEFAULT_BIKE_SETTINGS;
    assert.ok(typeof s.bike_name === 'string' && s.bike_name.length <= 100);
    assert.ok(s.fuel_consumption_km_l > 0 && s.fuel_consumption_km_l <= 200);
    assert.ok(s.fuel_price_per_liter > 0 && s.fuel_price_per_liter <= 100);

    for (const m of seedMod.DEFAULT_MAINTENANCE_ITEMS) {
      assert.ok(m.name.trim().length > 0 && m.name.length <= 120, `maint.name inválido: ${m.name}`);
      assert.ok(m.cost > 0 && m.cost <= 1000000, `maint.cost fora da faixa: ${m.cost}`);
      assert.ok(m.duration_km > 0 && m.duration_km <= 1000000, `maint.duration_km fora da faixa: ${m.duration_km}`);
      assert.ok(sanitizerMod.sanitizeMaintenanceItem(m) !== null);
    }

    for (const l of seedMod.SEED_DAILY_LOGS) {
      assert.match(l.log_date, /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(l.earnings >= 0 && l.earnings <= 100000);
      assert.ok(l.km_start >= 0 && l.km_start <= 9999999.99);
      assert.ok(l.km_end >= l.km_start && l.km_end <= 9999999.99);
      assert.ok(l.km_total >= 0 && l.km_total <= 9999999.99);
      assert.ok(l.start_time === '' || HHMM_REGEX.test(l.start_time), `start_time inválido: ${l.start_time}`);
      assert.ok(l.end_time === '' || HHMM_REGEX.test(l.end_time), `end_time inválido: ${l.end_time}`);
      assert.ok(!l.notes || l.notes.length <= 500);
      assert.ok(sanitizerMod.sanitizeDailyLog(l) !== null);
    }

    for (const u of seedMod.DEFAULT_UNEXPECTED_EXPENSES) {
      assert.match(u.expense_date, /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(u.description.trim().length > 0 && u.description.length <= 200);
      assert.ok(u.amount > 0 && u.amount <= 1000000);
      assert.ok(sanitizerMod.sanitizeUnexpectedExpense(u) !== null);
    }
  });

  test('parsePositiveDecimal bloqueia sub-centavos (0,001 -> 0.00) que violariam CHECK > 0', () => {
    assert.equal(sanitizerMod.parsePositiveDecimal('0,001', 1000000), null);
    assert.equal(sanitizerMod.parsePositiveDecimal('0.004', 200), null);
    assert.equal(sanitizerMod.parsePositiveDecimal('0', 100), null);
    assert.equal(sanitizerMod.parsePositiveDecimal('-10', 100), null);
    assert.equal(sanitizerMod.parsePositiveDecimal('NaN', 100), null);
    assert.equal(sanitizerMod.parsePositiveDecimal('Infinity', 100), null);
    assert.equal(sanitizerMod.parsePositiveDecimal('100,01', 100), null);

    assert.equal(sanitizerMod.parsePositiveDecimal('0,005', 100), 0.01);
    assert.equal(sanitizerMod.parsePositiveDecimal('0,01', 100), 0.01);
    assert.equal(sanitizerMod.parsePositiveDecimal('35,5', 200), 35.5);
    assert.equal(sanitizerMod.parsePositiveDecimal('1000000', 1000000), 1000000);
  });

  test('dataSanitizers tolera localStorage corrompido (null/{}/[]) e garante conformidade total com CHECK constraints', () => {
    const fallback = seedMod.DEFAULT_BIKE_SETTINGS;
    assert.deepEqual(sanitizerMod.sanitizeBikeSettings(null, fallback), fallback);
    assert.deepEqual(sanitizerMod.sanitizeBikeSettings([], fallback), fallback);
    assert.deepEqual(
      sanitizerMod.sanitizeBikeSettings({ bike_name: 'A'.repeat(200), fuel_consumption_km_l: 0.001, fuel_price_per_liter: -5 }, fallback),
      {
        bike_name: 'A'.repeat(100),
        fuel_consumption_km_l: fallback.fuel_consumption_km_l,
        fuel_price_per_liter: fallback.fuel_price_per_liter,
      }
    );

    // Edge case 0 -> 9999999.99 não pode arredondar km_total para 10000000 (> 9999999.99)
    const extremeLog = sanitizerMod.sanitizeDailyLog({
      id: 'bad-id',
      log_date: '2026-11-19',
      earnings: 999999,
      km_start: 0,
      km_end: 9999999.99,
      km_total: 10000000,
      start_time: '09:40:59',
      end_time: '9:05',
      notes: 'N'.repeat(900),
    });
    assert.ok(extremeLog !== null);
    assert.equal(extremeLog.earnings, 100000);
    assert.equal(extremeLog.km_total, 9999999.99);
    assert.equal(extremeLog.start_time, '09:40');
    assert.equal(extremeLog.end_time, '09:05');
    assert.equal(extremeLog.notes.length, 500);

    assert.equal(sanitizerMod.normalizeTimeHHMM('25:99'), '');
    assert.equal(sanitizerMod.normalizeTimeHHMM('09:40:00'), '09:40');
    assert.equal(sanitizerMod.sanitizeMaintenanceItem({ name: '   ', cost: 10, duration_km: 100 }), null);
    assert.equal(sanitizerMod.sanitizeMaintenanceItem({ name: 'Óleo', cost: 0.001, duration_km: 1000 }), null);
    assert.equal(sanitizerMod.sanitizeUnexpectedExpense({ expense_date: '2026-11-19', description: 'Pneu', amount: 0.001 }), null);
  });
});
