import {
  calculateDayMetrics,
  calculatePeriodSummary,
} from './calculations';
import {
  BikeSettings,
  DailyLog,
  MaintenanceItem,
  UnexpectedExpense,
} from './types';

export interface DashboardGoals {
  /** Faturamento bruto mínimo desejado por dia trabalhado (ex.: 200) */
  dailyTarget: number;
  /** Dias da semana trabalhados no formato JS getDay(): 0=Dom, 1=Seg ... 6=Sáb */
  workdays: number[];
}

export const DEFAULT_DASHBOARD_GOALS: DashboardGoals = {
  dailyTarget: 200,
  workdays: [1, 2, 3, 4, 5], // Seg a Sex
};

export interface WorkdayOption {
  /** Valor JS getDay() */
  dayIndex: number;
  /** Letra curta exibida na bolinha */
  letter: string;
  /** Abreviação de 3 letras */
  shortLabel: string;
  /** Nome completo para acessibilidade */
  fullName: string;
}

/** Ordem de exibição brasileira: Seg → Dom */
export const WORKDAY_OPTIONS: ReadonlyArray<WorkdayOption> = [
  { dayIndex: 1, letter: 'S', shortLabel: 'Seg', fullName: 'Segunda-feira' },
  { dayIndex: 2, letter: 'T', shortLabel: 'Ter', fullName: 'Terça-feira' },
  { dayIndex: 3, letter: 'Q', shortLabel: 'Qua', fullName: 'Quarta-feira' },
  { dayIndex: 4, letter: 'Q', shortLabel: 'Qui', fullName: 'Quinta-feira' },
  { dayIndex: 5, letter: 'S', shortLabel: 'Sex', fullName: 'Sexta-feira' },
  { dayIndex: 6, letter: 'S', shortLabel: 'Sáb', fullName: 'Sábado' },
  { dayIndex: 0, letter: 'D', shortLabel: 'Dom', fullName: 'Domingo' },
];

export type MonthRelation = 'past' | 'current' | 'future';
export type NetMarginSource = 'month' | 'history' | 'none';

export interface MonthlyForecast {
  monthStr: string;
  relation: MonthRelation;
  dailyTarget: number;
  totalWorkdaysInMonth: number;
  remainingWorkdays: number;
  todayAlreadyLogged: boolean;
  loggedDaysCount: number;
  /** Meta mensal = totalWorkdaysInMonth × dailyTarget */
  monthlyTarget: number;
  /** Faturamento bruto real já lançado no mês */
  actualGross: number;
  /** Lucro líquido real já apurado no mês */
  actualNet: number;
  /** Custos reais acumulados no mês */
  actualCost: number;
  /** Potencial bruto restante = remainingWorkdays × dailyTarget */
  remainingPotentialGross: number;
  /** Projeção de fechamento bruto do mês */
  projectedGross: number;
  /** Projeção de lucro líquido (no bolso) aplicando margem operacional real */
  projectedNet: number | null;
  /** Margem operacional líquida estimada (0..1) */
  estimatedNetMarginRatio: number | null;
  netMarginSource: NetMarginSource;
  /** Quanto falta (ou sobra, se <= 0) para bater monthlyTarget */
  gapToTarget: number;
  /** Valor diário necessário nos dias úteis restantes para atingir monthlyTarget */
  requiredPerRemainingDay: number | null;
  /** Percentual real já atingido em relação à meta mensal (0..100+) */
  actualProgressPercent: number;
}

export interface WeeklyBarDay {
  dateStr: string;
  shortLabel: string;
  dateShort: string;
  fullLabel: string;
  isToday: boolean;
  isFuture: boolean;
  isWorkday: boolean;
  hasLog: boolean;
  grossEarnings: number;
  grossPerKm: number;
  totalCost: number;
  netProfit: number;
  kmRodado: number;
  hitTarget: boolean;
  /** Altura relativa em % (0..100) dentro do gráfico */
  heightPercent: number;
}

export interface WeeklyChartData {
  weekOffset: number;
  startDateStr: string;
  endDateStr: string;
  rangeLabel: string;
  weekTitle: string;
  days: WeeklyBarDay[];
  totalGross: number;
  totalNet: number;
  totalCost: number;
  totalKm: number;
  daysLogged: number;
  daysHitTarget: number;
  dailyTarget: number;
  maxChartValue: number;
  targetLinePercent: number;
}

function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function formatDateYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDateDM(date: Date): string {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}`;
}

const MONTH_SHORT_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
] as const;

export function formatMonthLabelPT(monthStr: string): string {
  const [yearStr, monthNumStr] = monthStr.split('-');
  const idx = Number(monthNumStr) - 1;
  const monthName = MONTH_SHORT_PT[idx] ?? monthNumStr;
  return `${monthName}/${yearStr}`;
}

export function shiftMonthStr(monthStr: string, deltaMonths: number): string {
  const [year, month] = monthStr.split('-').map(Number);
  const d = new Date(year, (month || 1) - 1 + deltaMonths, 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function calculateMonthlyForecast(
  monthStr: string,
  todayStr: string,
  logs: DailyLog[],
  settings: BikeSettings,
  maintenanceItems: MaintenanceItem[],
  unexpectedExpenses: UnexpectedExpense[],
  goals: DashboardGoals
): MonthlyForecast {
  const [year, month] = monthStr.split('-').map(Number);
  const safeYear = year || new Date().getFullYear();
  const safeMonth = month || new Date().getMonth() + 1;
  const daysInMonth = new Date(safeYear, safeMonth, 0).getDate();

  const currentMonthStr = todayStr.slice(0, 7);
  const relation: MonthRelation =
    monthStr === currentMonthStr
      ? 'current'
      : monthStr < currentMonthStr
        ? 'past'
        : 'future';

  const workdaysSet = new Set(
    goals.workdays.length > 0 ? goals.workdays : DEFAULT_DASHBOARD_GOALS.workdays
  );
  const dailyTarget =
    Number.isFinite(goals.dailyTarget) && goals.dailyTarget > 0
      ? goals.dailyTarget
      : DEFAULT_DASHBOARD_GOALS.dailyTarget;

  const monthLogs = logs.filter((l) => l.log_date.startsWith(monthStr));
  const summary = calculatePeriodSummary(
    monthLogs,
    settings,
    maintenanceItems,
    unexpectedExpenses,
    monthStr
  );

  // Hoje só sai da contagem de dias restantes se já tiver faturamento registrado (> 0)
  const todayAlreadyLogged =
    relation === 'current' &&
    monthLogs.some((l) => l.log_date === todayStr && (l.earnings || 0) > 0);

  let totalWorkdaysInMonth = 0;
  let remainingWorkdays = 0;
  const todayDayNum = Number(todayStr.slice(8, 10)) || 1;
  const remainingStartDay = todayAlreadyLogged ? todayDayNum + 1 : todayDayNum;

  for (let day = 1; day <= daysInMonth; day += 1) {
    const weekday = new Date(safeYear, safeMonth - 1, day).getDay();
    if (!workdaysSet.has(weekday)) continue;
    totalWorkdaysInMonth += 1;
    if (relation === 'future' || (relation === 'current' && day >= remainingStartDay)) {
      remainingWorkdays += 1;
    }
  }

  const monthlyTarget = totalWorkdaysInMonth * dailyTarget;
  const actualGross = summary.totalGross;
  const actualNet = summary.netProfit;
  const actualCost = summary.totalCost;
  const remainingPotentialGross = relation === 'past' ? 0 : remainingWorkdays * dailyTarget;
  const projectedGross = relation === 'past' ? actualGross : actualGross + remainingPotentialGross;

  // Margem operacional (combustível + peças escalam com futuros dias; imprevisto já está em actualNet)
  let estimatedNetMarginRatio: number | null = null;
  let netMarginSource: NetMarginSource = 'none';

  if (actualGross > 0) {
    const operationalCost = summary.totalFuel + summary.totalMaint;
    estimatedNetMarginRatio = clamp01((actualGross - operationalCost) / actualGross);
    netMarginSource = 'month';
  } else if (logs.length > 0) {
    const allSummary = calculatePeriodSummary(
      logs,
      settings,
      maintenanceItems,
      [],
      'all'
    );
    if (allSummary.totalGross > 0) {
      const operationalCost = allSummary.totalFuel + allSummary.totalMaint;
      estimatedNetMarginRatio = clamp01(
        (allSummary.totalGross - operationalCost) / allSummary.totalGross
      );
      netMarginSource = 'history';
    }
  }

  const projectedNet =
    relation === 'past'
      ? actualNet
      : estimatedNetMarginRatio !== null
        ? actualNet + remainingPotentialGross * estimatedNetMarginRatio
        : null;

  const gapToTarget = monthlyTarget - actualGross;
  const requiredPerRemainingDay =
    relation !== 'past' && gapToTarget > 0 && remainingWorkdays > 0
      ? gapToTarget / remainingWorkdays
      : null;

  const actualProgressPercent =
    monthlyTarget > 0 ? (actualGross / monthlyTarget) * 100 : 0;

  return {
    monthStr,
    relation,
    dailyTarget,
    totalWorkdaysInMonth,
    remainingWorkdays,
    todayAlreadyLogged,
    loggedDaysCount: monthLogs.length,
    monthlyTarget,
    actualGross,
    actualNet,
    actualCost,
    remainingPotentialGross,
    projectedGross,
    projectedNet,
    estimatedNetMarginRatio,
    netMarginSource,
    gapToTarget,
    requiredPerRemainingDay,
    actualProgressPercent,
  };
}

export function calculateWeeklyChart(
  todayStr: string,
  weekOffset: number,
  logs: DailyLog[],
  settings: BikeSettings,
  maintenanceItems: MaintenanceItem[],
  unexpectedExpenses: UnexpectedExpense[],
  goals: DashboardGoals
): WeeklyChartData {
  const safeWeekOffset = Number.isFinite(weekOffset) ? Math.trunc(weekOffset) : 0;
  const dailyTarget =
    Number.isFinite(goals.dailyTarget) && goals.dailyTarget > 0
      ? goals.dailyTarget
      : DEFAULT_DASHBOARD_GOALS.dailyTarget;
  const workdaysSet = new Set(
    goals.workdays.length > 0 ? goals.workdays : DEFAULT_DASHBOARD_GOALS.workdays
  );

  const todayDate = parseLocalDate(todayStr);
  const jsDay = todayDate.getDay(); // 0=Dom, 1=Seg ... 6=Sáb
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;

  const monday = new Date(
    todayDate.getFullYear(),
    todayDate.getMonth(),
    todayDate.getDate() + diffToMonday + safeWeekOffset * 7
  );

  const rawDays: Array<Omit<WeeklyBarDay, 'heightPercent'>> = [];
  let totalGross = 0;
  let totalNet = 0;
  let totalCost = 0;
  let totalKm = 0;
  let daysLogged = 0;
  let daysHitTarget = 0;

  for (let i = 0; i < 7; i += 1) {
    const currentDate = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + i
    );
    const dateStr = formatDateYMD(currentDate);
    const dayMeta = WORKDAY_OPTIONS[i];
    const dayLogs = logs.filter((l) => l.log_date === dateStr);

    let grossEarnings = 0;
    let dayFuelAndMaint = 0;
    let kmRodado = 0;

    for (const log of dayLogs) {
      const m = calculateDayMetrics(log, settings, maintenanceItems, []);
      grossEarnings += m.grossEarnings;
      dayFuelAndMaint += m.fuelCost + m.maintenanceCost;
      kmRodado += m.kmRodado;
    }

    const dayUnexpected = unexpectedExpenses
      .filter((u) => u.expense_date === dateStr)
      .reduce((acc, cur) => acc + (Number.isFinite(cur.amount) && cur.amount > 0 ? cur.amount : 0), 0);

    const hasLog = dayLogs.length > 0;
    const dayTotalCost = dayFuelAndMaint + (hasLog ? dayUnexpected : 0);
    const netProfit = hasLog ? grossEarnings - dayTotalCost : 0;
    const hitTarget = hasLog && grossEarnings >= dailyTarget;

    if (hasLog) {
      daysLogged += 1;
      totalGross += grossEarnings;
      totalCost += dayTotalCost;
      totalNet += netProfit;
      totalKm += kmRodado;
      if (hitTarget) daysHitTarget += 1;
    } else if (dayUnexpected > 0) {
      // Imprevisto num dia sem corrida ainda impacta custo líquido da semana
      totalCost += dayUnexpected;
      totalNet -= dayUnexpected;
    }

    rawDays.push({
      dateStr,
      shortLabel: dayMeta.shortLabel,
      dateShort: formatDateDM(currentDate),
      fullLabel: `${dayMeta.shortLabel}, ${formatDateDM(currentDate)}`,
      isToday: dateStr === todayStr,
      isFuture: dateStr > todayStr,
      isWorkday: workdaysSet.has(currentDate.getDay()),
      hasLog,
      grossEarnings,
      grossPerKm: kmRodado > 0 ? grossEarnings / kmRodado : 0,
      totalCost: hasLog ? dayTotalCost : dayUnexpected,
      netProfit: hasLog ? netProfit : -dayUnexpected,
      kmRodado,
      hitTarget,
    });
  }

  const maxGross = rawDays.reduce((max, d) => Math.max(max, d.grossEarnings), 0);
  const maxChartValue = Math.max(dailyTarget * 1.25, maxGross * 1.18, 100);
  const targetLinePercent = Math.min(86, Math.max(8, (dailyTarget / maxChartValue) * 100));

  const days: WeeklyBarDay[] = rawDays.map((d) => ({
    ...d,
    heightPercent:
      d.grossEarnings > 0
        ? Math.min(88, Math.max(6, (d.grossEarnings / maxChartValue) * 100))
        : 0,
  }));

  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  const rangeLabel = `${formatDateDM(monday)} – ${formatDateDM(sunday)}`;
  const weekTitle =
    safeWeekOffset === 0
      ? 'Esta semana'
      : safeWeekOffset === -1
        ? 'Semana passada'
        : `Semana ${rangeLabel}`;

  return {
    weekOffset: safeWeekOffset,
    startDateStr: formatDateYMD(monday),
    endDateStr: formatDateYMD(sunday),
    rangeLabel,
    weekTitle,
    days,
    totalGross,
    totalNet,
    totalCost,
    totalKm,
    daysLogged,
    daysHitTarget,
    dailyTarget,
    maxChartValue,
    targetLinePercent,
  };
}
