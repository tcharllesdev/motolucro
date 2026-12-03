import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_DASHBOARD_GOALS,
  DashboardGoals,
} from '../dashboardCalculations';

export const LS_DASHBOARD_GOALS_KEY = 'motolucro_dashboard_goals';

function sanitizeGoals(raw: unknown): DashboardGoals {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_DASHBOARD_GOALS;
  }

  const candidate = raw as Partial<DashboardGoals>;
  const rawDailyTarget =
    typeof candidate.dailyTarget === 'number' && Number.isFinite(candidate.dailyTarget)
      ? Math.round(candidate.dailyTarget * 100) / 100
      : NaN;
  const dailyTarget =
    Number.isFinite(rawDailyTarget) && rawDailyTarget > 0 && rawDailyTarget <= 100000
      ? rawDailyTarget
      : DEFAULT_DASHBOARD_GOALS.dailyTarget;

  const validDays = Array.isArray(candidate.workdays)
    ? Array.from(
        new Set(
          candidate.workdays.filter(
            (d): d is number => typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6
          )
        )
      )
    : [];

  return {
    dailyTarget,
    workdays: validDays.length > 0 ? validDays : DEFAULT_DASHBOARD_GOALS.workdays,
  };
}

function readStoredGoals(): DashboardGoals {
  if (typeof localStorage === 'undefined') {
    return DEFAULT_DASHBOARD_GOALS;
  }
  try {
    const saved = localStorage.getItem(LS_DASHBOARD_GOALS_KEY);
    if (!saved) return DEFAULT_DASHBOARD_GOALS;
    return sanitizeGoals(JSON.parse(saved));
  } catch {
    return DEFAULT_DASHBOARD_GOALS;
  }
}

export function useDashboardGoals() {
  const [goals, setGoals] = useState<DashboardGoals>(readStoredGoals);
  const skipPersistRef = useRef(false);

  useEffect(() => {
    if (skipPersistRef.current) {
      skipPersistRef.current = false;
      return;
    }
    try {
      localStorage.setItem(LS_DASHBOARD_GOALS_KEY, JSON.stringify(goals));
    } catch {
      // fallback silencioso se storage estiver indisponível
    }
  }, [goals]);

  const setDailyTarget = useCallback((nextTarget: number) => {
    if (!Number.isFinite(nextTarget)) return;
    const rounded = Math.round(nextTarget * 100) / 100;
    if (!Number.isFinite(rounded) || rounded <= 0 || rounded > 100000) return;
    setGoals((prev) => ({ ...prev, dailyTarget: rounded }));
  }, []);

  const toggleWorkday = useCallback((dayIndex: number) => {
    if (!Number.isInteger(dayIndex) || dayIndex < 0 || dayIndex > 6) return;
    setGoals((prev) => {
      const exists = prev.workdays.includes(dayIndex);
      if (exists) {
        // Garante sempre pelo menos 1 dia selecionado para evitar divisão por zero
        if (prev.workdays.length <= 1) return prev;
        return {
          ...prev,
          workdays: prev.workdays.filter((d) => d !== dayIndex),
        };
      }
      return {
        ...prev,
        workdays: [...prev.workdays, dayIndex],
      };
    });
  }, []);

  const resetGoals = useCallback(() => {
    try {
      localStorage.removeItem(LS_DASHBOARD_GOALS_KEY);
    } catch {
      // fallback silencioso
    }
    skipPersistRef.current = true;
    setGoals({
      dailyTarget: DEFAULT_DASHBOARD_GOALS.dailyTarget,
      workdays: [...DEFAULT_DASHBOARD_GOALS.workdays],
    });
  }, []);

  return {
    goals,
    setDailyTarget,
    toggleWorkday,
    resetGoals,
  };
}
