import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import {
  BikeSettings,
  DailyLog,
  MaintenanceItem,
  TelegramLink,
  UnexpectedExpense,
} from './types';
import {
  DEFAULT_BIKE_SETTINGS,
  DEFAULT_MAINTENANCE_ITEMS,
  DEFAULT_UNEXPECTED_EXPENSES,
  SEED_DAILY_LOGS,
} from './seedData';
import {
  calcFuelCostPerKm,
  calcMaintenanceCostPerKm,
  calculateDayMetrics,
  calculatePeriodSummary,
  ensureValidUuid,
  formatBRL,
  generateUuid,
  getLocalTodayStr,
  sortDailyLogsDesc,
} from './calculations';
import { getSupabaseClient, getSupabaseCredentials } from './supabaseClient';
import {
  MAX_EARNINGS_VALUE,
  evaluateEarningsExpression,
  formatEarningsInputValue,
} from './earningsExpression';
import {
  LS_LOGS_KEY,
  LS_MAINT_KEY,
  LS_SETTINGS_KEY,
  LS_UNEXPECTED_KEY,
  PendingSyncState,
  clearItemDelete,
  clearItemUpsert,
  clearPendingSyncState,
  clearSettingsDirty,
  countPendingSyncChanges,
  detectChangesAgainstDemo,
  hasPendingSyncChanges,
  initializePendingSyncState,
  markItemDelete,
  markItemUpsert,
  markSettingsDirty,
  mergePendingDataWithRemote,
  savePendingSyncState,
  setPendingUserId,
} from './syncState';
import { useTheme } from './hooks/useTheme';
import { useDashboardGoals } from './hooks/useDashboardGoals';
import { useOnboarding } from './hooks/useOnboarding';
import {
  OnboardingStepConfig,
  OnboardingTour,
} from './components/onboarding/OnboardingTour';
import {
  calculateMonthlyForecast,
  calculateWeeklyChart,
  shiftMonthStr,
} from './dashboardCalculations';
import { AppHeader } from './components/layout/AppHeader';
import { BottomNav, MainTabType } from './components/layout/BottomNav';
import { SaveToast, UndoToast } from './components/ui/UndoToast';
import { DailyEntryView } from './features/daily-entry/DailyEntryView';
import { DashboardView } from './features/dashboard/DashboardView';
import { HistoryView } from './features/history/HistoryView';
import { CostsSubTab, CostsView } from './features/costs/CostsView';
import { AccountView } from './features/account/AccountView';
import { AuthStatusMessage } from './features/account/CloudSyncCard';
import {
  formatAuthError,
  formatCloudSyncFailure,
  formatDateShort,
} from './utils/uiHelpers';
import {
  DEFAULT_TELEGRAM_CODE_LENGTH,
  generateTelegramPairingCode,
  sanitizeTelegramBotUsername,
} from './utils/telegramSecurity';
import {
  MAX_BIKE_NAME_LEN,
  MAX_DAILY_NOTES_LEN,
  MAX_FUEL_CONSUMPTION,
  MAX_FUEL_PRICE,
  MAX_KM_ODOMETER,
  MAX_MAINT_COST,
  MAX_MAINT_DURATION,
  MAX_MAINT_NAME_LEN,
  MAX_UNEXP_AMOUNT,
  MAX_UNEXP_DESC_LEN,
  normalizeTimeHHMM,
  parsePositiveDecimal,
  roundTo2,
  sanitizeBikeSettings,
  sanitizeDailyLog,
  sanitizeMaintenanceItem,
  sanitizeUnexpectedExpense,
} from './utils/dataSanitizers';

const LS_LEGACY_SUPABASE_URL_KEY = 'motolucro_supabase_url';
const LS_LEGACY_SUPABASE_ANON_KEY = 'motolucro_supabase_anon_key';

type ViewType = MainTabType | 'conta';

interface UndoPayload {
  toastId: number;
  kind: 'log' | 'maint' | 'unexp';
  message: string;
  item: DailyLog | MaintenanceItem | UnexpectedExpense;
}

function getTelegramBotUsername(): string {
  return sanitizeTelegramBotUsername(import.meta.env.VITE_TELEGRAM_BOT_USERNAME);
}

function formatTelegramTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fallback abaixo
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function getCurrentTimeHHMM(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatDecimalForInput(value: number): string {
  if (!Number.isFinite(value)) return '';
  return String(value).replace('.', ',');
}

function createDemoSettings(): BikeSettings {
  return { ...DEFAULT_BIKE_SETTINGS };
}

function createDemoMaintenanceItems(): MaintenanceItem[] {
  return DEFAULT_MAINTENANCE_ITEMS.map((item) => ({ ...item, id: ensureValidUuid(item.id) }));
}

function createDemoDailyLogs(): DailyLog[] {
  return sortDailyLogsDesc(SEED_DAILY_LOGS.map((log) => ({ ...log, id: ensureValidUuid(log.id) })));
}

function createDemoUnexpectedExpenses(): UnexpectedExpense[] {
  return DEFAULT_UNEXPECTED_EXPENSES.map((u) => ({ ...u, id: ensureValidUuid(u.id) }));
}

function areOnlyDemoMaintenance(items: MaintenanceItem[]): boolean {
  if (items.length !== DEFAULT_MAINTENANCE_ITEMS.length) return false;
  return items.every((item, idx) => {
    const demo = DEFAULT_MAINTENANCE_ITEMS[idx];
    return (
      item.name === demo.name &&
      Number(item.cost) === Number(demo.cost) &&
      Number(item.duration_km) === Number(demo.duration_km)
    );
  });
}

function areOnlyDemoRecords(logs: DailyLog[], unexpected: UnexpectedExpense[]): boolean {
  if (unexpected.length > 0 || logs.length !== SEED_DAILY_LOGS.length) {
    return false;
  }
  const sortedSeed = sortDailyLogsDesc(SEED_DAILY_LOGS);
  const sortedLogs = sortDailyLogsDesc(logs);
  return sortedLogs.every((log, idx) => {
    const seed = sortedSeed[idx];
    return (
      log.log_date === seed.log_date &&
      Number(log.earnings) === Number(seed.earnings) &&
      Number(log.km_start) === Number(seed.km_start) &&
      Number(log.km_end) === Number(seed.km_end)
    );
  });
}

export default function App() {
  const { theme, resolvedTheme, setTheme, toggleTheme } = useTheme();
  const onboarding = useOnboarding();
  const {
    goals: dashboardGoals,
    setDailyTarget: setDashboardDailyTarget,
    toggleWorkday: toggleDashboardWorkday,
    resetGoals: resetDashboardGoals,
  } = useDashboardGoals();

  // Navegação principal (4 abas amplas) + tela Conta via Header
  const [activeView, setActiveView] = useState<ViewType>('lancar');
  const [lastMainTab, setLastMainTab] = useState<MainTabType>('lancar');
  const [costsSubTab, setCostsSubTab] = useState<CostsSubTab>('imprevistos');

  // Evita regravar no storage imediatamente após limpar dados no logout
  const skipPersistRef = useRef({
    settings: false,
    maint: false,
    logs: false,
    unexp: false,
  });

  // Invalida respostas assíncronas em voo caso o usuário faça logout durante um pull/fetch
  const authSessionGenerationRef = useRef(0);

  // Estado principal (com fallback imediato para dados salvos no aparelho + dados de exemplo)
  const [settings, setSettings] = useState<BikeSettings>(() => {
    try {
      const saved = localStorage.getItem(LS_SETTINGS_KEY);
      if (!saved) return createDemoSettings();
      return sanitizeBikeSettings(JSON.parse(saved), createDemoSettings());
    } catch {
      return createDemoSettings();
    }
  });

  const [maintenanceItems, setMaintenanceItems] = useState<MaintenanceItem[]>(() => {
    try {
      const saved = localStorage.getItem(LS_MAINT_KEY);
      if (!saved) return createDemoMaintenanceItems();
      const parsed: unknown = JSON.parse(saved);
      if (!Array.isArray(parsed)) return createDemoMaintenanceItems();
      return parsed
        .map((item) => sanitizeMaintenanceItem(item))
        .filter((item): item is MaintenanceItem => item !== null);
    } catch {
      return createDemoMaintenanceItems();
    }
  });

  const [dailyLogs, setDailyLogs] = useState<DailyLog[]>(() => {
    try {
      const saved = localStorage.getItem(LS_LOGS_KEY);
      if (!saved) return createDemoDailyLogs();
      const parsed: unknown = JSON.parse(saved);
      if (!Array.isArray(parsed)) return createDemoDailyLogs();
      return sortDailyLogsDesc(
        parsed
          .map((log) => sanitizeDailyLog(log))
          .filter((log): log is DailyLog => log !== null)
      );
    } catch {
      return createDemoDailyLogs();
    }
  });

  const [unexpectedExpenses, setUnexpectedExpenses] = useState<UnexpectedExpense[]>(() => {
    try {
      const saved = localStorage.getItem(LS_UNEXPECTED_KEY);
      if (!saved) return createDemoUnexpectedExpenses();
      const parsed: unknown = JSON.parse(saved);
      if (!Array.isArray(parsed)) return createDemoUnexpectedExpenses();
      return parsed
        .map((u) => sanitizeUnexpectedExpense(u))
        .filter((u): u is UnexpectedExpense => u !== null);
    } catch {
      return createDemoUnexpectedExpenses();
    }
  });

  // Estado persistido de alterações locais ainda não sincronizadas com a nuvem
  const [pendingSync, setPendingSync] = useState<PendingSyncState>(() =>
    initializePendingSyncState(typeof localStorage !== 'undefined' ? localStorage : null, {
      settings,
      maintenanceItems,
      dailyLogs,
      unexpectedExpenses,
    })
  );
  const pendingSyncRef = useRef<PendingSyncState>(pendingSync);

  function applyPendingSyncUpdate(
    updater: (prev: PendingSyncState) => PendingSyncState,
    persist = true
  ): PendingSyncState {
    const next = updater(pendingSyncRef.current);
    pendingSyncRef.current = next;
    setPendingSync(next);
    if (persist) {
      savePendingSyncState(next);
    }
    return next;
  }

  const pendingCount = useMemo(() => countPendingSyncChanges(pendingSync), [pendingSync]);
  const hasPendingLocalChanges = pendingCount > 0;

  // Lista sempre ordenada da data mais recente para a mais antiga
  const sortedDailyLogs = useMemo(() => sortDailyLogsDesc(dailyLogs), [dailyLogs]);

  // Último KM Final registrado para sugerir automaticamente no KM Inicial
  const latestKmEnd = useMemo(() => {
    for (const log of sortedDailyLogs) {
      if (log.km_end > 0) return log.km_end;
    }
    return 0;
  }, [sortedDailyLogs]);

  // Inputs de texto controlados para Consumo e Preço da Gasolina
  const [fuelConsumptionInput, setFuelConsumptionInput] = useState<string>(() =>
    formatDecimalForInput(settings.fuel_consumption_km_l)
  );
  const [fuelPriceInput, setFuelPriceInput] = useState<string>(() =>
    formatDecimalForInput(settings.fuel_price_per_liter)
  );
  const [hasUnsavedBikeDraft, setHasUnsavedBikeDraft] = useState(false);
  const [settingsSavedToast, setSettingsSavedToast] = useState(false);
  const settingsSavedTimerRef = useRef<number | null>(null);

  // Persistência local automática a cada mudança (tolerante a quota/modo privado)
  useEffect(() => {
    if (skipPersistRef.current.settings) {
      skipPersistRef.current.settings = false;
      return;
    }
    try {
      localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // fallback silencioso se storage estiver indisponível ou cheio
    }
  }, [settings]);

  useEffect(() => {
    if (skipPersistRef.current.maint) {
      skipPersistRef.current.maint = false;
      return;
    }
    try {
      localStorage.setItem(LS_MAINT_KEY, JSON.stringify(maintenanceItems));
    } catch {
      // fallback silencioso se storage estiver indisponível ou cheio
    }
  }, [maintenanceItems]);

  useEffect(() => {
    if (skipPersistRef.current.logs) {
      skipPersistRef.current.logs = false;
      return;
    }
    try {
      localStorage.setItem(LS_LOGS_KEY, JSON.stringify(dailyLogs));
    } catch {
      // fallback silencioso se storage estiver indisponível ou cheio
    }
  }, [dailyLogs]);

  useEffect(() => {
    if (skipPersistRef.current.unexp) {
      skipPersistRef.current.unexp = false;
      return;
    }
    try {
      localStorage.setItem(LS_UNEXPECTED_KEY, JSON.stringify(unexpectedExpenses));
    } catch {
      // fallback silencioso se storage estiver indisponível ou cheio
    }
  }, [unexpectedExpenses]);

  // Estado de Autenticação na Nuvem
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [authEmailInput, setAuthEmailInput] = useState('');
  const [authPasswordInput, setAuthPasswordInput] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authStatus, setAuthStatus] = useState<AuthStatusMessage | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [cloudErrorBanner, setCloudErrorBanner] = useState<string>('');

  // Estado da integração com Bot no Telegram
  const [telegramLink, setTelegramLink] = useState<TelegramLink | null>(null);
  const [telegramLoading, setTelegramLoading] = useState(false);
  const [telegramCode, setTelegramCode] = useState<string | null>(null);
  const [telegramCodeExpiresAt, setTelegramCodeExpiresAt] = useState<string | null>(null);
  const [telegramCopied, setTelegramCopied] = useState(false);
  const [telegramError, setTelegramError] = useState<string>('');
  const [telegramInfo, setTelegramInfo] = useState<string>('');
  const [confirmTelegramDisconnect, setConfirmTelegramDisconnect] = useState(false);
  const [copiedTelegramExample, setCopiedTelegramExample] = useState<string | null>(null);
  const telegramBotUsername = getTelegramBotUsername();

  const isSbConfigured = getSupabaseCredentials().isConfigured;

  // Formulário de Fechamento do Dia (sem 09:40 pré-preenchido e horários recolhidos por padrão)
  const todayStr = getLocalTodayStr();
  const [logDate, setLogDate] = useState(todayStr);
  const [kmStart, setKmStart] = useState<string>(() => (latestKmEnd > 0 ? String(latestKmEnd) : ''));
  const [kmEnd, setKmEnd] = useState('');
  const [earnings, setEarnings] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [showTimes, setShowTimes] = useState(false);
  const [editingMainLogId, setEditingMainLogId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string>('');
  const [saveToast, setSaveToast] = useState<string>('');
  const saveToastTimerRef = useRef<number | null>(null);
  const [highlightKmInherited, setHighlightKmInherited] = useState(false);
  const kmHighlightTimerRef = useRef<number | null>(null);

  // Estado para confirmação de exclusão e Desfazer (Undo)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [undoData, setUndoData] = useState<UndoPayload | null>(null);

  // Estado de Edição Inline em Peças / Manutenção
  const [maintEditId, setMaintEditId] = useState<string | null>(null);
  const [maintEditName, setMaintEditName] = useState('');
  const [maintEditCost, setMaintEditCost] = useState('');
  const [maintEditDuration, setMaintEditDuration] = useState('');
  const [maintEditError, setMaintEditError] = useState('');

  // Estado de Edição Inline em Imprevistos
  const [unexpEditId, setUnexpEditId] = useState<string | null>(null);
  const [unexpEditDate, setUnexpEditDate] = useState('');
  const [unexpEditDesc, setUnexpEditDesc] = useState('');
  const [unexpEditAmount, setUnexpEditAmount] = useState('');
  const [unexpEditError, setUnexpEditError] = useState('');

  // Exibe banner discreto de dados de exemplo somente quando só houver dados demo
  const showDemoBanner = useMemo(
    () => !userId && areOnlyDemoRecords(dailyLogs, unexpectedExpenses),
    [userId, dailyLogs, unexpectedExpenses]
  );

  // Limpa timers ao desmontar
  useEffect(() => {
    return () => {
      if (saveToastTimerRef.current !== null) window.clearTimeout(saveToastTimerRef.current);
      if (kmHighlightTimerRef.current !== null) window.clearTimeout(kmHighlightTimerRef.current);
      if (settingsSavedTimerRef.current !== null) window.clearTimeout(settingsSavedTimerRef.current);
    };
  }, []);

  // Checar sessão na nuvem ao carregar
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;

    client.auth
      .getSession()
      .then(({ data, error }) => {
        if (error) {
          setCloudErrorBanner('Não deu para conferir sua sessão na nuvem agora. Seus dados seguem salvos neste aparelho.');
          return;
        }
        if (data.session?.user) {
          setUserEmail(data.session.user.email ?? 'Logado');
          setUserId(data.session.user.id);
          pullFromSupabase(data.session.user.id);
        }
      })
      .catch(() => {
        setCloudErrorBanner('Não deu para conferir sua sessão na nuvem agora. Seus dados seguem salvos neste aparelho.');
      });

    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUserEmail(session.user.email ?? 'Logado');
        setUserId(session.user.id);
      } else {
        setUserEmail(null);
        setUserId(null);
        setTelegramLink(null);
        setTelegramLoading(false);
        setTelegramCode(null);
        setTelegramCodeExpiresAt(null);
        setTelegramCopied(false);
        setTelegramError('');
        setTelegramInfo('');
        setConfirmTelegramDisconnect(false);
        setCopiedTelegramExample(null);
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [isSbConfigured]);

  useEffect(() => {
    if (activeView === 'conta' && userId) {
      void fetchTelegramLinkStatus(userId, true);
    }
  }, [activeView, userId]);

  function flashSaveToast(message: string) {
    setUndoData(null);
    setSaveToast(message);
    if (saveToastTimerRef.current !== null) {
      window.clearTimeout(saveToastTimerRef.current);
    }
    saveToastTimerRef.current = window.setTimeout(() => {
      setSaveToast('');
    }, 3500);
  }

  function flashKmHighlight() {
    setHighlightKmInherited(true);
    if (kmHighlightTimerRef.current !== null) {
      window.clearTimeout(kmHighlightTimerRef.current);
    }
    kmHighlightTimerRef.current = window.setTimeout(() => {
      setHighlightKmInherited(false);
    }, 2400);
  }

  function flashSettingsSaved() {
    setHasUnsavedBikeDraft(false);
    setSettingsSavedToast(true);
    if (settingsSavedTimerRef.current !== null) {
      window.clearTimeout(settingsSavedTimerRef.current);
    }
    settingsSavedTimerRef.current = window.setTimeout(() => {
      setSettingsSavedToast(false);
    }, 2500);
  }

  async function syncSettingsToSupabase(nextSettings: BikeSettings, showFeedback = true) {
    if (showFeedback) {
      flashSettingsSaved();
    } else {
      setHasUnsavedBikeDraft(false);
    }
    const client = getSupabaseClient();
    if (!client || !userId) return;
    const safeSettings = sanitizeBikeSettings(nextSettings, createDemoSettings());
    try {
      const { error } = await client.from('bike_settings').upsert({
        user_id: userId,
        bike_name: safeSettings.bike_name,
        fuel_consumption_km_l: safeSettings.fuel_consumption_km_l,
        fuel_price_per_liter: safeSettings.fuel_price_per_liter,
        updated_at: new Date().toISOString(),
      });
      if (error) {
        applyPendingSyncUpdate((prev) => markSettingsDirty(prev, userId));
        setCloudErrorBanner(formatCloudSyncFailure());
      } else {
        applyPendingSyncUpdate((prev) => clearSettingsDirty(prev));
        setCloudErrorBanner('');
      }
    } catch {
      applyPendingSyncUpdate((prev) => markSettingsDirty(prev, userId));
      setCloudErrorBanner(formatCloudSyncFailure());
    }
  }

  function commitBikeSettingsFromInputs() {
    const nextConsumption =
      parsePositiveDecimal(fuelConsumptionInput, MAX_FUEL_CONSUMPTION) ??
      settings.fuel_consumption_km_l;
    const nextPrice =
      parsePositiveDecimal(fuelPriceInput, MAX_FUEL_PRICE) ??
      settings.fuel_price_per_liter;
    const nextBikeName =
      settings.bike_name.trim().slice(0, MAX_BIKE_NAME_LEN) || DEFAULT_BIKE_SETTINGS.bike_name;

    const next: BikeSettings = {
      ...settings,
      bike_name: nextBikeName,
      fuel_consumption_km_l: nextConsumption,
      fuel_price_per_liter: nextPrice,
    };
    setSettings(next);
    setFuelConsumptionInput(formatDecimalForInput(nextConsumption));
    setFuelPriceInput(formatDecimalForInput(nextPrice));
    void syncSettingsToSupabase(next, true);
  }

  async function fetchTelegramLinkStatus(
    uid: string,
    silentOnError = false
  ): Promise<{ link: TelegramLink | null; error: string | null }> {
    const client = getSupabaseClient();
    if (!client) return { link: null, error: null };
    const sessionGen = authSessionGenerationRef.current;
    try {
      const { data, error } = await client
        .from('telegram_links')
        .select(
          'user_id, telegram_user_id, telegram_chat_id, telegram_username, telegram_first_name, linked_at'
        )
        .eq('user_id', uid)
        .maybeSingle();

      if (authSessionGenerationRef.current !== sessionGen) {
        return { link: null, error: null };
      }

      if (error) {
        if (!silentOnError) {
          setTelegramError('Não foi possível conferir a conexão com o Telegram agora. Tente de novo.');
        }
        return { link: null, error: error.message };
      }

      const nextLink = data ? (data as TelegramLink) : null;
      setTelegramLink(nextLink);
      if (nextLink) {
        setTelegramCode(null);
        setTelegramCodeExpiresAt(null);
        setTelegramCopied(false);
        setTelegramError('');
        setConfirmTelegramDisconnect(false);
      }
      return { link: nextLink, error: null };
    } catch {
      if (authSessionGenerationRef.current !== sessionGen) {
        return { link: null, error: null };
      }
      if (!silentOnError) {
        setTelegramError('Não deu para conferir o Telegram agora. Confira a internet e tente de novo.');
      }
      return { link: null, error: 'network' };
    }
  }

  async function handleGenerateTelegramCode() {
    const client = getSupabaseClient();
    if (!client || !userId) {
      setTelegramError('Entre na sua conta antes de gerar o código de conexão.');
      return;
    }

    const sessionGen = authSessionGenerationRef.current;
    setTelegramLoading(true);
    setTelegramError('');
    setTelegramInfo('');
    setTelegramCopied(false);

    try {
      const code = generateTelegramPairingCode(DEFAULT_TELEGRAM_CODE_LENGTH);

      const { error: deleteErr } = await client
        .from('telegram_link_codes')
        .delete()
        .eq('user_id', userId)
        .is('used_at', null);

      if (deleteErr) throw deleteErr;

      // Não envia expires_at do cliente: o servidor/trigger define validade oficial de 10 min
      // (elimina falhas por relógio desajustado / clock skew no celular do usuário)
      const { data: insertedCode, error: insertErr } = await client
        .from('telegram_link_codes')
        .insert({
          user_id: userId,
          code,
        })
        .select('expires_at')
        .single();

      if (insertErr) throw insertErr;
      if (authSessionGenerationRef.current !== sessionGen) return;

      const serverExpiresAt =
        typeof insertedCode?.expires_at === 'string' && insertedCode.expires_at
          ? insertedCode.expires_at
          : new Date(Date.now() + 10 * 60 * 1000).toISOString();

      setTelegramCode(code);
      setTelegramCodeExpiresAt(serverExpiresAt);
    } catch {
      if (authSessionGenerationRef.current === sessionGen) {
        setTelegramError('Não deu para gerar o código agora. Confira a internet e tente de novo.');
      }
    } finally {
      if (authSessionGenerationRef.current === sessionGen) {
        setTelegramLoading(false);
      }
    }
  }

  async function handleCopyTelegramCommand() {
    if (!telegramCode) return;
    const command = `/vincular ${telegramCode}`;
    const ok = await copyTextToClipboard(command);
    if (ok) {
      setTelegramCopied(true);
      setTelegramError('');
      window.setTimeout(() => setTelegramCopied(false), 2000);
    } else {
      setTelegramError('Não foi possível copiar automaticamente. Selecione e copie o comando acima.');
    }
  }

  async function handleCopyTelegramExample(text: string) {
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedTelegramExample(text);
      window.setTimeout(() => {
        setCopiedTelegramExample((curr) => (curr === text ? null : curr));
      }, 2000);
    }
  }

  async function handleVerifyTelegramConnection() {
    if (!userId) return;
    setTelegramLoading(true);
    setTelegramError('');
    setTelegramInfo('');
    try {
      const { link, error } = await fetchTelegramLinkStatus(userId, false);
      if (!error) {
        if (link) {
          setTelegramInfo('Telegram conectado com sucesso!');
        } else {
          setTelegramInfo(
            'Ainda não recebemos o comando no bot. Envie no Telegram e toque em verificar de novo.'
          );
        }
      }
    } finally {
      setTelegramLoading(false);
    }
  }

  async function handleDisconnectTelegram() {
    const client = getSupabaseClient();
    if (!client || !userId) return;

    setTelegramLoading(true);
    setTelegramError('');
    setTelegramInfo('');
    try {
      const { error } = await client
        .from('telegram_links')
        .delete()
        .eq('user_id', userId);

      if (error) throw error;

      setTelegramLink(null);
      setTelegramCode(null);
      setTelegramCodeExpiresAt(null);
      setTelegramCopied(false);
      setConfirmTelegramDisconnect(false);
      setTelegramInfo('Telegram desconectado desta conta.');
    } catch {
      setTelegramError('Não deu para desconectar agora. Confira a internet e tente de novo.');
    } finally {
      setTelegramLoading(false);
    }
  }

  async function pullFromSupabase(uid: string, forceOverwriteFromRemote = false) {
    const client = getSupabaseClient();
    if (!client) return;
    const sessionGen = authSessionGenerationRef.current;
    setSyncing(true);
    setCloudErrorBanner('');
    try {
      const currentPending = pendingSyncRef.current;
      const hasPending = hasPendingSyncChanges(currentPending);

      // Se existem alterações locais pertencentes a esta conta, não sobrescreve no pull automático
      if (!forceOverwriteFromRemote && hasPending && currentPending.pendingUserId === uid) {
        await fetchTelegramLinkStatus(uid, true);
        if (authSessionGenerationRef.current !== sessionGen) return;
        setAuthStatus({
          kind: 'warning',
          text: 'Você tem alterações só neste aparelho. Toque em “Subir para nuvem” para salvar tudo.',
        });
        return;
      }

      const [settingsRes, maintRes, logsRes, unexpRes] = await Promise.all([
        client.from('bike_settings').select('*').eq('user_id', uid).maybeSingle(),
        client.from('maintenance_items').select('*').eq('user_id', uid).order('created_at'),
        client.from('daily_logs').select('*').eq('user_id', uid).order('log_date', { ascending: false }),
        client
          .from('unexpected_expenses')
          .select('*')
          .eq('user_id', uid)
          .order('expense_date', { ascending: false }),
      ]);

      if (authSessionGenerationRef.current !== sessionGen) return;

      const firstErr =
        settingsRes.error || maintRes.error || logsRes.error || unexpRes.error;
      if (firstErr) {
        throw new Error(firstErr.message);
      }

      await fetchTelegramLinkStatus(uid, true);
      if (authSessionGenerationRef.current !== sessionGen) return;

      const hasRemoteData =
        Boolean(settingsRes.data) ||
        (maintRes.data && maintRes.data.length > 0) ||
        (logsRes.data && logsRes.data.length > 0) ||
        (unexpRes.data && unexpRes.data.length > 0);

      if (!hasRemoteData) {
        applyPendingSyncUpdate((prev) => {
          if (hasPendingSyncChanges(prev)) {
            return setPendingUserId(prev, uid);
          }
          const diffFromDemo = detectChangesAgainstDemo(
            {
              settings,
              maintenanceItems,
              dailyLogs,
              unexpectedExpenses,
            },
            uid
          );
          return hasPendingSyncChanges(diffFromDemo) ? diffFromDemo : prev;
        });
        setAuthStatus({
          kind: 'info',
          text: 'Conta conectada! Toque em “Subir para nuvem” para enviar os dados deste aparelho.',
        });
        return;
      }

      const remoteSettings: BikeSettings | null = settingsRes.data
        ? {
            bike_name: settingsRes.data.bike_name,
            fuel_consumption_km_l: Number(settingsRes.data.fuel_consumption_km_l),
            fuel_price_per_liter: Number(settingsRes.data.fuel_price_per_liter),
          }
        : null;

      const remoteMaint: MaintenanceItem[] = maintRes.data
        ? maintRes.data.map((m: Record<string, unknown>) => ({
            id: String(m.id),
            name: String(m.name),
            cost: Number(m.cost),
            duration_km: Number(m.duration_km),
          }))
        : [];

      const remoteLogs: DailyLog[] = logsRes.data
        ? sortDailyLogsDesc(
            logsRes.data.map((l: Record<string, unknown>) => ({
              id: String(l.id),
              log_date: String(l.log_date),
              earnings: Number(l.earnings),
              km_start: Number(l.km_start),
              km_end: Number(l.km_end),
              km_total: Number(l.km_total),
              start_time: typeof l.start_time === 'string' ? l.start_time : '',
              end_time: typeof l.end_time === 'string' ? l.end_time : '',
              notes: typeof l.notes === 'string' ? l.notes : '',
            }))
          )
        : [];

      const remoteUnexp: UnexpectedExpense[] = unexpRes.data
        ? unexpRes.data.map((u: Record<string, unknown>) => ({
            id: String(u.id),
            expense_date: String(u.expense_date),
            description: String(u.description),
            amount: Number(u.amount),
          }))
        : [];

      const shouldMergeOfflineChanges =
        !forceOverwriteFromRemote &&
        hasPending &&
        currentPending.pendingUserId === null;

      if (shouldMergeOfflineChanges) {
        const merged = mergePendingDataWithRemote(
          {
            settings,
            maintenanceItems,
            dailyLogs,
            unexpectedExpenses,
          },
          {
            settings: remoteSettings,
            maintenanceItems: remoteMaint,
            dailyLogs: remoteLogs,
            unexpectedExpenses: remoteUnexp,
          },
          currentPending,
          uid
        );

        setSettings(merged.settings);
        setFuelConsumptionInput(formatDecimalForInput(merged.settings.fuel_consumption_km_l));
        setFuelPriceInput(formatDecimalForInput(merged.settings.fuel_price_per_liter));
        setHasUnsavedBikeDraft(false);
        setMaintenanceItems(merged.maintenanceItems);
        setDailyLogs(merged.dailyLogs);
        if (
          !editingMainLogId &&
          !kmEnd &&
          !earnings &&
          merged.dailyLogs.length > 0 &&
          merged.dailyLogs[0].km_end > 0
        ) {
          setKmStart(String(merged.dailyLogs[0].km_end));
        }
        setUnexpectedExpenses(merged.unexpectedExpenses);

        if (hasPendingSyncChanges(merged.pendingSync)) {
          applyPendingSyncUpdate(() => merged.pendingSync);
          setAuthStatus({
            kind: 'warning',
            text: 'Dados da nuvem carregados sem apagar o que você lançou aqui. Toque em “Subir para nuvem” para enviar tudo.',
          });
        } else {
          applyPendingSyncUpdate(() => clearPendingSyncState(), false);
          setAuthStatus({
            kind: 'success',
            text: 'Tudo atualizado com a nuvem!',
          });
        }
        return;
      }

      if (remoteSettings) {
        setSettings(remoteSettings);
        setFuelConsumptionInput(formatDecimalForInput(remoteSettings.fuel_consumption_km_l));
        setFuelPriceInput(formatDecimalForInput(remoteSettings.fuel_price_per_liter));
        setHasUnsavedBikeDraft(false);
      }

      if (maintRes.data) {
        setMaintenanceItems(remoteMaint);
      }

      if (logsRes.data) {
        setDailyLogs(remoteLogs);
        if (!editingMainLogId && !kmEnd && !earnings && remoteLogs.length > 0 && remoteLogs[0].km_end > 0) {
          setKmStart(String(remoteLogs[0].km_end));
        }
      }

      if (unexpRes.data) {
        setUnexpectedExpenses(remoteUnexp);
      }

      applyPendingSyncUpdate(() => clearPendingSyncState(), false);
      setAuthStatus({
        kind: 'success',
        text: 'Tudo atualizado com a nuvem!',
      });
    } catch {
      if (authSessionGenerationRef.current === sessionGen) {
        setAuthStatus({
          kind: 'error',
          text: 'Não deu para baixar seus dados agora. Confira a internet e tente de novo.',
        });
      }
    } finally {
      if (authSessionGenerationRef.current === sessionGen) {
        setSyncing(false);
      }
    }
  }

  async function pushAllToSupabase() {
    const client = getSupabaseClient();
    if (!client || !userId) return;
    const sessionGen = authSessionGenerationRef.current;
    setSyncing(true);
    setAuthStatus({
      kind: 'info',
      text: 'Enviando seus dados para a nuvem…',
    });
    setCloudErrorBanner('');
    try {
      const pending = pendingSyncRef.current;

      // 0. Executa exclusões pendentes antes dos upserts
      if (pending.deleteMaintIds.length > 0) {
        const { error: maintDelErr } = await client
          .from('maintenance_items')
          .delete()
          .eq('user_id', userId)
          .in('id', pending.deleteMaintIds.map((id) => ensureValidUuid(id)));
        if (maintDelErr) throw maintDelErr;
      }

      if (pending.deleteLogIds.length > 0) {
        const { error: logsDelErr } = await client
          .from('daily_logs')
          .delete()
          .eq('user_id', userId)
          .in('id', pending.deleteLogIds.map((id) => ensureValidUuid(id)));
        if (logsDelErr) throw logsDelErr;
      }

      if (pending.deleteUnexpIds.length > 0) {
        const { error: unexpDelErr } = await client
          .from('unexpected_expenses')
          .delete()
          .eq('user_id', userId)
          .in('id', pending.deleteUnexpIds.map((id) => ensureValidUuid(id)));
        if (unexpDelErr) throw unexpDelErr;
      }

      // 1. Upsert bike_settings (sanitizado contra CHECK constraints)
      const safeSettings = sanitizeBikeSettings(settings, createDemoSettings());
      const { error: settingsErr } = await client.from('bike_settings').upsert({
        user_id: userId,
        bike_name: safeSettings.bike_name,
        fuel_consumption_km_l: safeSettings.fuel_consumption_km_l,
        fuel_price_per_liter: safeSettings.fuel_price_per_liter,
        updated_at: new Date().toISOString(),
      });
      if (settingsErr) throw settingsErr;

      // 2. Upsert seguro de maintenance_items
      const normalizedMaint = maintenanceItems
        .map((m) => sanitizeMaintenanceItem(m))
        .filter((m): m is MaintenanceItem => m !== null);
      if (normalizedMaint.length > 0) {
        const { error: maintUpsertErr } = await client.from('maintenance_items').upsert(
          normalizedMaint.map((m) => ({
            id: m.id,
            user_id: userId,
            name: m.name,
            cost: m.cost,
            duration_km: m.duration_km,
          })),
          { onConflict: 'id' }
        );
        if (maintUpsertErr) throw maintUpsertErr;
      }

      // 3. Upsert seguro de daily_logs
      const normalizedLogs = dailyLogs
        .map((l) => sanitizeDailyLog(l))
        .filter((l): l is DailyLog => l !== null);
      if (normalizedLogs.length > 0) {
        const { error: logsUpsertErr } = await client.from('daily_logs').upsert(
          normalizedLogs.map((l) => ({
            id: l.id,
            user_id: userId,
            log_date: l.log_date,
            earnings: l.earnings,
            km_start: l.km_start,
            km_end: l.km_end,
            km_total: l.km_total,
            start_time: l.start_time || null,
            end_time: l.end_time || null,
            notes: l.notes || null,
          })),
          { onConflict: 'id' }
        );
        if (logsUpsertErr) throw logsUpsertErr;
      }

      // 4. Upsert seguro de unexpected_expenses
      const normalizedUnexp = unexpectedExpenses
        .map((u) => sanitizeUnexpectedExpense(u))
        .filter((u): u is UnexpectedExpense => u !== null);
      if (normalizedUnexp.length > 0) {
        const { error: unexpUpsertErr } = await client.from('unexpected_expenses').upsert(
          normalizedUnexp.map((u) => ({
            id: u.id,
            user_id: userId,
            expense_date: u.expense_date,
            description: u.description,
            amount: u.amount,
          })),
          { onConflict: 'id' }
        );
        if (unexpUpsertErr) throw unexpUpsertErr;
      }

      if (authSessionGenerationRef.current !== sessionGen) return;

      applyPendingSyncUpdate(() => clearPendingSyncState(), false);
      await pullFromSupabase(userId, true);
      if (authSessionGenerationRef.current !== sessionGen) return;
      setAuthStatus({
        kind: 'success',
        text: 'Tudo salvo na nuvem com segurança!',
      });
    } catch {
      if (authSessionGenerationRef.current === sessionGen) {
        const msg = 'Não deu para enviar para a nuvem agora. Confira a internet e tente de novo.';
        setAuthStatus({
          kind: 'error',
          text: msg,
        });
        setCloudErrorBanner(msg);
      }
    } finally {
      if (authSessionGenerationRef.current === sessionGen) {
        setSyncing(false);
      }
    }
  }

  const evaluatedMainEarnings = useMemo(
    () => evaluateEarningsExpression(earnings),
    [earnings]
  );

  // Preview em tempo real do lançamento atual
  const livePreviewLog: DailyLog = useMemo(() => {
    const start = parseFloat(kmStart.replace(',', '.')) || 0;
    const end = parseFloat(kmEnd.replace(',', '.')) || 0;
    const val = evaluatedMainEarnings.previewValue;
    const totalKm = end > start ? Number((end - start).toFixed(1)) : 0;
    return {
      id: editingMainLogId || 'preview',
      log_date: logDate,
      earnings: val,
      km_start: start,
      km_end: end,
      km_total: totalKm,
      start_time: startTime,
      end_time: endTime,
    };
  }, [
    editingMainLogId,
    logDate,
    kmStart,
    kmEnd,
    evaluatedMainEarnings.previewValue,
    startTime,
    endTime,
  ]);

  const unexpectedOnFormDate = useMemo(
    () =>
      unexpectedExpenses
        .filter((e) => e.expense_date === logDate)
        .reduce((sum, e) => sum + (e.amount || 0), 0),
    [unexpectedExpenses, logDate]
  );

  const hasActivePreviewInput = livePreviewLog.km_total > 0 || livePreviewLog.earnings > 0;
  const liveMetrics = useMemo(
    () =>
      calculateDayMetrics(
        livePreviewLog,
        settings,
        maintenanceItems,
        hasActivePreviewInput ? unexpectedExpenses : []
      ),
    [livePreviewLog, settings, maintenanceItems, unexpectedExpenses, hasActivePreviewInput]
  );

  // Custo fixo por KM consolidado
  const fuelCostPerKm = useMemo(() => calcFuelCostPerKm(settings), [settings]);
  const maintCostPerKm = useMemo(() => calcMaintenanceCostPerKm(maintenanceItems), [maintenanceItems]);
  const totalFixedCostPerKm = fuelCostPerKm + maintCostPerKm;

  function triggerUndoBanner(payload: Omit<UndoPayload, 'toastId'>) {
    setSaveToast('');
    setUndoData({ ...payload, toastId: Date.now() });
  }

  function handleClearDemoData() {
    setDailyLogs([]);
    setUnexpectedExpenses([]);
    setEditingMainLogId(null);
    setLogDate(getLocalTodayStr());
    setKmStart('');
    setKmEnd('');
    setEarnings('');
    setStartTime('');
    setEndTime('');
    setShowTimes(false);
    setFormError('');
    setConfirmDeleteId(null);
    setUndoData(null);
    flashSaveToast('Pronto! App zerado para seus primeiros fechamentos.');
  }

  async function handleUndoDelete() {
    if (!undoData) return;
    const payload = undoData;
    const client = getSupabaseClient();
    setUndoData(null);

    if (payload.kind === 'log') {
      const log = payload.item as DailyLog;
      const normalizedLog: DailyLog = { ...log, id: ensureValidUuid(log.id) };
      setDailyLogs((prev) =>
        sortDailyLogsDesc([normalizedLog, ...prev.filter((i) => i.id !== log.id && i.id !== normalizedLog.id)])
      );
      applyPendingSyncUpdate((prev) =>
        markItemUpsert(clearItemDelete(prev, 'log', normalizedLog.id), 'log', normalizedLog.id, userId)
      );
      if (client && userId) {
        try {
          const { error } = await client.from('daily_logs').upsert(
            {
              id: normalizedLog.id,
              user_id: userId,
              log_date: normalizedLog.log_date,
              earnings: normalizedLog.earnings,
              km_start: normalizedLog.km_start,
              km_end: normalizedLog.km_end,
              km_total: normalizedLog.km_total,
              start_time: normalizedLog.start_time || null,
              end_time: normalizedLog.end_time || null,
              notes: normalizedLog.notes || null,
            },
            { onConflict: 'id' }
          );
          if (error) throw error;
          applyPendingSyncUpdate((prev) => clearItemUpsert(prev, 'log', normalizedLog.id));
          setCloudErrorBanner('');
        } catch {
          setCloudErrorBanner(formatCloudSyncFailure());
        }
      }
    } else if (payload.kind === 'maint') {
      const item = payload.item as MaintenanceItem;
      const normalizedItem: MaintenanceItem = { ...item, id: ensureValidUuid(item.id) };
      setMaintenanceItems((prev) => [
        ...prev.filter((i) => i.id !== item.id && i.id !== normalizedItem.id),
        normalizedItem,
      ]);
      applyPendingSyncUpdate((prev) =>
        markItemUpsert(clearItemDelete(prev, 'maint', normalizedItem.id), 'maint', normalizedItem.id, userId)
      );
      if (client && userId) {
        try {
          const { error } = await client.from('maintenance_items').upsert(
            {
              id: normalizedItem.id,
              user_id: userId,
              name: normalizedItem.name,
              cost: normalizedItem.cost,
              duration_km: normalizedItem.duration_km,
            },
            { onConflict: 'id' }
          );
          if (error) throw error;
          applyPendingSyncUpdate((prev) => clearItemUpsert(prev, 'maint', normalizedItem.id));
          setCloudErrorBanner('');
        } catch {
          setCloudErrorBanner(formatCloudSyncFailure());
        }
      }
    } else if (payload.kind === 'unexp') {
      const exp = payload.item as UnexpectedExpense;
      const normalizedExp: UnexpectedExpense = { ...exp, id: ensureValidUuid(exp.id) };
      setUnexpectedExpenses((prev) => [
        normalizedExp,
        ...prev.filter((i) => i.id !== exp.id && i.id !== normalizedExp.id),
      ]);
      applyPendingSyncUpdate((prev) =>
        markItemUpsert(clearItemDelete(prev, 'unexp', normalizedExp.id), 'unexp', normalizedExp.id, userId)
      );
      if (client && userId) {
        try {
          const { error } = await client.from('unexpected_expenses').upsert(
            {
              id: normalizedExp.id,
              user_id: userId,
              expense_date: normalizedExp.expense_date,
              description: normalizedExp.description,
              amount: normalizedExp.amount,
            },
            { onConflict: 'id' }
          );
          if (error) throw error;
          applyPendingSyncUpdate((prev) => clearItemUpsert(prev, 'unexp', normalizedExp.id));
          setCloudErrorBanner('');
        } catch {
          setCloudErrorBanner(formatCloudSyncFailure());
        }
      }
    }
  }

  // Edição unificada: carrega lançamento no card principal de Lançar
  function startEditInMainForm(log: DailyLog, scrollToTop = true) {
    setEditingMainLogId(log.id);
    setLogDate(log.log_date);
    setEarnings(formatEarningsInputValue(log.earnings));
    setKmStart(String(log.km_start));
    setKmEnd(String(log.km_end));
    setStartTime(log.start_time || '');
    setEndTime(log.end_time || '');
    setShowTimes(Boolean(log.start_time || log.end_time));
    setFormError('');
    setConfirmDeleteId(null);
    setLastMainTab('lancar');
    setActiveView('lancar');
    if (scrollToTop) {
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    }
  }

  // Ao trocar a data: se já houver registro nesse dia, carrega em modo edição
  function handleMainDateChange(newDate: string) {
    if (!newDate) return;
    setFormError('');
    const existingForDate = dailyLogs.find((item) => item.log_date === newDate);
    if (existingForDate) {
      startEditInMainForm(existingForDate, false);
    } else {
      setLogDate(newDate);
      if (editingMainLogId) {
        setEditingMainLogId(null);
        setEarnings('');
        setKmStart(latestKmEnd > 0 ? String(latestKmEnd) : '');
        setKmEnd('');
        setStartTime('');
        setEndTime('');
        setShowTimes(false);
      }
    }
  }

  function cancelMainFormEdit(overrideLatestKm?: number) {
    const nextKm = overrideLatestKm !== undefined ? overrideLatestKm : latestKmEnd;
    setEditingMainLogId(null);
    setLogDate(getLocalTodayStr());
    setEarnings('');
    setKmStart(nextKm > 0 ? String(nextKm) : '');
    setKmEnd('');
    setStartTime('');
    setEndTime('');
    setShowTimes(false);
    setFormError('');
  }

  // Adicionar ou atualizar fechamento do dia
  async function handleAddDailyLog(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');

    if (!logDate) {
      setFormError('Escolha a data do fechamento.');
      document.getElementById('log-date')?.focus();
      return;
    }

    const parsedEarnings = evaluateEarningsExpression(earnings);
    if (parsedEarnings.status !== 'valid' || parsedEarnings.value === null) {
      setFormError(parsedEarnings.error || 'Informe quanto você ganhou (0 ou maior).');
      document.getElementById('log-earnings')?.focus();
      return;
    }

    const rawStart = parseFloat(kmStart.replace(',', '.'));
    const rawEnd = parseFloat(kmEnd.replace(',', '.'));
    const start = Number.isFinite(rawStart) ? roundTo2(rawStart) : NaN;
    const end = Number.isFinite(rawEnd) ? roundTo2(rawEnd) : NaN;
    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start < 0 ||
      end > MAX_KM_ODOMETER ||
      end <= start
    ) {
      setFormError('O KM final precisa ser maior que o KM inicial (e dentro do limite do odômetro).');
      document.getElementById('log-km-end')?.focus();
      return;
    }

    const val = parsedEarnings.value;
    const totalKm = Math.min(MAX_KM_ODOMETER, Number((end - start).toFixed(1)));
    const safeStartTime = normalizeTimeHHMM(startTime);
    const safeEndTime = normalizeTimeHHMM(endTime);
    const existingLog = editingMainLogId
      ? dailyLogs.find((item) => item.id === editingMainLogId)
      : dailyLogs.find((item) => item.log_date === logDate);
    const targetId = existingLog ? existingLog.id : editingMainLogId;
    const recordId = targetId ? ensureValidUuid(targetId) : generateUuid();

    const savedLog: DailyLog = {
      id: recordId,
      log_date: logDate,
      earnings: val,
      km_start: start,
      km_end: end,
      km_total: totalKm,
      start_time: safeStartTime,
      end_time: safeEndTime,
      notes: (existingLog?.notes || '').slice(0, MAX_DAILY_NOTES_LEN),
    };

    const updated = sortDailyLogsDesc([
      savedLog,
      ...dailyLogs.filter(
        (item) => item.id !== targetId && item.id !== recordId && item.log_date !== logDate
      ),
    ]);
    setDailyLogs(updated);
    applyPendingSyncUpdate((prev) => markItemUpsert(prev, 'log', savedLog.id, userId));

    const wasEditing = Boolean(targetId);
    setEditingMainLogId(null);

    // Próximo fechamento volta para hoje com KM inicial herdando o último KM final
    setLogDate(getLocalTodayStr());
    const nextLatestKm = updated.length > 0 && updated[0].km_end > 0 ? updated[0].km_end : end;
    setKmStart(String(nextLatestKm));
    setKmEnd('');
    setEarnings('');
    setStartTime('');
    setEndTime('');
    setShowTimes(false);

    if (!wasEditing) {
      flashKmHighlight();
    }
    flashSaveToast(
      wasEditing
        ? 'Alterações salvas!'
        : 'Fechamento salvo! KM final pronto pro próximo dia.'
    );

    const client = getSupabaseClient();
    if (client && userId) {
      try {
        const { error } = await client.from('daily_logs').upsert(
          {
            id: savedLog.id,
            user_id: userId,
            log_date: savedLog.log_date,
            earnings: savedLog.earnings,
            km_start: savedLog.km_start,
            km_end: savedLog.km_end,
            km_total: savedLog.km_total,
            start_time: savedLog.start_time || null,
            end_time: savedLog.end_time || null,
            notes: savedLog.notes || null,
          },
          { onConflict: 'id' }
        );
        if (error) {
          setCloudErrorBanner(formatCloudSyncFailure());
        } else {
          applyPendingSyncUpdate((prev) => clearItemUpsert(prev, 'log', savedLog.id));
          setCloudErrorBanner('');
        }
      } catch {
        setCloudErrorBanner(formatCloudSyncFailure());
      }
    }
  }

  async function handleDeleteLog(log: DailyLog) {
    const normalizedId = ensureValidUuid(log.id);
    const remainingLogs = sortDailyLogsDesc(dailyLogs.filter((item) => item.id !== log.id));
    setDailyLogs(remainingLogs);
    applyPendingSyncUpdate((prev) => markItemDelete(prev, 'log', normalizedId, userId));
    setConfirmDeleteId(null);
    if (editingMainLogId === log.id) {
      const nextLatestKm = remainingLogs.find((item) => item.km_end > 0)?.km_end ?? 0;
      cancelMainFormEdit(nextLatestKm);
    }
    triggerUndoBanner({
      kind: 'log',
      message: `Dia ${formatDateShort(log.log_date)} excluído`,
      item: log,
    });

    const client = getSupabaseClient();
    if (client && userId) {
      try {
        const { error } = await client
          .from('daily_logs')
          .delete()
          .eq('id', normalizedId)
          .eq('user_id', userId);
        if (error) throw error;
        applyPendingSyncUpdate((prev) => clearItemDelete(prev, 'log', normalizedId));
        setCloudErrorBanner('');
      } catch {
        setCloudErrorBanner(formatCloudSyncFailure());
      }
    }
  }

  // Formulário de Nova Peça
  const [newMaintName, setNewMaintName] = useState('');
  const [newMaintCost, setNewMaintCost] = useState('');
  const [newMaintDuration, setNewMaintDuration] = useState('');
  const [maintFormError, setMaintFormError] = useState('');

  async function handleAddMaintenanceItem(e: React.FormEvent) {
    e.preventDefault();
    setMaintFormError('');
    const trimmedName = newMaintName.trim().slice(0, MAX_MAINT_NAME_LEN);
    const cost = parsePositiveDecimal(newMaintCost, MAX_MAINT_COST);
    const duration = parsePositiveDecimal(newMaintDuration, MAX_MAINT_DURATION);
    if (!trimmedName || cost === null || duration === null) {
      setMaintFormError('Informe o nome da peça, valor maior que zero e quantos km ela dura.');
      if (!trimmedName) {
        document.getElementById('new-maint-name')?.focus();
      } else if (cost === null) {
        document.getElementById('new-maint-cost')?.focus();
      } else {
        document.getElementById('new-maint-duration')?.focus();
      }
      return;
    }

    const item: MaintenanceItem = {
      id: generateUuid(),
      name: trimmedName,
      cost,
      duration_km: duration,
    };

    setMaintenanceItems((prev) => [...prev, item]);
    applyPendingSyncUpdate((prev) => markItemUpsert(prev, 'maint', item.id, userId));
    setNewMaintName('');
    setNewMaintCost('');
    setNewMaintDuration('');

    const client = getSupabaseClient();
    if (client && userId) {
      try {
        const { error } = await client.from('maintenance_items').upsert(
          {
            id: item.id,
            user_id: userId,
            name: item.name,
            cost: item.cost,
            duration_km: item.duration_km,
          },
          { onConflict: 'id' }
        );
        if (error) {
          setCloudErrorBanner(formatCloudSyncFailure());
        } else {
          applyPendingSyncUpdate((prev) => clearItemUpsert(prev, 'maint', item.id));
          setCloudErrorBanner('');
        }
      } catch {
        setCloudErrorBanner(formatCloudSyncFailure());
      }
    }
  }

  function startInlineMaintEdit(item: MaintenanceItem) {
    setMaintEditId(item.id);
    setMaintEditName(item.name);
    setMaintEditCost(formatDecimalForInput(item.cost));
    setMaintEditDuration(formatDecimalForInput(item.duration_km));
    setMaintEditError('');
    setConfirmDeleteId(null);
  }

  async function handleSaveInlineMaintEdit(e: React.FormEvent, original: MaintenanceItem) {
    e.preventDefault();
    setMaintEditError('');
    const trimmedName = maintEditName.trim().slice(0, MAX_MAINT_NAME_LEN);
    const cost = parsePositiveDecimal(maintEditCost, MAX_MAINT_COST);
    const duration = parsePositiveDecimal(maintEditDuration, MAX_MAINT_DURATION);
    if (!trimmedName || cost === null || duration === null) {
      setMaintEditError('Informe nome, valor maior que zero e quantos km ela dura.');
      return;
    }

    const updated: MaintenanceItem = {
      id: ensureValidUuid(original.id),
      name: trimmedName,
      cost,
      duration_km: duration,
    };

    setMaintenanceItems((prev) => prev.map((i) => (i.id === original.id ? updated : i)));
    applyPendingSyncUpdate((prev) => markItemUpsert(prev, 'maint', updated.id, userId));
    setMaintEditId(null);

    const client = getSupabaseClient();
    if (client && userId) {
      try {
        const { error } = await client.from('maintenance_items').upsert(
          {
            id: updated.id,
            user_id: userId,
            name: updated.name,
            cost: updated.cost,
            duration_km: updated.duration_km,
          },
          { onConflict: 'id' }
        );
        if (error) {
          setCloudErrorBanner(formatCloudSyncFailure());
        } else {
          applyPendingSyncUpdate((prev) => clearItemUpsert(prev, 'maint', updated.id));
          setCloudErrorBanner('');
        }
      } catch {
        setCloudErrorBanner(formatCloudSyncFailure());
      }
    }
  }

  async function handleDeleteMaintenanceItem(item: MaintenanceItem) {
    const normalizedId = ensureValidUuid(item.id);
    setMaintenanceItems((prev) => prev.filter((i) => i.id !== item.id));
    applyPendingSyncUpdate((prev) => markItemDelete(prev, 'maint', normalizedId, userId));
    setConfirmDeleteId(null);
    triggerUndoBanner({
      kind: 'maint',
      message: `Peça “${item.name}” excluída`,
      item,
    });

    const client = getSupabaseClient();
    if (client && userId) {
      try {
        const { error } = await client
          .from('maintenance_items')
          .delete()
          .eq('id', normalizedId)
          .eq('user_id', userId);
        if (error) throw error;
        applyPendingSyncUpdate((prev) => clearItemDelete(prev, 'maint', normalizedId));
        setCloudErrorBanner('');
      } catch {
        setCloudErrorBanner(formatCloudSyncFailure());
      }
    }
  }

  // Formulário de Imprevistos
  const [unexpDate, setUnexpDate] = useState(todayStr);
  const [unexpDesc, setUnexpDesc] = useState('');
  const [unexpAmount, setUnexpAmount] = useState('');
  const [unexpFormError, setUnexpFormError] = useState('');

  async function handleAddUnexpected(e: React.FormEvent) {
    e.preventDefault();
    setUnexpFormError('');
    const trimmedDesc = unexpDesc.trim().slice(0, MAX_UNEXP_DESC_LEN);
    const amount = parsePositiveDecimal(unexpAmount, MAX_UNEXP_AMOUNT);
    if (!unexpDate) {
      setUnexpFormError('Escolha a data do imprevisto.');
      document.getElementById('unexp-date')?.focus();
      return;
    }
    if (!trimmedDesc || amount === null) {
      setUnexpFormError('Informe o que aconteceu e um valor válido maior que zero.');
      if (amount === null) {
        document.getElementById('unexp-amount')?.focus();
      } else {
        document.getElementById('unexp-desc')?.focus();
      }
      return;
    }

    const exp: UnexpectedExpense = {
      id: generateUuid(),
      expense_date: unexpDate,
      description: trimmedDesc,
      amount,
    };

    setUnexpectedExpenses((prev) => [exp, ...prev]);
    applyPendingSyncUpdate((prev) => markItemUpsert(prev, 'unexp', exp.id, userId));
    setUnexpDesc('');
    setUnexpAmount('');

    const client = getSupabaseClient();
    if (client && userId) {
      try {
        const { error } = await client.from('unexpected_expenses').upsert(
          {
            id: exp.id,
            user_id: userId,
            expense_date: exp.expense_date,
            description: exp.description,
            amount: exp.amount,
          },
          { onConflict: 'id' }
        );
        if (error) {
          setCloudErrorBanner(formatCloudSyncFailure());
        } else {
          applyPendingSyncUpdate((prev) => clearItemUpsert(prev, 'unexp', exp.id));
          setCloudErrorBanner('');
        }
      } catch {
        setCloudErrorBanner(formatCloudSyncFailure());
      }
    }
  }

  function startInlineUnexpEdit(exp: UnexpectedExpense) {
    setUnexpEditId(exp.id);
    setUnexpEditDate(exp.expense_date);
    setUnexpEditDesc(exp.description);
    setUnexpEditAmount(formatDecimalForInput(exp.amount));
    setUnexpEditError('');
    setConfirmDeleteId(null);
  }

  async function handleSaveInlineUnexpEdit(e: React.FormEvent, original: UnexpectedExpense) {
    e.preventDefault();
    setUnexpEditError('');
    const trimmedDesc = unexpEditDesc.trim().slice(0, MAX_UNEXP_DESC_LEN);
    const amount = parsePositiveDecimal(unexpEditAmount, MAX_UNEXP_AMOUNT);
    if (!unexpEditDate) {
      setUnexpEditError('Escolha a data do imprevisto.');
      return;
    }
    if (!trimmedDesc || amount === null) {
      setUnexpEditError('Preencha a descrição e um valor válido maior que zero.');
      return;
    }

    const updated: UnexpectedExpense = {
      id: ensureValidUuid(original.id),
      expense_date: unexpEditDate,
      description: trimmedDesc,
      amount,
    };

    setUnexpectedExpenses((prev) => prev.map((u) => (u.id === original.id ? updated : u)));
    applyPendingSyncUpdate((prev) => markItemUpsert(prev, 'unexp', updated.id, userId));
    setUnexpEditId(null);

    const client = getSupabaseClient();
    if (client && userId) {
      try {
        const { error } = await client.from('unexpected_expenses').upsert(
          {
            id: updated.id,
            user_id: userId,
            expense_date: updated.expense_date,
            description: updated.description,
            amount: updated.amount,
          },
          { onConflict: 'id' }
        );
        if (error) {
          setCloudErrorBanner(formatCloudSyncFailure());
        } else {
          applyPendingSyncUpdate((prev) => clearItemUpsert(prev, 'unexp', updated.id));
          setCloudErrorBanner('');
        }
      } catch {
        setCloudErrorBanner(formatCloudSyncFailure());
      }
    }
  }

  async function handleDeleteUnexpected(exp: UnexpectedExpense) {
    const normalizedId = ensureValidUuid(exp.id);
    setUnexpectedExpenses((prev) => prev.filter((u) => u.id !== exp.id));
    applyPendingSyncUpdate((prev) => markItemDelete(prev, 'unexp', normalizedId, userId));
    setConfirmDeleteId(null);
    triggerUndoBanner({
      kind: 'unexp',
      message: `Imprevisto “${exp.description}” excluído`,
      item: exp,
    });

    const client = getSupabaseClient();
    if (client && userId) {
      try {
        const { error } = await client
          .from('unexpected_expenses')
          .delete()
          .eq('id', normalizedId)
          .eq('user_id', userId);
        if (error) throw error;
        applyPendingSyncUpdate((prev) => clearItemDelete(prev, 'unexp', normalizedId));
        setCloudErrorBanner('');
      } catch {
        setCloudErrorBanner(formatCloudSyncFailure());
      }
    }
  }

  // Filtro de mês no Histórico (PERSISTENTE durante a sessão — sem reset ao trocar de aba!)
  const currentMonth = todayStr.slice(0, 7);

  const availableMonths = useMemo(() => {
    const set = new Set<string>([currentMonth]);
    sortedDailyLogs.forEach((l) => {
      if (l.log_date && l.log_date.length >= 7) {
        set.add(l.log_date.slice(0, 7));
      }
    });
    return Array.from(set).sort().reverse();
  }, [sortedDailyLogs, currentMonth]);

  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonth);

  // Estado da aba Painel (mês selecionado + semana exibida no gráfico)
  const [dashboardMonth, setDashboardMonth] = useState<string>(currentMonth);
  const [dashboardWeekOffset, setDashboardWeekOffset] = useState<number>(0);

  const monthlyForecast = useMemo(
    () =>
      calculateMonthlyForecast(
        dashboardMonth,
        todayStr,
        sortedDailyLogs,
        settings,
        maintenanceItems,
        unexpectedExpenses,
        dashboardGoals
      ),
    [
      dashboardMonth,
      todayStr,
      sortedDailyLogs,
      settings,
      maintenanceItems,
      unexpectedExpenses,
      dashboardGoals,
    ]
  );

  const weeklyChart = useMemo(
    () =>
      calculateWeeklyChart(
        todayStr,
        dashboardWeekOffset,
        sortedDailyLogs,
        settings,
        maintenanceItems,
        unexpectedExpenses,
        dashboardGoals
      ),
    [
      todayStr,
      dashboardWeekOffset,
      sortedDailyLogs,
      settings,
      maintenanceItems,
      unexpectedExpenses,
      dashboardGoals,
    ]
  );

  const filteredLogs = useMemo(() => {
    if (selectedMonth === 'all') return sortedDailyLogs;
    return sortedDailyLogs.filter((l) => l.log_date.startsWith(selectedMonth));
  }, [sortedDailyLogs, selectedMonth]);

  const summaryStats = useMemo(
    () =>
      calculatePeriodSummary(
        filteredLogs,
        settings,
        maintenanceItems,
        unexpectedExpenses,
        selectedMonth
      ),
    [filteredLogs, settings, maintenanceItems, unexpectedExpenses, selectedMonth]
  );

  // Autenticação na nuvem com mensagens traduzidas para pt-BR humano
  async function handleSupabaseAuth(e: React.FormEvent) {
    e.preventDefault();
    const trimmedEmail = authEmailInput.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setAuthStatus({
        kind: 'error',
        text: 'Confira se o e-mail foi digitado certinho.',
      });
      document.getElementById('auth-email')?.focus();
      return;
    }
    if (!authPasswordInput) {
      setAuthStatus({
        kind: 'error',
        text: 'Digite sua senha para continuar.',
      });
      document.getElementById('auth-password')?.focus();
      return;
    }
    if (authMode === 'signup' && authPasswordInput.length < 8) {
      setAuthStatus({
        kind: 'error',
        text: 'A senha precisa ter pelo menos 8 caracteres.',
      });
      document.getElementById('auth-password')?.focus();
      return;
    }

    const client = getSupabaseClient();
    if (!client) {
      setAuthStatus({
        kind: 'warning',
        text: 'A nuvem está desativada neste endereço. Seus dados continuam salvos neste aparelho.',
      });
      return;
    }
    setSyncing(true);
    setAuthStatus(null);
    try {
      if (authMode === 'login') {
        const { data, error } = await client.auth.signInWithPassword({
          email: authEmailInput.trim(),
          password: authPasswordInput,
        });
        if (error) throw error;
        if (data.session?.user) {
          setUserEmail(data.session.user.email ?? 'Logado');
          setUserId(data.session.user.id);
          setAuthPasswordInput('');
          await pullFromSupabase(data.session.user.id);
        } else {
          setUserEmail(null);
          setUserId(null);
          setAuthStatus({
            kind: 'warning',
            text: 'Confirme seu e-mail no link que enviamos antes de entrar.',
          });
        }
      } else {
        const { data, error } = await client.auth.signUp({
          email: authEmailInput.trim(),
          password: authPasswordInput,
        });
        if (error) throw error;
        if (data.session?.user) {
          const newUid = data.session.user.id;
          setUserEmail(data.session.user.email ?? 'Logado');
          setUserId(newUid);
          setAuthPasswordInput('');
          applyPendingSyncUpdate((prev) => {
            if (hasPendingSyncChanges(prev)) {
              return setPendingUserId(prev, newUid);
            }
            const diffFromDemo = detectChangesAgainstDemo(
              { settings, maintenanceItems, dailyLogs, unexpectedExpenses },
              newUid
            );
            return hasPendingSyncChanges(diffFromDemo) ? diffFromDemo : prev;
          });
          setAuthStatus({
            kind: 'success',
            text: 'Conta criada! Toque em “Subir para nuvem” para guardar seus dados.',
          });
        } else if (data.user) {
          setUserEmail(null);
          setUserId(null);
          setAuthPasswordInput('');
          setAuthStatus({
            kind: 'warning',
            text: 'Conta criada! Confira sua caixa de entrada e clique no link para confirmar seu e-mail.',
          });
        } else {
          setUserEmail(null);
          setUserId(null);
          setAuthStatus({
            kind: 'warning',
            text: 'Não foi possível criar sua conta agora. Tente novamente.',
          });
        }
      }
    } catch (err) {
      setAuthStatus({
        kind: 'error',
        text: formatAuthError(err),
      });
    } finally {
      setSyncing(false);
    }
  }

  async function handleLogout() {
    // Invalida imediatamente qualquer pull/fetch em andamento para não ressuscitar dados após sair
    authSessionGenerationRef.current += 1;
    setSyncing(false);

    let hadSignOutError = false;
    const client = getSupabaseClient();
    if (client) {
      try {
        const { error } = await client.auth.signOut();
        if (error) {
          hadSignOutError = true;
          await client.auth.signOut({ scope: 'local' }).catch(() => {});
        }
      } catch {
        hadSignOutError = true;
        await client.auth.signOut({ scope: 'local' }).catch(() => {});
      }
    }

    // Cancela timers pendentes antes de resetar estado
    if (saveToastTimerRef.current !== null) {
      window.clearTimeout(saveToastTimerRef.current);
      saveToastTimerRef.current = null;
    }
    if (kmHighlightTimerRef.current !== null) {
      window.clearTimeout(kmHighlightTimerRef.current);
      kmHighlightTimerRef.current = null;
    }
    if (settingsSavedTimerRef.current !== null) {
      window.clearTimeout(settingsSavedTimerRef.current);
      settingsSavedTimerRef.current = null;
    }

    // Limpa todas as chaves de dados do usuário do MotoLucro neste aparelho
    try {
      localStorage.removeItem(LS_SETTINGS_KEY);
      localStorage.removeItem(LS_MAINT_KEY);
      localStorage.removeItem(LS_LOGS_KEY);
      localStorage.removeItem(LS_UNEXPECTED_KEY);
      localStorage.removeItem(LS_LEGACY_SUPABASE_URL_KEY);
      localStorage.removeItem(LS_LEGACY_SUPABASE_ANON_KEY);
    } catch {
      // fallback silencioso se storage estiver indisponível
    }
    resetDashboardGoals();
    applyPendingSyncUpdate(() => clearPendingSyncState(), false);

    skipPersistRef.current = {
      settings: true,
      maint: true,
      logs: true,
      unexp: true,
    };

    const demoSettings = createDemoSettings();
    const demoMaintenance = createDemoMaintenanceItems();
    const demoLogs = createDemoDailyLogs();
    const demoUnexpected = createDemoUnexpectedExpenses();
    const demoLatestKm = demoLogs.find((l) => l.km_end > 0)?.km_end ?? 0;
    const freshToday = getLocalTodayStr();
    const freshMonth = freshToday.slice(0, 7);

    setUserEmail(null);
    setUserId(null);
    setAuthEmailInput('');
    setAuthPasswordInput('');
    setAuthMode('login');
    setCloudErrorBanner('');
    setTelegramLink(null);
    setTelegramLoading(false);
    setTelegramCode(null);
    setTelegramCodeExpiresAt(null);
    setTelegramCopied(false);
    setTelegramError('');
    setTelegramInfo('');
    setConfirmTelegramDisconnect(false);
    setCopiedTelegramExample(null);

    setSettings(demoSettings);
    setFuelConsumptionInput(formatDecimalForInput(demoSettings.fuel_consumption_km_l));
    setFuelPriceInput(formatDecimalForInput(demoSettings.fuel_price_per_liter));
    setHasUnsavedBikeDraft(false);
    setSettingsSavedToast(false);

    setMaintenanceItems(demoMaintenance);
    setDailyLogs(demoLogs);
    setUnexpectedExpenses(demoUnexpected);
    setSelectedMonth(freshMonth);
    setDashboardMonth(freshMonth);
    setDashboardWeekOffset(0);

    setUndoData(null);
    setConfirmDeleteId(null);

    setEditingMainLogId(null);
    setLogDate(freshToday);
    setKmStart(demoLatestKm > 0 ? String(demoLatestKm) : '');
    setKmEnd('');
    setEarnings('');
    setStartTime('');
    setEndTime('');
    setShowTimes(false);
    setFormError('');
    setSaveToast('');

    setMaintEditId(null);
    setMaintEditName('');
    setMaintEditCost('');
    setMaintEditDuration('');
    setMaintEditError('');
    setNewMaintName('');
    setNewMaintCost('');
    setNewMaintDuration('');
    setMaintFormError('');

    setUnexpEditId(null);
    setUnexpEditDate('');
    setUnexpEditDesc('');
    setUnexpEditAmount('');
    setUnexpEditError('');
    setUnexpDate(freshToday);
    setUnexpDesc('');
    setUnexpAmount('');
    setUnexpFormError('');

    if (hadSignOutError) {
      setAuthStatus({
        kind: 'warning',
        text: 'Dados removidos deste aparelho, mas houve instabilidade ao encerrar a sessão na nuvem.',
      });
    } else {
      setAuthStatus({
        kind: 'info',
        text: 'Você saiu da conta e os dados dela foram limpos deste aparelho.',
      });
    }
  }

  function handleExportBackup() {
    const payload = {
      exportedAt: new Date().toISOString(),
      settings,
      maintenanceItems,
      dailyLogs: sortedDailyLogs,
      unexpectedExpenses,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `valo-backup-${todayStr}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function handleSelectBottomTab(tab: MainTabType) {
    setConfirmDeleteId(null);
    if (tab === 'custos') {
      setCostsSubTab('imprevistos');
    }
    setLastMainTab(tab);
    setActiveView(tab);
  }

  function handleOpenMotoCostsFromHeader() {
    setConfirmDeleteId(null);
    setCostsSubTab('moto');
    setLastMainTab('custos');
    setActiveView('custos');
  }

  function handleOpenAccountFromHeader() {
    setConfirmDeleteId(null);
    setActiveView((prev) => (prev === 'conta' ? lastMainTab : 'conta'));
  }

  function handleSelectDateToLogFromDashboard(dateStr: string) {
    handleMainDateChange(dateStr);
    setLastMainTab('lancar');
    setActiveView('lancar');
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  }

  // Estado auxiliar visual do passo de peças do Onboarding
  const [onboardingPartsPreset, setOnboardingPartsPreset] = useState<
    '160cc' | '250cc' | 'alugada' | 'custom' | null
  >(null);
  const onboardingCustomMaintIdRef = useRef<string | null>(null);

  // Sincroniza a aba/sub-aba correta durante o tour guiado de Onboarding (6 passos rápidos)
  useEffect(() => {
    if (onboarding.phase !== 'tour') return;
    setConfirmDeleteId(null);
    if (onboarding.stepIndex <= 2) {
      setCostsSubTab('moto');
      setLastMainTab('custos');
      setActiveView('custos');
    } else {
      setLastMainTab('lancar');
      setActiveView('lancar');
    }
  }, [onboarding.phase, onboarding.stepIndex]);

  const onboardingSteps = useMemo<OnboardingStepConfig[]>(() => {
    const applyFuelConsumption = (kmPerLiter: number) => {
      const formatted = String(kmPerLiter).replace('.', ',');
      setFuelConsumptionInput(formatted);
      setSettings((prev) => ({ ...prev, fuel_consumption_km_l: kmPerLiter }));
      setHasUnsavedBikeDraft(false);
      applyPendingSyncUpdate((prev) => markSettingsDirty(prev, userId));
    };

    const applyFuelPrice = (price: number) => {
      const formatted = price.toFixed(2).replace('.', ',');
      setFuelPriceInput(formatted);
      setSettings((prev) => ({ ...prev, fuel_price_per_liter: price }));
      setHasUnsavedBikeDraft(false);
      applyPendingSyncUpdate((prev) => markSettingsDirty(prev, userId));
    };

    const applySimulatedKm = (deltaKm: number) => {
      const baseKm =
        parsePositiveDecimal(kmStart, MAX_KM_ODOMETER) ??
        (latestKmEnd > 0 ? latestKmEnd : 10000);
      const nextEnd = Math.min(MAX_KM_ODOMETER, Math.round((baseKm + deltaKm) * 10) / 10);
      setKmStart(String(baseKm));
      setKmEnd(String(nextEnd));
      setFormError('');
    };

    const applyPartsPreset = (preset: '160cc' | '250cc' | 'alugada') => {
      onboardingCustomMaintIdRef.current = null;
      setOnboardingPartsPreset(preset);
      if (preset === '160cc' && areOnlyDemoMaintenance(maintenanceItems)) {
        return;
      }

      const nextItems: MaintenanceItem[] =
        preset === '160cc'
          ? createDemoMaintenanceItems()
          : preset === '250cc'
            ? [
                { id: generateUuid(), name: 'Troca de óleo + filtro', cost: 85, duration_km: 2000 },
                { id: generateUuid(), name: 'Pneu traseiro', cost: 380, duration_km: 12000 },
                { id: generateUuid(), name: 'Kit relação', cost: 280, duration_km: 18000 },
                { id: generateUuid(), name: 'Pastilhas de freio', cost: 70, duration_km: 6000 },
              ]
            : [];

      const previousIds = maintenanceItems.map((item) => item.id);
      const replacingUntouchedDemo =
        !userId &&
        pendingSyncRef.current.pendingUserId === null &&
        areOnlyDemoMaintenance(maintenanceItems);

      setMaintenanceItems(nextItems);
      applyPendingSyncUpdate((prev) => {
        let next = prev;
        if (!replacingUntouchedDemo) {
          for (const id of previousIds) {
            next = markItemDelete(next, 'maint', id, userId);
          }
        }
        for (const item of nextItems) {
          next = markItemUpsert(next, 'maint', item.id, userId);
        }
        return next;
      });
    };

    const applyCustomPartsCost = (costPer1000Km: number) => {
      setOnboardingPartsPreset('custom');
      const customId = onboardingCustomMaintIdRef.current ?? generateUuid();
      onboardingCustomMaintIdRef.current = customId;

      const customItem: MaintenanceItem = {
        id: customId,
        name: 'Manutenção geral',
        cost: roundTo2(costPer1000Km),
        duration_km: 1000,
      };

      const isUpdatingInPlace =
        maintenanceItems.length === 1 && maintenanceItems[0].id === customId;

      if (isUpdatingInPlace) {
        setMaintenanceItems([customItem]);
        applyPendingSyncUpdate((prev) => markItemUpsert(prev, 'maint', customId, userId));
        return;
      }

      const previousIds = maintenanceItems.map((item) => item.id);
      const replacingUntouchedDemo =
        !userId &&
        pendingSyncRef.current.pendingUserId === null &&
        areOnlyDemoMaintenance(maintenanceItems);

      setMaintenanceItems([customItem]);
      applyPendingSyncUpdate((prev) => {
        let next = prev;
        if (!replacingUntouchedDemo) {
          for (const id of previousIds) {
            next = markItemDelete(next, 'maint', id, userId);
          }
        }
        next = markItemUpsert(next, 'maint', customId, userId);
        return next;
      });
    };

    const fuelConsumptionPresets = [25, 30, 35, 40];
    const isFuelConsumptionPreset = fuelConsumptionPresets.some(
      (kmL) => Math.abs(settings.fuel_consumption_km_l - kmL) < 0.01
    );

    const fuelPricePresets = [5.8, 6.0, 6.3];
    const isFuelPricePreset = fuelPricePresets.some(
      (price) => Math.abs(settings.fuel_price_per_liter - price) < 0.01
    );

    const earningsPresets = ['150', '200', '120+90', '300'];
    const trimmedEarnings = earnings.trim();
    const isEarningsPreset = earningsPresets.includes(trimmedEarnings);

    const kmPresets = [80, 100, 120, 150];
    const currentDeltaKm =
      liveMetrics.kmRodado > 0 ? Math.round(liveMetrics.kmRodado * 10) / 10 : null;
    const isKmPreset =
      currentDeltaKm !== null && kmPresets.some((delta) => Math.abs(currentDeltaKm - delta) < 0.2);

    const targetPresets = [150, 200, 250, 300];
    const isTargetPreset = targetPresets.some(
      (target) => Math.abs(dashboardGoals.dailyTarget - target) < 0.01
    );

    const is160Selected =
      onboardingPartsPreset === '160cc' ||
      (onboardingPartsPreset === null && areOnlyDemoMaintenance(maintenanceItems));
    const is250Selected = onboardingPartsPreset === '250cc';
    const isAlugadaSelected =
      onboardingPartsPreset === 'alugada' ||
      (onboardingPartsPreset === null && maintenanceItems.length === 0);

    return [
      {
        id: 'bike-fuel-consumption',
        target: 'bike-fuel-consumption',
        title: 'Consumo da moto (km/L)',
        description: 'Toque na média da sua moto ou digite no campo.',
        choiceGroups: [
          {
            id: 'fuel-consumption',
            label: 'Consumo da moto (km/L)',
            options: fuelConsumptionPresets.map((kmL) => ({
              id: `kml-${kmL}`,
              label: `${kmL}`,
              selected: Math.abs(settings.fuel_consumption_km_l - kmL) < 0.01,
              onSelect: () => applyFuelConsumption(kmL),
            })),
            otherInput: {
              ariaLabel: 'Outro consumo da moto em km por litro',
              placeholder: 'Ex.: 28 ou 42 (km/L)',
              inputMode: 'decimal',
              maxLength: 10,
              initialValue: isFuelConsumptionPreset ? undefined : fuelConsumptionInput,
              onApply: (raw) => {
                setFuelConsumptionInput(raw);
                const parsed = parsePositiveDecimal(raw, MAX_FUEL_CONSUMPTION);
                if (parsed !== null) {
                  setSettings((prev) => ({ ...prev, fuel_consumption_km_l: parsed }));
                  setHasUnsavedBikeDraft(false);
                  applyPendingSyncUpdate((prev) => markSettingsDirty(prev, userId));
                }
              },
            },
          },
        ],
        liveHint: `Gasolina: ${formatBRL(fuelCostPerKm)}/km`,
      },
      {
        id: 'bike-fuel-price',
        target: 'bike-fuel-price',
        title: 'Preço da gasolina (R$/L)',
        description: 'Quanto você paga no litro hoje?',
        choiceGroups: [
          {
            id: 'fuel-price',
            label: 'Preço da gasolina (R$/L)',
            options: fuelPricePresets.map((price) => ({
              id: `price-${price}`,
              label: formatBRL(price),
              selected: Math.abs(settings.fuel_price_per_liter - price) < 0.01,
              onSelect: () => applyFuelPrice(price),
            })),
            otherInput: {
              ariaLabel: 'Outro preço da gasolina por litro',
              placeholder: 'Ex.: 6,19 (preço do litro)',
              inputMode: 'decimal',
              maxLength: 10,
              initialValue: isFuelPricePreset ? undefined : fuelPriceInput,
              onApply: (raw) => {
                setFuelPriceInput(raw);
                const parsed = parsePositiveDecimal(raw, MAX_FUEL_PRICE);
                if (parsed !== null) {
                  setSettings((prev) => ({ ...prev, fuel_price_per_liter: parsed }));
                  setHasUnsavedBikeDraft(false);
                  applyPendingSyncUpdate((prev) => markSettingsDirty(prev, userId));
                }
              },
            },
          },
        ],
        liveHint: `Moto: ${formatBRL(totalFixedCostPerKm)}/km`,
      },
      {
        id: 'bike-parts',
        target: 'bike-parts',
        title: 'Desgaste de peças',
        description: 'Escolha seu perfil — dá para editar peça por peça depois.',
        choiceGroups: [
          {
            id: 'parts-profile',
            label: 'Perfil de manutenção',
            options: [
              {
                id: 'parts-160',
                label: '160cc',
                selected: is160Selected,
                onSelect: () => applyPartsPreset('160cc'),
              },
              {
                id: 'parts-250',
                label: '250cc+',
                selected: is250Selected,
                onSelect: () => applyPartsPreset('250cc'),
              },
              {
                id: 'parts-alugada',
                label: 'Alugada',
                selected: isAlugadaSelected,
                onSelect: () => applyPartsPreset('alugada'),
              },
            ],
            otherInput: {
              ariaLabel: 'Outro gasto com peças a cada 1.000 km',
              placeholder: 'Ex.: 120 (gasto em peças a cada 1.000 km)',
              inputMode: 'decimal',
              maxLength: 10,
              initialValue:
                onboardingPartsPreset === 'custom'
                  ? formatDecimalForInput(roundTo2(maintCostPerKm * 1000))
                  : undefined,
              onApply: (raw) => {
                const parsed = parsePositiveDecimal(raw, MAX_MAINT_COST);
                if (parsed !== null) {
                  applyCustomPartsCost(parsed);
                }
              },
            },
          },
        ],
        liveHint: `Total: ${formatBRL(totalFixedCostPerKm)}/km`,
      },
      {
        id: 'daily-earnings',
        target: 'daily-earnings',
        title: 'Quanto ganhou no dia? (R$)',
        description: 'Roda em mais de um app? O + soma na hora.',
        choiceGroups: [
          {
            id: 'sample-earnings',
            label: 'Teste um ganho do dia',
            options: [
              {
                id: 'earn-150',
                label: '150',
                selected: trimmedEarnings === '150',
                onSelect: () => {
                  setEarnings('150');
                  setFormError('');
                },
              },
              {
                id: 'earn-200',
                label: '200',
                selected: trimmedEarnings === '200',
                onSelect: () => {
                  setEarnings('200');
                  setFormError('');
                },
              },
              {
                id: 'earn-sum',
                label: '120+90',
                selected: trimmedEarnings === '120+90',
                onSelect: () => {
                  setEarnings('120+90');
                  setFormError('');
                },
              },
              {
                id: 'earn-300',
                label: '300',
                selected: trimmedEarnings === '300',
                onSelect: () => {
                  setEarnings('300');
                  setFormError('');
                },
              },
            ],
            otherInput: {
              ariaLabel: 'Outro valor de ganho do dia',
              placeholder: 'Ex.: 210,50 ou 110+85 (soma apps)',
              inputMode: 'text',
              maxLength: 60,
              initialValue: !isEarningsPreset && trimmedEarnings ? earnings : undefined,
              onApply: (raw) => {
                setEarnings(raw);
                setFormError('');
              },
            },
          },
        ],
        liveHint:
          liveMetrics.grossEarnings > 0
            ? `Bruto: ${formatBRL(liveMetrics.grossEarnings)}`
            : undefined,
      },
      {
        id: 'daily-km',
        target: 'daily-km',
        title: 'Quantos km rodou no dia?',
        description: 'O KM inicial já vem puxado. Escolha a distância:',
        choiceGroups: [
          {
            id: 'sample-km',
            label: 'Distância rodada no dia',
            options: kmPresets.map((delta) => ({
              id: `km-${delta}`,
              label: `${delta}`,
              selected: currentDeltaKm !== null && Math.abs(currentDeltaKm - delta) < 0.2,
              onSelect: () => applySimulatedKm(delta),
            })),
            otherInput: {
              ariaLabel: 'Outra distância rodada em quilômetros',
              placeholder: 'Ex.: 135 (km rodados no dia)',
              inputMode: 'decimal',
              maxLength: 10,
              initialValue:
                !isKmPreset && currentDeltaKm !== null
                  ? formatDecimalForInput(currentDeltaKm)
                  : undefined,
              onApply: (raw) => {
                const parsed = parsePositiveDecimal(raw, MAX_KM_ODOMETER);
                if (parsed !== null) {
                  applySimulatedKm(parsed);
                }
              },
            },
          },
        ],
        liveHint:
          liveMetrics.kmRodado > 0 || liveMetrics.grossEarnings > 0
            ? `Lucro: ${formatBRL(liveMetrics.netProfit)}`
            : undefined,
        liveHintTone:
          liveMetrics.netProfit < 0
            ? 'loss'
            : liveMetrics.netProfit > 0
              ? 'profit'
              : 'neutral',
      },
      {
        id: 'nav-painel',
        target: 'nav-painel',
        title: 'Meta mínima por dia (R$)',
        description: 'Veja sua projeção no Painel. Sem precisar de conta.',
        choiceGroups: [
          {
            id: 'daily-target',
            label: 'Meta mínima por dia',
            options: targetPresets.map((target) => ({
              id: `target-${target}`,
              label: `${target}`,
              selected: Math.abs(dashboardGoals.dailyTarget - target) < 0.01,
              onSelect: () => setDashboardDailyTarget(target),
            })),
            otherInput: {
              ariaLabel: 'Outra meta diária em reais',
              placeholder: 'Ex.: 220 (sua meta diária em R$)',
              inputMode: 'decimal',
              maxLength: 12,
              initialValue: isTargetPreset
                ? undefined
                : formatDecimalForInput(dashboardGoals.dailyTarget),
              onApply: (raw) => {
                const parsed = parsePositiveDecimal(raw, MAX_EARNINGS_VALUE);
                if (parsed !== null) {
                  setDashboardDailyTarget(parsed);
                }
              },
            },
          },
        ],
        liveHint: `Meta: ${formatBRL(dashboardGoals.dailyTarget)}/dia`,
      },
    ];
  }, [
    settings.fuel_consumption_km_l,
    settings.fuel_price_per_liter,
    fuelConsumptionInput,
    fuelPriceInput,
    fuelCostPerKm,
    totalFixedCostPerKm,
    maintCostPerKm,
    maintenanceItems,
    onboardingPartsPreset,
    earnings,
    kmStart,
    latestKmEnd,
    liveMetrics.kmRodado,
    liveMetrics.grossEarnings,
    liveMetrics.netProfit,
    dashboardGoals.dailyTarget,
    setDashboardDailyTarget,
    userId,
  ]);

  return (
    <div className="min-h-screen bg-canvas text-primary pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-12">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:min-h-[44px] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-action-primary focus:text-action-primary-text focus:font-bold focus:text-sm focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-action-primary"
      >
        Pular para o conteúdo
      </a>

      <AppHeader
        activeTab={activeView === 'conta' ? null : activeView}
        onSelectTab={handleSelectBottomTab}
        totalFixedCostPerKm={totalFixedCostPerKm}
        resolvedTheme={resolvedTheme}
        onToggleTheme={toggleTheme}
        onOpenMotoCosts={handleOpenMotoCostsFromHeader}
        onOpenAccount={handleOpenAccountFromHeader}
        isAccountOpen={activeView === 'conta'}
        userEmail={userEmail}
        userId={userId}
        syncing={syncing}
        hasPendingLocalChanges={hasPendingLocalChanges}
        pendingCount={pendingCount}
        onSyncNow={() => void pushAllToSupabase()}
      />

      {/* Aviso discreto de falha na nuvem */}
      {cloudErrorBanner && (
        <div className="max-w-xl lg:max-w-6xl mx-auto px-3 sm:px-4 lg:px-6 pt-3">
          <div
            role="alert"
            className="bg-loss/10 border border-loss/35 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-medium text-loss"
          >
            <span className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{cloudErrorBanner}</span>
            </span>
            <button
              type="button"
              onClick={() => setCloudErrorBanner('')}
              aria-label="Fechar aviso"
              className="min-h-[44px] min-w-[44px] -mr-2 inline-flex items-center justify-center rounded-xl text-loss hover:bg-loss/10 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Conteúdo Principal */}
      <main id="main-content" className="max-w-xl lg:max-w-6xl mx-auto px-3 sm:px-4 lg:px-6 pt-4 lg:pt-6">
        {activeView === 'lancar' && (
          <DailyEntryView
            showDemoBanner={showDemoBanner}
            onClearDemoData={handleClearDemoData}
            todayStr={todayStr}
            logDate={logDate}
            onDateChange={handleMainDateChange}
            earnings={earnings}
            onEarningsChange={(nextValue) => {
              setEarnings(nextValue);
              setFormError('');
            }}
            kmStart={kmStart}
            onKmStartChange={(nextValue) => {
              setKmStart(nextValue);
              setFormError('');
            }}
            kmEnd={kmEnd}
            onKmEndChange={(nextValue) => {
              setKmEnd(nextValue);
              setFormError('');
            }}
            latestKmEnd={latestKmEnd}
            highlightKmInherited={highlightKmInherited}
            startTime={startTime}
            onStartTimeChange={setStartTime}
            endTime={endTime}
            onEndTimeChange={setEndTime}
            showTimes={showTimes}
            onToggleTimes={() => setShowTimes((prev) => !prev)}
            onSetStartNow={() => setStartTime(getCurrentTimeHHMM())}
            onSetEndNow={() => setEndTime(getCurrentTimeHHMM())}
            isEditing={Boolean(editingMainLogId)}
            editingLogId={editingMainLogId}
            liveMetrics={liveMetrics}
            hasActivePreviewInput={hasActivePreviewInput}
            unexpectedOnFormDate={unexpectedOnFormDate}
            formError={formError}
            onSubmit={handleAddDailyLog}
            onCancelEdit={() => cancelMainFormEdit()}
            sortedDailyLogs={sortedDailyLogs}
            settings={settings}
            maintenanceItems={maintenanceItems}
            unexpectedExpenses={unexpectedExpenses}
            onEditLog={(log) => startEditInMainForm(log, true)}
            onViewAllHistory={() => handleSelectBottomTab('historico')}
          />
        )}

        {activeView === 'painel' && (
          <DashboardView
            monthStr={dashboardMonth}
            currentMonthStr={currentMonth}
            onPrevMonth={() => setDashboardMonth((prev) => shiftMonthStr(prev, -1))}
            onNextMonth={() =>
              setDashboardMonth((prev) => {
                const next = shiftMonthStr(prev, 1);
                return next > currentMonth ? currentMonth : next;
              })
            }
            onResetCurrentMonth={() => setDashboardMonth(currentMonth)}
            forecast={monthlyForecast}
            goals={dashboardGoals}
            onUpdateDailyTarget={setDashboardDailyTarget}
            onToggleWorkday={toggleDashboardWorkday}
            weeklyChart={weeklyChart}
            onPrevWeek={() => setDashboardWeekOffset((prev) => prev - 1)}
            onNextWeek={() => setDashboardWeekOffset((prev) => Math.min(0, prev + 1))}
            onSelectDateToLog={handleSelectDateToLogFromDashboard}
          />
        )}

        {activeView === 'historico' && (
          <HistoryView
            selectedMonth={selectedMonth}
            onSelectMonth={setSelectedMonth}
            availableMonths={availableMonths}
            currentMonth={currentMonth}
            totalLogsCount={sortedDailyLogs.length}
            filteredLogs={filteredLogs}
            summaryStats={summaryStats}
            settings={settings}
            maintenanceItems={maintenanceItems}
            unexpectedExpenses={unexpectedExpenses}
            confirmDeleteId={confirmDeleteId}
            onEditLog={(log) => startEditInMainForm(log, true)}
            onRequestDelete={(id) => setConfirmDeleteId(id)}
            onCancelDelete={() => setConfirmDeleteId(null)}
            onConfirmDelete={(log) => void handleDeleteLog(log)}
            onGoToEntry={() => handleSelectBottomTab('lancar')}
          />
        )}

        {activeView === 'custos' && (
          <CostsView
            subTab={costsSubTab}
            onSubTabChange={(next) => {
              setConfirmDeleteId(null);
              setCostsSubTab(next);
            }}
            unexpectedProps={{
              expenses: unexpectedExpenses,
              unexpDate,
              onUnexpDateChange: setUnexpDate,
              unexpDesc,
              onUnexpDescChange: (val) => {
                setUnexpDesc(val);
                setUnexpFormError('');
              },
              unexpAmount,
              onUnexpAmountChange: (val) => {
                setUnexpAmount(val);
                setUnexpFormError('');
              },
              unexpFormError,
              onAddUnexpected: handleAddUnexpected,
              unexpEditId,
              unexpEditDate,
              onUnexpEditDateChange: setUnexpEditDate,
              unexpEditDesc,
              onUnexpEditDescChange: setUnexpEditDesc,
              unexpEditAmount,
              onUnexpEditAmountChange: setUnexpEditAmount,
              unexpEditError,
              onStartEdit: startInlineUnexpEdit,
              onCancelEdit: () => setUnexpEditId(null),
              onSaveEdit: handleSaveInlineUnexpEdit,
              confirmDeleteId,
              onRequestDelete: (id) => setConfirmDeleteId(id),
              onCancelDelete: () => setConfirmDeleteId(null),
              onConfirmDelete: (exp) => void handleDeleteUnexpected(exp),
            }}
            bikeProps={{
              settings,
              fuelCostPerKm,
              maintCostPerKm,
              totalFixedCostPerKm,
              fuelConsumptionInput,
              fuelPriceInput,
              hasUnsavedBikeDraft,
              settingsSavedToast,
              onBikeNameChange: (nextName) => {
                const clippedName = nextName.slice(0, MAX_BIKE_NAME_LEN);
                if (clippedName !== settings.bike_name) {
                  setSettings({ ...settings, bike_name: clippedName });
                  setHasUnsavedBikeDraft(true);
                  applyPendingSyncUpdate((prev) => markSettingsDirty(prev, userId));
                }
              },
              onBikeNameBlur: () => {
                if (hasUnsavedBikeDraft) {
                  commitBikeSettingsFromInputs();
                }
              },
              onFuelConsumptionChange: (raw) => {
                setFuelConsumptionInput(raw);
                setHasUnsavedBikeDraft(true);
                const parsed = parsePositiveDecimal(raw, MAX_FUEL_CONSUMPTION);
                if (parsed !== null && parsed !== settings.fuel_consumption_km_l) {
                  setSettings((prev) => ({ ...prev, fuel_consumption_km_l: parsed }));
                  applyPendingSyncUpdate((prev) => markSettingsDirty(prev, userId));
                }
              },
              onFuelConsumptionBlur: () => {
                if (hasUnsavedBikeDraft) {
                  commitBikeSettingsFromInputs();
                }
              },
              onFuelPriceChange: (raw) => {
                setFuelPriceInput(raw);
                setHasUnsavedBikeDraft(true);
                const parsed = parsePositiveDecimal(raw, MAX_FUEL_PRICE);
                if (parsed !== null && parsed !== settings.fuel_price_per_liter) {
                  setSettings((prev) => ({ ...prev, fuel_price_per_liter: parsed }));
                  applyPendingSyncUpdate((prev) => markSettingsDirty(prev, userId));
                }
              },
              onFuelPriceBlur: () => {
                if (hasUnsavedBikeDraft) {
                  commitBikeSettingsFromInputs();
                }
              },
              onSaveBikeSettings: commitBikeSettingsFromInputs,
              maintenanceItems,
              maintEditId,
              maintEditName,
              onMaintEditNameChange: setMaintEditName,
              maintEditCost,
              onMaintEditCostChange: setMaintEditCost,
              maintEditDuration,
              onMaintEditDurationChange: setMaintEditDuration,
              maintEditError,
              onStartMaintEdit: startInlineMaintEdit,
              onCancelMaintEdit: () => setMaintEditId(null),
              onSaveMaintEdit: handleSaveInlineMaintEdit,
              confirmDeleteId,
              onRequestDelete: (id) => setConfirmDeleteId(id),
              onCancelDelete: () => setConfirmDeleteId(null),
              onConfirmDeleteMaint: (item) => void handleDeleteMaintenanceItem(item),
              newMaintName,
              onNewMaintNameChange: (val) => {
                setNewMaintName(val);
                setMaintFormError('');
              },
              newMaintCost,
              onNewMaintCostChange: (val) => {
                setNewMaintCost(val);
                setMaintFormError('');
              },
              newMaintDuration,
              onNewMaintDurationChange: (val) => {
                setNewMaintDuration(val);
                setMaintFormError('');
              },
              maintFormError,
              onAddMaintenanceItem: handleAddMaintenanceItem,
            }}
          />
        )}

        {activeView === 'conta' && (
          <AccountView
            onBack={() => setActiveView(lastMainTab)}
            onReplayOnboarding={onboarding.restartTour}
            cloudProps={{
              isCloudConfigured: isSbConfigured,
              userEmail,
              userId,
              syncing,
              hasPendingLocalChanges,
              pendingCount,
              authMode,
              authEmailInput,
              authPasswordInput,
              authStatus,
              onAuthEmailChange: setAuthEmailInput,
              onAuthPasswordChange: setAuthPasswordInput,
              onToggleAuthMode: () => {
                setAuthMode((prev) => (prev === 'login' ? 'signup' : 'login'));
                setAuthStatus(null);
              },
              onSubmitAuth: handleSupabaseAuth,
              onLogout: () => void handleLogout(),
              onPushAll: () => void pushAllToSupabase(),
              onPullFromCloud: () => {
                if (userId) void pullFromSupabase(userId, true);
              },
            }}
            telegramProps={{
              isCloudConfigured: isSbConfigured,
              userEmail,
              userId,
              telegramLink,
              telegramLoading,
              telegramCode,
              telegramCodeExpiresLabel: telegramCodeExpiresAt
                ? formatTelegramTime(telegramCodeExpiresAt)
                : '',
              telegramCopied,
              telegramError,
              telegramInfo,
              confirmTelegramDisconnect,
              copiedTelegramExample,
              telegramBotUsername,
              onGenerateCode: () => void handleGenerateTelegramCode(),
              onCopyCommand: () => void handleCopyTelegramCommand(),
              onCopyExample: (cmd) => void handleCopyTelegramExample(cmd),
              onVerifyConnection: () => void handleVerifyTelegramConnection(),
              onRequestDisconnect: () => {
                setConfirmTelegramDisconnect(true);
                setTelegramError('');
              },
              onCancelDisconnect: () => setConfirmTelegramDisconnect(false),
              onConfirmDisconnect: () => void handleDisconnectTelegram(),
            }}
            appearanceProps={{
              theme,
              onThemeChange: setTheme,
            }}
            backupProps={{
              onExportBackup: handleExportBackup,
            }}
          />
        )}
      </main>

      {/* Toasts flutuantes acima da Bottom Nav */}
      {undoData && (
        <UndoToast
          key={undoData.toastId}
          message={undoData.message}
          onUndo={() => void handleUndoDelete()}
          onDismiss={() => setUndoData(null)}
        />
      )}

      {!undoData && saveToast && (
        <SaveToast message={saveToast} onDismiss={() => setSaveToast('')} />
      )}

      {/* Navegação Inferior Fixa (mobile < lg + safe-area) */}
      <BottomNav
        activeTab={activeView === 'conta' ? null : activeView}
        onSelectTab={handleSelectBottomTab}
      />

      {/* Onboarding Interativo com Spotlight (sem obrigar criação de conta) */}
      <OnboardingTour
        phase={onboarding.phase}
        stepIndex={onboarding.stepIndex}
        steps={onboardingSteps}
        onStartTour={onboarding.startTour}
        onNextStep={onboarding.nextStep}
        onPrevStep={onboarding.prevStep}
        onSkip={onboarding.skipTour}
        onComplete={onboarding.completeTour}
      />
    </div>
  );
}
