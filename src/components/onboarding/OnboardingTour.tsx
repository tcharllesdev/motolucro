import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Bike, Sparkles, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { OnboardingPhase } from '../../hooks/useOnboarding';

export interface OnboardingStepConfig {
  id: string;
  target: string;
  title: string;
  description: string;
  simulateLabel?: string;
  onSimulate?: () => void;
  liveHint?: string;
}

export interface OnboardingTourProps {
  phase: OnboardingPhase;
  stepIndex: number;
  steps: OnboardingStepConfig[];
  onStartTour: () => void;
  onNextStep: () => void;
  onPrevStep: () => void;
  onSkip: () => void;
  onComplete: () => void;
}

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const CUTOUT_PADDING = 8;
const VIEWPORT_MARGIN = 12;

function findVisibleTarget(targetName: string): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const nodes = document.querySelectorAll<HTMLElement>(
    `[data-onboarding-target="${targetName}"]`
  );
  for (const el of nodes) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return el;
    }
  }
  return null;
}

export function OnboardingTour({
  phase,
  stepIndex,
  steps,
  onStartTour,
  onNextStep,
  onPrevStep,
  onSkip,
  onComplete,
}: OnboardingTourProps) {
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 375,
    height: typeof window !== 'undefined' ? window.innerHeight : 740,
  }));

  const currentStep = steps[stepIndex] ?? null;
  const isLastStep = stepIndex >= steps.length - 1;

  const measureTarget = useCallback(() => {
    if (phase !== 'tour' || !currentStep) {
      setTargetRect(null);
      return;
    }
    setViewport({
      width: window.innerWidth,
      height: window.innerHeight,
    });

    const el = findVisibleTarget(currentStep.target);
    if (!el) {
      setTargetRect(null);
      return;
    }

    const r = el.getBoundingClientRect();
    const paddedLeft = Math.max(4, r.left - CUTOUT_PADDING);
    const paddedTop = Math.max(4, r.top - CUTOUT_PADDING);
    const maxW = window.innerWidth - paddedLeft - 4;
    const maxH = window.innerHeight - paddedTop - 4;

    setTargetRect({
      top: paddedTop,
      left: paddedLeft,
      width: Math.min(r.width + CUTOUT_PADDING * 2, Math.max(0, maxW)),
      height: Math.min(r.height + CUTOUT_PADDING * 2, Math.max(0, maxH)),
    });
  }, [phase, currentStep]);

  // Rola suavemente até o alvo quando muda o passo e acompanha layout/scroll/resize
  useLayoutEffect(() => {
    if (phase !== 'tour' || !currentStep) {
      setTargetRect(null);
      return;
    }

    let rafId = 0;
    let settleTimer = 0;

    const scrollAndMeasure = () => {
      const el = findVisibleTarget(currentStep.target);
      if (el) {
        const prefersReducedMotion =
          typeof window !== 'undefined' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const rect = el.getBoundingClientRect();
        const isOutOfView =
          rect.top < 76 || rect.bottom > window.innerHeight - 96;
        if (isOutOfView) {
          el.scrollIntoView({
            behavior: prefersReducedMotion ? 'auto' : 'smooth',
            block: 'center',
          });
        }
      }
      measureTarget();
      settleTimer = window.setTimeout(measureTarget, 280);
    };

    rafId = window.requestAnimationFrame(scrollAndMeasure);

    const handleReposition = () => measureTarget();
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    const vv = window.visualViewport;
    vv?.addEventListener('resize', handleReposition);
    vv?.addEventListener('scroll', handleReposition);

    const el = findVisibleTarget(currentStep.target);
    let resizeObserver: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(handleReposition);
      resizeObserver.observe(el);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
      vv?.removeEventListener('resize', handleReposition);
      vv?.removeEventListener('scroll', handleReposition);
      resizeObserver?.disconnect();
    };
  }, [phase, currentStep, measureTarget]);

  // Tecla Escape pula o onboarding
  useEffect(() => {
    if (phase === 'idle') return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onSkip();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [phase, onSkip]);

  if (phase === 'idle') return null;

  // Tela inicial rápida de boas-vindas (sem obrigar conta)
  if (phase === 'welcome') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-welcome-title"
        className="fixed inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4 animate-fade-soft"
      >
        <div className="w-full max-w-md bg-surface border border-border-strong rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="w-11 h-11 rounded-xl bg-profit/15 border border-profit/30 flex items-center justify-center text-profit shrink-0">
              <Bike className="w-6 h-6" aria-hidden="true" />
            </div>
            <button
              type="button"
              onClick={onSkip}
              aria-label="Fechar boas-vindas"
              className="min-h-[44px] min-w-[44px] -mt-1.5 -mr-1.5 rounded-xl inline-flex items-center justify-center text-secondary hover:text-primary hover:bg-subtle transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-1.5">
            <h2
              id="onboarding-welcome-title"
              className="text-xl font-extrabold text-primary tracking-tight"
            >
              Bem-vindo ao MotoLucro
            </h2>
            <p className="text-sm text-secondary leading-relaxed">
              O importante é saber seus custos e seus ganhos. Em <strong className="text-primary">30 segundos</strong> você entende como ajustar sua moto e fechar o dia — <strong className="text-primary">sem precisar criar conta</strong>.
            </p>
          </div>

          <div className="bg-subtle border border-border rounded-xl px-3.5 py-2.5 text-xs text-secondary leading-relaxed">
            Seus dados ficam salvos neste aparelho. Você pode testar livremente nos campos destacados durante o guia.
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <Button type="button" variant="primary" size="lg" fullWidth onClick={onStartTour}>
              <span>Começar guia rápido ({steps.length} passos)</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
            <Button type="button" variant="ghost" size="md" fullWidth onClick={onSkip}>
              Pular e usar agora
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentStep) return null;

  // Calcula posição inteligente do card de explicação (abaixo ou acima do recorte)
  const cardWidth = Math.min(380, viewport.width - VIEWPORT_MARGIN * 2);
  const estimatedCardHeight = currentStep.simulateLabel ? 250 : 210;

  let cardTop = Math.max(VIEWPORT_MARGIN, (viewport.height - estimatedCardHeight) / 2);
  let cardLeft = Math.max(VIEWPORT_MARGIN, (viewport.width - cardWidth) / 2);

  if (targetRect) {
    const spaceBelow = viewport.height - (targetRect.top + targetRect.height) - VIEWPORT_MARGIN;
    const spaceAbove = targetRect.top - VIEWPORT_MARGIN;

    if (spaceBelow >= estimatedCardHeight) {
      cardTop = targetRect.top + targetRect.height + 12;
    } else if (spaceAbove >= estimatedCardHeight) {
      cardTop = Math.max(VIEWPORT_MARGIN, targetRect.top - estimatedCardHeight - 12);
    } else if (spaceBelow >= spaceAbove) {
      cardTop = Math.min(
        viewport.height - estimatedCardHeight - VIEWPORT_MARGIN,
        targetRect.top + targetRect.height + 12
      );
    } else {
      cardTop = VIEWPORT_MARGIN;
    }

    const centeredLeft = targetRect.left + targetRect.width / 2 - cardWidth / 2;
    cardLeft = Math.max(
      VIEWPORT_MARGIN,
      Math.min(centeredLeft, viewport.width - cardWidth - VIEWPORT_MARGIN)
    );
  }

  const bottomEdge = targetRect ? targetRect.top + targetRect.height : 0;
  const rightEdge = targetRect ? targetRect.left + targetRect.width : 0;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="onboarding-step-title"
      className="fixed inset-0 z-50 pointer-events-none"
    >
      {/* 4 faixas escuras ao redor do recorte: deixam o alvo 100% interativo e clicável */}
      {targetRect ? (
        <>
          <div
            aria-hidden="true"
            className="fixed left-0 right-0 top-0 bg-black/75 pointer-events-auto"
            style={{ height: `${Math.max(0, targetRect.top)}px` }}
          />
          <div
            aria-hidden="true"
            className="fixed left-0 right-0 bottom-0 bg-black/75 pointer-events-auto"
            style={{ top: `${Math.min(viewport.height, bottomEdge)}px` }}
          />
          <div
            aria-hidden="true"
            className="fixed left-0 bg-black/75 pointer-events-auto"
            style={{
              top: `${targetRect.top}px`,
              height: `${targetRect.height}px`,
              width: `${Math.max(0, targetRect.left)}px`,
            }}
          />
          <div
            aria-hidden="true"
            className="fixed right-0 bg-black/75 pointer-events-auto"
            style={{
              top: `${targetRect.top}px`,
              height: `${targetRect.height}px`,
              left: `${Math.min(viewport.width, rightEdge)}px`,
            }}
          />

          {/* Borda luminosa destacando o campo/botão focado */}
          <div
            aria-hidden="true"
            className="fixed pointer-events-none rounded-2xl border-2 border-profit shadow-[0_0_0_4px_rgba(34,197,94,0.25)] transition-[top,left,width,height] duration-200"
            style={{
              top: `${targetRect.top}px`,
              left: `${targetRect.left}px`,
              width: `${targetRect.width}px`,
              height: `${targetRect.height}px`,
            }}
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          className="fixed inset-0 bg-black/75 pointer-events-auto"
        />
      )}

      {/* Card flutuante de instrução do passo */}
      <div
        className="fixed pointer-events-auto bg-surface border border-border-strong rounded-2xl p-4 shadow-2xl space-y-3 animate-fade-soft"
        style={{
          top: `${Math.max(VIEWPORT_MARGIN, cardTop)}px`,
          left: `${cardLeft}px`,
          width: `${cardWidth}px`,
        }}
      >
        {/* Progresso + Pular */}
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-profit tabular-nums">
            <span className="w-2 h-2 rounded-full bg-profit" aria-hidden="true" />
            Passo {stepIndex + 1} de {steps.length}
          </span>
          <button
            type="button"
            onClick={onSkip}
            className="min-h-[36px] px-2 -mr-1.5 rounded-lg text-xs font-semibold text-secondary hover:text-primary hover:bg-subtle transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
          >
            Pular guia
          </button>
        </div>

        {/* Título + descrição direta */}
        <div className="space-y-1">
          <h3 id="onboarding-step-title" className="text-base font-bold text-primary leading-snug">
            {currentStep.title}
          </h3>
          <p className="text-xs sm:text-sm text-secondary leading-relaxed">
            {currentStep.description}
          </p>
        </div>

        {/* Dica ao vivo opcional (ex.: lucro calculado na hora) */}
        {currentStep.liveHint && (
          <div className="bg-profit/10 border border-profit/30 rounded-xl px-3 py-1.5 text-xs font-semibold text-profit tabular-nums">
            {currentStep.liveHint}
          </div>
        )}

        {/* Atalho opcional de simulação em 1 toque */}
        {currentStep.simulateLabel && currentStep.onSimulate && (
          <button
            type="button"
            onClick={currentStep.onSimulate}
            className="w-full min-h-[40px] px-3 rounded-xl bg-subtle border border-border hover:border-border-strong text-xs font-bold text-primary inline-flex items-center justify-center gap-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
          >
            <Sparkles className="w-3.5 h-3.5 text-cost shrink-0" aria-hidden="true" />
            <span>{currentStep.simulateLabel}</span>
          </button>
        )}

        {/* Navegação Voltar / Próximo ou Concluir */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          {stepIndex > 0 ? (
            <button
              type="button"
              onClick={onPrevStep}
              className="min-h-[44px] px-3 rounded-xl border border-border bg-subtle text-xs font-semibold text-secondary hover:text-primary inline-flex items-center gap-1 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Voltar</span>
            </button>
          ) : (
            <div />
          )}

          <button
            type="button"
            onClick={isLastStep ? onComplete : onNextStep}
            className="min-h-[44px] px-4 rounded-xl bg-action-primary text-action-primary-text text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 hover:brightness-105 active:scale-[0.98] transition-[transform,filter] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
          >
            <span>{isLastStep ? 'Começar a usar' : 'Próximo'}</span>
            {!isLastStep && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
          </button>
        </div>
      </div>
    </div>
  );
}
