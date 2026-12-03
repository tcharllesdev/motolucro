import {
  computeDaySummaryMetrics,
  escapeHtml,
  evaluateEarningsExpression,
  parseDailyLogMessage,
  parseDateToken,
  parseTelegramCommand,
} from './parser.ts';

function assert(condition: boolean, message: string): void {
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

const FIXED_NOW = new Date('2026-11-19T15:00:00Z');

Deno.test('parser Telegram (Deno): rejeita payloads gigantes e ReDoS em < 50ms', () => {
  const payloads = [
    'A'.repeat(100_000),
    'km inicial '.repeat(5_000) + '100',
    '10490 ' + ' '.repeat(50_000) + '10620 250',
    '10490 10620 =' + '1+'.repeat(5_000) + '1',
  ];

  for (const payload of payloads) {
    const start = performance.now();
    const res = parseDailyLogMessage(payload, FIXED_NOW);
    const elapsed = performance.now() - start;
    assertEquals(res.ok, false);
    assert(elapsed < 50, `Tempo excessivo no Deno: ${elapsed.toFixed(2)}ms`);
  }
});

Deno.test('parser Telegram (Deno): rejeita valores negativos, NaN, Infinity e datas impossíveis', () => {
  const invalidMessages = [
    '10620 10490 250',
    '10490 10620 -10',
    '10490 10620 100000,01',
    '10490 10620 NaN',
    '10490 10620 Infinity',
    'data: 2026-02-31, km inicial: 100, km final: 200, valor: 150',
    'data: 0001-01-01, km inicial: 100, km final: 200, valor: 150',
  ];
  for (const msg of invalidMessages) {
    assertEquals(parseDailyLogMessage(msg, FIXED_NOW).ok, false, `Mensagem deveria falhar: ${msg}`);
  }
  assertEquals(parseDateToken('2026-02-30', '2026-11-19'), null);
  assertEquals(parseDateToken('29/02/2025', '2026-11-19'), null);
  assertEquals(parseDateToken('29/02/2024', '2026-11-19'), '2024-02-29');
});

Deno.test('parser Telegram (Deno): escapeHtml protege contra HTML injection', () => {
  const escaped = escapeHtml(`<b onclick="x">'test' & 1</b>`);
  assertEquals(escaped, '&lt;b onclick=&quot;x&quot;&gt;&#39;test&#39; &amp; 1&lt;/b&gt;');
});

Deno.test('parser Telegram (Deno): aceita lançamentos válidos e comandos oficiais', () => {
  const res = parseDailyLogMessage('18/11 10490 10620 =120+85,50 09:40 18:20', FIXED_NOW);
  assertEquals(res.ok, true);
  if (res.ok) {
    assertEquals(res.data.logDate, '2026-11-18');
    assertEquals(res.data.kmTotal, 130);
    assertEquals(res.data.earnings, 205.5);
    assertEquals(res.data.startTime, '09:40');
    assertEquals(res.data.endTime, '18:20');
  }

  assertEquals(evaluateEarningsExpression('=120+85,50').value, 205.5);
  assertEquals(parseTelegramCommand('/vincular ab12cd34ef'), {
    type: 'vincular',
    code: 'AB12CD34EF',
  });
  assertEquals(parseTelegramCommand('  /vincular    ab12cd34ef  extra '), {
    type: 'vincular',
    code: 'AB12CD34EF',
  });
  assertEquals(parseTelegramCommand('/start'), {
    type: 'start',
    code: null,
  });
  assertEquals(parseTelegramCommand('/hoje'), null);
  assertEquals(parseDailyLogMessage('/hoje', FIXED_NOW).ok, false);
  assertEquals(parseDailyLogMessage('10000 10000,04 50', FIXED_NOW).ok, false);
  assertEquals(parseDailyLogMessage('0 9999999,99 250', FIXED_NOW).ok, false);

  const safeMetrics = computeDaySummaryMetrics(
    Number.NaN,
    Number.POSITIVE_INFINITY,
    { fuel_consumption_km_l: 0, fuel_price_per_liter: Number.NaN },
    [{ cost: Number.NaN, duration_km: 0 }],
    Number.NaN
  );
  assert(Number.isFinite(safeMetrics.netProfit), 'netProfit deve ser finito');
  assert(Number.isFinite(safeMetrics.totalCost), 'totalCost deve ser finito');
});
