import { useCallback, useState } from 'react';

export const LS_ONBOARDING_DONE_KEY = 'motolucro_onboarding_done';

export type OnboardingPhase = 'idle' | 'welcome' | 'tour';

export const ONBOARDING_TOTAL_STEPS = 5;

function isOnboardingCompleted(): boolean {
  if (typeof localStorage === 'undefined') return true;
  try {
    return localStorage.getItem(LS_ONBOARDING_DONE_KEY) === 'true';
  } catch {
    return true;
  }
}

function persistOnboardingCompleted(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(LS_ONBOARDING_DONE_KEY, 'true');
  } catch {
    // fallback silencioso
  }
}

export function useOnboarding() {
  const [phase, setPhase] = useState<OnboardingPhase>(() =>
    isOnboardingCompleted() ? 'idle' : 'welcome'
  );
  const [stepIndex, setStepIndex] = useState<number>(0);

  const startTour = useCallback(() => {
    setStepIndex(0);
    setPhase('tour');
  }, []);

  const nextStep = useCallback(() => {
    setStepIndex((prev) => {
      if (prev >= ONBOARDING_TOTAL_STEPS - 1) {
        persistOnboardingCompleted();
        setPhase('idle');
        return 0;
      }
      return prev + 1;
    });
  }, []);

  const prevStep = useCallback(() => {
    setStepIndex((prev) => Math.max(0, prev - 1));
  }, []);

  const skipTour = useCallback(() => {
    persistOnboardingCompleted();
    setPhase('idle');
  }, []);

  const completeTour = useCallback(() => {
    persistOnboardingCompleted();
    setPhase('idle');
  }, []);

  const restartTour = useCallback(() => {
    setStepIndex(0);
    setPhase('tour');
  }, []);

  return {
    phase,
    stepIndex,
    totalSteps: ONBOARDING_TOTAL_STEPS,
    startTour,
    nextStep,
    prevStep,
    skipTour,
    completeTour,
    restartTour,
  };
}
