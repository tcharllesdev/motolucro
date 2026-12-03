import { BikeSettings, DailyLog, MaintenanceItem, UnexpectedExpense } from '../types';
import { ensureValidUuid } from '../calculations';

export const MAX_BIKE_NAME_LEN = 100;
export const MAX_FUEL_CONSUMPTION = 200;
export const MAX_FUEL_PRICE = 100;
export const MAX_KM_ODOMETER = 9999999.99;
export const MAX_DAILY_EARNINGS = 100000;
export const MAX_DAILY_NOTES_LEN = 500;
export const MAX_MAINT_NAME_LEN = 120;
export const MAX_MAINT_COST = 1000000;
export const MAX_MAINT_DURATION = 1000000;
export const MAX_UNEXP_DESC_LEN = 200;
export const MAX_UNEXP_AMOUNT = 1000000;

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_HHMM_REGEX = /^([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/;

export function roundTo2(value: number): number {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Converte string decimal (vírgula ou ponto), arredonda para 2 casas decimais
 * (numeric(10,2) do PostgreSQL) ANTES de validar > 0 e <= max.
 * Evita que entradas como "0,001" passem em > 0 e sejam enviadas como 0.00.
 */
export function parsePositiveDecimal(raw: string, max: number): number | null {
  if (typeof raw !== 'string') return null;
  const parsed = parseFloat(raw.trim().replace(',', '.'));
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > max) return null;
  const rounded = roundTo2(parsed);
  if (!Number.isFinite(rounded) || rounded <= 0 || rounded > max) return null;
  return rounded;
}

export function normalizeTimeHHMM(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const match = trimmed.match(TIME_HHMM_REGEX);
  if (!match) return '';
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

export function sanitizeBikeSettings(raw: unknown, fallback: BikeSettings): BikeSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...fallback };
  }
  const obj = raw as Partial<BikeSettings>;
  const rawName = typeof obj.bike_name === 'string' ? obj.bike_name.trim().slice(0, MAX_BIKE_NAME_LEN) : '';
  const bike_name = rawName || fallback.bike_name;

  const rawCons = Number(obj.fuel_consumption_km_l);
  const roundedCons = Number.isFinite(rawCons) ? roundTo2(rawCons) : NaN;
  const fuel_consumption_km_l =
    Number.isFinite(roundedCons) && roundedCons > 0 && roundedCons <= MAX_FUEL_CONSUMPTION
      ? roundedCons
      : fallback.fuel_consumption_km_l;

  const rawPrice = Number(obj.fuel_price_per_liter);
  const roundedPrice = Number.isFinite(rawPrice) ? roundTo2(rawPrice) : NaN;
  const fuel_price_per_liter =
    Number.isFinite(roundedPrice) && roundedPrice > 0 && roundedPrice <= MAX_FUEL_PRICE
      ? roundedPrice
      : fallback.fuel_price_per_liter;

  return {
    bike_name,
    fuel_consumption_km_l,
    fuel_price_per_liter,
  };
}

export function sanitizeMaintenanceItem(raw: unknown): MaintenanceItem | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Partial<MaintenanceItem>;
  const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, MAX_MAINT_NAME_LEN) : '';
  const cost = Number.isFinite(Number(obj.cost)) ? roundTo2(Number(obj.cost)) : NaN;
  const duration_km = Number.isFinite(Number(obj.duration_km)) ? roundTo2(Number(obj.duration_km)) : NaN;
  if (
    !name ||
    !Number.isFinite(cost) ||
    cost <= 0 ||
    cost > MAX_MAINT_COST ||
    !Number.isFinite(duration_km) ||
    duration_km <= 0 ||
    duration_km > MAX_MAINT_DURATION
  ) {
    return null;
  }
  return {
    id: ensureValidUuid(typeof obj.id === 'string' ? obj.id : null),
    name,
    cost,
    duration_km,
  };
}

export function sanitizeDailyLog(raw: unknown): DailyLog | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Partial<DailyLog>;
  const log_date = typeof obj.log_date === 'string' ? obj.log_date.trim() : '';
  if (!ISO_DATE_REGEX.test(log_date)) return null;

  const earningsRaw = Number(obj.earnings);
  const earnings = Number.isFinite(earningsRaw)
    ? Math.max(0, Math.min(MAX_DAILY_EARNINGS, roundTo2(earningsRaw)))
    : 0;

  const kmStartRaw = Number(obj.km_start);
  const km_start = Number.isFinite(kmStartRaw)
    ? Math.max(0, Math.min(MAX_KM_ODOMETER, roundTo2(kmStartRaw)))
    : 0;

  const kmEndRaw = Number(obj.km_end);
  const km_end = Number.isFinite(kmEndRaw)
    ? Math.max(km_start, Math.min(MAX_KM_ODOMETER, roundTo2(kmEndRaw)))
    : km_start;

  const kmTotalRaw = Number(obj.km_total);
  const computedDiff = Math.min(MAX_KM_ODOMETER, Number(Math.max(0, km_end - km_start).toFixed(1)));
  const km_total =
    Number.isFinite(kmTotalRaw) && kmTotalRaw >= 0 && kmTotalRaw <= MAX_KM_ODOMETER
      ? roundTo2(kmTotalRaw)
      : computedDiff;

  const notes =
    typeof obj.notes === 'string' ? obj.notes.slice(0, MAX_DAILY_NOTES_LEN) : '';

  return {
    id: ensureValidUuid(typeof obj.id === 'string' ? obj.id : null),
    log_date,
    earnings,
    km_start,
    km_end,
    km_total,
    start_time: normalizeTimeHHMM(obj.start_time),
    end_time: normalizeTimeHHMM(obj.end_time),
    notes,
  };
}

export function sanitizeUnexpectedExpense(raw: unknown): UnexpectedExpense | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Partial<UnexpectedExpense>;
  const expense_date = typeof obj.expense_date === 'string' ? obj.expense_date.trim() : '';
  const description =
    typeof obj.description === 'string' ? obj.description.trim().slice(0, MAX_UNEXP_DESC_LEN) : '';
  const amount = Number.isFinite(Number(obj.amount)) ? roundTo2(Number(obj.amount)) : NaN;

  if (
    !ISO_DATE_REGEX.test(expense_date) ||
    !description ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    amount > MAX_UNEXP_AMOUNT
  ) {
    return null;
  }

  return {
    id: ensureValidUuid(typeof obj.id === 'string' ? obj.id : null),
    expense_date,
    description,
    amount,
  };
}
