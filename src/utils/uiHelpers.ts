import { formatBRL, GrossPerKmTier } from '../calculations';

const SHORT_WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'] as const;

export function formatDateShort(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}`;
}

export function getShortWeekday(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return '';
  const [year, month, day] = parts.map(Number);
  if (!year || !month || !day) return '';
  const date = new Date(year, month - 1, day);
  return SHORT_WEEKDAYS[date.getDay()] ?? '';
}

function getYesterdayStr(todayStr: string): string {
  const parts = todayStr.split('-').map(Number);
  if (parts.length !== 3) return '';
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDateChipLabel(dateStr: string, todayStr: string): string {
  if (!dateStr) return 'Escolher data';
  const short = formatDateShort(dateStr);
  if (dateStr === todayStr) return `Hoje, ${short}`;
  if (dateStr === getYesterdayStr(todayStr)) return `Ontem, ${short}`;
  const todayYear = todayStr.slice(0, 4);
  const dateYear = dateStr.slice(0, 4);
  if (dateYear && todayYear && dateYear !== todayYear) {
    return `${short}/${dateYear.slice(2)}`;
  }
  return short;
}

export function formatSignedBRL(value: number): string {
  if (!Number.isFinite(value) || value === 0) return formatBRL(0);
  if (value > 0) return `+${formatBRL(value)}`;
  return `-${formatBRL(Math.abs(value))}`;
}

export function formatKmValue(km: number): string {
  if (!Number.isFinite(km)) return '0';
  return Number.isInteger(km) ? km.toLocaleString('pt-BR') : km.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export function getGrossPerKmTierMeta(tier: GrossPerKmTier): {
  label: string;
  textClass: string;
} {
  if (tier === 'high') {
    return { label: 'Bom', textClass: 'text-primary' };
  }
  if (tier === 'medium') {
    return { label: 'Médio', textClass: 'text-cost' };
  }
  return { label: 'Baixo', textClass: 'text-loss' };
}

export function extractRawErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  if (
    typeof err === 'object' &&
    err !== null &&
    'message' in err &&
    typeof (err as { message: unknown }).message === 'string'
  ) {
    return (err as { message: string }).message;
  }
  return String(err ?? '');
}

export function formatAuthError(err: unknown): string {
  const raw = extractRawErrorMessage(err).toLowerCase();

  if (raw.includes('invalid login credentials') || raw.includes('invalid_credentials')) {
    return 'E-mail ou senha incorretos. Confira e tente de novo.';
  }
  if (raw.includes('user already registered') || raw.includes('already been registered')) {
    return 'Esse e-mail já tem conta. Troque para “Entrar”.';
  }
  if (raw.includes('email not confirmed')) {
    return 'Confirme seu e-mail no link que enviamos antes de entrar.';
  }
  if (raw.includes('password should be at least') || raw.includes('weak_password')) {
    return 'A senha precisa ter pelo menos 8 caracteres.';
  }
  if (raw.includes('unable to validate email') || raw.includes('invalid email')) {
    return 'Confira se o e-mail foi digitado certinho.';
  }
  if (raw.includes('rate limit') || raw.includes('too many requests')) {
    return 'Muitas tentativas seguidas. Espere um pouco e tente de novo.';
  }
  if (
    raw.includes('failed to fetch') ||
    raw.includes('networkerror') ||
    raw.includes('load failed') ||
    raw.includes('network request failed')
  ) {
    return 'Não deu para conectar agora. Confira a internet e tente de novo.';
  }

  return 'Não foi possível concluir agora. Confira os dados e tente de novo.';
}

export function formatCloudSyncFailure(): string {
  return 'Salvo neste aparelho, mas sem conexão com a nuvem agora. Você pode subir depois.';
}
