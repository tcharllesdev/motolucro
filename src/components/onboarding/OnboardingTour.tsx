import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { ValoLogo } from '../ui/ValoLogo';
import { OnboardingPhase } from '../../hooks/useOnboarding';

export interface OnboardingChoiceOption {
  id: string;
  label: string;
  selected?: boolean;
  onSelect: () => void;
}

export interface OnboardingCustomInput {
  placeholder: string;
  ariaLabel: string;
  inputMode?: 'decimal' | 'text';
  maxLength?: number;
  initialValue?: string;
  onApply: (rawValue: string) => void;
}

export interface OnboardingChoiceGroup {
  id: string;
  label: string;
  showLabel?: boolean;
  options: OnboardingChoiceOption[];
  otherInput?: OnboardingCustomInput;
}

export interface OnboardingStepConfig {
  id: string;
  target: string;
  title: string;
  description: string;
  choiceGroups?: OnboardingChoiceGroup[];
  liveHint?: string;
  liveHintTone?: 'profit' | 'loss' | 'neutral';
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
  radius: number;
}

interface ViewportMetrics {
  width: number;
  height: number;
  offsetTop: number;
  offsetLeft: number;
}

const CUTOUT_PADDING = 8;
const VIEWPORT_MARGIN = 12;
const STICKY_HEADER_CLEARANCE = 72;

function readViewportMetrics(): ViewportMetrics {
  if (typeof window === 'undefined') {
    return { width: 375, height: 640, offsetTop: 0, offsetLeft: 0 };
  }
  const vv = window.visualViewport;
  return {
    width: vv?.width ?? window.innerWidth,
    height: vv?.height ?? window.innerHeight,
    offsetTop: vv?.offsetTop ?? 0,
    offsetLeft: vv?.offsetLeft ?? 0,
  };
}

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

function resolveCutoutRadius(el: HTMLElement): number {
  if (typeof window === 'undefined') return 16;
  const computed = window.getComputedStyle(el);
  const parsed = parseFloat(computed.borderTopLeftRadius || '0');
  if (Number.isFinite(parsed) && parsed > 0) {
    return Math.min(22, Math.max(14, Math.round(parsed + 4)));
  }
  return 16;
}

function resolveChoiceGridClass(totalItems: number): string {
  switch (totalItems) {
    case 2:
      return 'grid grid-cols-2 gap-1.5';
    case 3:
      return 'grid grid-cols-3 gap-1.5';
    case 4:
      return 'grid grid-cols-4 gap-1.5';
    case 5:
      return 'grid grid-cols-5 gap-1.5';
    default:
      return 'flex flex-wrap gap-1.5';
  }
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
  const [cardHeight, setCardHeight] = useState<number>(216);
  const [openOtherGroups, setOpenOtherGroups] = useState<Record<string, boolean>>({});
  const [otherDrafts, setOtherDrafts] = useState<Record<string, string>>({});
  const cardRef = useRef<HTMLDivElement | null>(null);
  const welcomeDialogRef = useRef<HTMLDivElement | null>(null);

  const [viewport, setViewport] = useState<ViewportMetrics>(readViewportMetrics);

  const currentStep = steps[stepIndex] ?? null;
  const isLastStep = stepIndex >= steps.length - 1;
  const progressPct = steps.length > 0 ? Math.round(((stepIndex + 1) / steps.length) * 100) : 0;

  // Limpa inputs "Outro" abertos ao mudar de passo
  useEffect(() => {
    setOpenOtherGroups({});
    setOtherDrafts({});
  }, [stepIndex, phase]);

  // Move foco para o diálogo de boas-vindas ao abrir
  useEffect(() => {
    if (phase === 'welcome') {
      welcomeDialogRef.current?.focus();
    }
  }, [phase]);

  const measureTarget = useCallback(() => {
    if (phase !== 'tour' || !currentStep) {
      setTargetRect(null);
      return;
    }
    const vp = readViewportMetrics();
    setViewport(vp);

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
      radius: resolveCutoutRadius(el),
    });
  }, [phase, currentStep]);

  // Mede a altura real do card flutuante (inclusive ao abrir "Outro")
  useLayoutEffect(() => {
    if (phase !== 'tour' || !cardRef.current) return;
    const el = cardRef.current;
    const updateHeight = () => {
      const h = el.getBoundingClientRect().height;
      if (h > 0) setCardHeight(h);
    };
    updateHeight();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updateHeight);
    ro.observe(el);
    return () => ro.disconnect();
  }, [phase, stepIndex, openOtherGroups]);

  // Rola suavemente até o alvo maximizando espaço livre para o card (sem sobreposição)
  useLayoutEffect(() => {
    if (phase !== 'tour' || !currentStep) {
      setTargetRect(null);
      return;
    }

    let rafId = 0;
    let fallbackTimer = 0;
    let retryTimer = 0;
    let settleTimer = 0;
    let lateSettleTimer = 0;
    let didRunScrollAndMeasure = false;

    const scrollAndMeasure = () => {
      const el = findVisibleTarget(currentStep.target);
      if (!el) {
        measureTarget();
        return;
      }
      if (didRunScrollAndMeasure) return;
      didRunScrollAndMeasure = true;
      const isFixedChrome = Boolean(el.closest('header, nav'));
      if (!isFixedChrome) {
        const prefersReducedMotion =
          typeof window !== 'undefined' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const rect = el.getBoundingClientRect();
        const vp = readViewportMetrics();
        const desiredTop = STICKY_HEADER_CLEARANCE + CUTOUT_PADDING;
        const spaceAbove = rect.top - CUTOUT_PADDING - VIEWPORT_MARGIN;
        const spaceBelow = vp.height - (rect.bottom + CUTOUT_PADDING) - VIEWPORT_MARGIN;
        const bestAvailable = Math.max(spaceAbove, spaceBelow);

        // Posiciona o alvo logo abaixo do header fixo quando houver pouca folga ou estiver fora da tela
        if (
          rect.top < STICKY_HEADER_CLEARANCE ||
          rect.bottom > vp.height - 92 ||
          bestAvailable < 300
        ) {
          const deltaY = rect.top - desiredTop;
          if (Math.abs(deltaY) > 12) {
            const isFarOffscreen = rect.bottom < 0 || rect.top > vp.height;
            window.scrollBy({
              top: deltaY,
              behavior: prefersReducedMotion || isFarOffscreen ? 'auto' : 'smooth',
            });
          }
        }
      }
      measureTarget();
    };

    measureTarget();
    rafId = window.requestAnimationFrame(scrollAndMeasure);
    fallbackTimer = window.setTimeout(scrollAndMeasure, 16);
    retryTimer = window.setTimeout(scrollAndMeasure, 64);
    settleTimer = window.setTimeout(measureTarget, 260);
    lateSettleTimer = window.setTimeout(measureTarget, 520);

    const handleReposition = () => measureTarget();
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('scrollend', handleReposition, true);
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
      window.clearTimeout(fallbackTimer);
      window.clearTimeout(retryTimer);
      window.clearTimeout(settleTimer);
      window.clearTimeout(lateSettleTimer);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
      window.removeEventListener('scrollend', handleReposition, true);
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
        ref={welcomeDialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-welcome-title"
        className="fixed inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4 animate-fade-soft focus:outline-none"
      >
        <div className="w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto bg-surface border border-border-strong rounded-2xl p-5 shadow-2xl space-y-4">
          <div className="flex items-start justify-between gap-3">
            <ValoLogo
              variant="symbol"
              aria-hidden="true"
              className="w-12 h-12 -ml-1 shrink-0"
            />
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
              Bem-vindo ao Valô
            </h2>
            <p className="text-sm text-secondary leading-relaxed">
              O importante é saber seus custos e seus ganhos. Em{' '}
              <strong className="text-primary">20 segundos</strong> você ajusta sua moto com 1 toque —{' '}
              <strong className="text-primary">sem precisar criar conta</strong>.
            </p>
          </div>

          <div className="bg-subtle border border-border rounded-xl px-3.5 py-2.5 text-xs text-secondary leading-relaxed">
            Tudo fica salvo neste aparelho e você pode pular quando quiser.
          </div>

          <div className="flex flex-col gap-2 pt-0.5">
            <Button type="button" variant="primary" size="lg" fullWidth onClick={onStartTour}>
              <span>Começar guia ({steps.length} passos)</span>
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

  // Calcula posição inteligente do card usando altura real e visualViewport (teclado virtual)
  const visibleTop = viewport.offsetTop;
  const visibleBottom = viewport.offsetTop + viewport.height;
  const visibleLeft = viewport.offsetLeft;
  const visibleRight = viewport.offsetLeft + viewport.width;

  const cardWidth = Math.min(392, viewport.width - VIEWPORT_MARGIN * 2);
  let maxCardHeight = Math.max(150, Math.floor(viewport.height - VIEWPORT_MARGIN * 2));
  const effectiveCardHeight = Math.min(cardHeight, maxCardHeight);

  let cardTop = Math.max(
    visibleTop + VIEWPORT_MARGIN,
    visibleTop + (viewport.height - effectiveCardHeight) / 2
  );
  let cardLeft = Math.max(
    visibleLeft + VIEWPORT_MARGIN,
    visibleLeft + (viewport.width - cardWidth) / 2
  );

  if (targetRect) {
    const aboveBottomLimit = Math.min(targetRect.top - 12, visibleBottom - VIEWPORT_MARGIN);
    const usableAbove = aboveBottomLimit - (visibleTop + VIEWPORT_MARGIN);
    const belowTopLimit = Math.max(
      targetRect.top + targetRect.height + 12,
      visibleTop + VIEWPORT_MARGIN
    );
    const usableBelow = visibleBottom - VIEWPORT_MARGIN - belowTopLimit;

    const placeBelow =
      usableBelow >= cardHeight || (usableAbove < cardHeight && usableBelow >= usableAbove);

    if (placeBelow) {
      maxCardHeight = Math.max(150, Math.floor(usableBelow));
      cardTop = belowTopLimit;
    } else {
      maxCardHeight = Math.max(150, Math.floor(usableAbove));
      const renderedHeight = Math.min(cardHeight, maxCardHeight);
      cardTop = Math.max(visibleTop + VIEWPORT_MARGIN, aboveBottomLimit - renderedHeight);
    }

    const centeredLeft = targetRect.left + targetRect.width / 2 - cardWidth / 2;
    cardLeft = Math.max(
      visibleLeft + VIEWPORT_MARGIN,
      Math.min(centeredLeft, visibleRight - cardWidth - VIEWPORT_MARGIN)
    );
  }

  const bottomEdge = targetRect ? targetRect.top + targetRect.height : 0;
  const rightEdge = targetRect ? targetRect.left + targetRect.width : 0;
  const liveHintTone = currentStep.liveHintTone ?? 'neutral';
  const liveHintClass =
    liveHintTone === 'loss'
      ? 'bg-loss/10 border-loss/35 text-loss'
      : liveHintTone === 'profit'
        ? 'bg-profit/10 border-profit/30 text-profit'
        : 'bg-subtle border-border text-primary';

  const handleAdvance = () => {
    if (isLastStep) {
      onComplete();
    } else {
      onNextStep();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="onboarding-step-title"
      className="fixed inset-0 z-50 pointer-events-none"
    >
      {targetRect ? (
        <>
          {/* 4 bloqueadores transparentes fora do recorte (deixam o campo iluminado 100% interativo) */}
          <div
            aria-hidden="true"
            className="fixed left-0 right-0 top-0 pointer-events-auto"
            style={{ height: `${Math.max(0, targetRect.top)}px` }}
          />
          <div
            aria-hidden="true"
            className="fixed left-0 right-0 bottom-0 pointer-events-auto"
            style={{ top: `${Math.min(window.innerHeight, bottomEdge)}px` }}
          />
          <div
            aria-hidden="true"
            className="fixed left-0 pointer-events-auto"
            style={{
              top: `${targetRect.top}px`,
              height: `${targetRect.height}px`,
              width: `${Math.max(0, targetRect.left)}px`,
            }}
          />
          <div
            aria-hidden="true"
            className="fixed right-0 pointer-events-auto"
            style={{
              top: `${targetRect.top}px`,
              height: `${targetRect.height}px`,
              left: `${Math.min(window.innerWidth, rightEdge)}px`,
            }}
          />

          {/* Recorte visual único: overlay escuro acompanha exatamente o border-radius sem cantos retos */}
          <div
            aria-hidden="true"
            className="fixed pointer-events-none border-2 border-brand transition-[top,left,width,height,border-radius] duration-200"
            style={{
              top: `${targetRect.top}px`,
              left: `${targetRect.left}px`,
              width: `${targetRect.width}px`,
              height: `${targetRect.height}px`,
              borderRadius: `${targetRect.radius}px`,
              boxShadow:
                '0 0 0 4px rgb(var(--brand) / 0.28), 0 0 0 9999px rgba(0, 0, 0, 0.72)',
            }}
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          className="fixed inset-0 bg-black/75 pointer-events-auto"
        />
      )}

      {/* Card compacto flex-col: cabeçalho + rodapé sempre ancorados, zero scroll em telas padrão */}
      <div
        ref={cardRef}
        data-onboarding-card="true"
        className="fixed pointer-events-auto bg-surface border border-border-strong rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-fade-soft"
        style={{
          top: `${Math.max(visibleTop + VIEWPORT_MARGIN, cardTop)}px`,
          left: `${cardLeft}px`,
          width: `${cardWidth}px`,
          maxHeight: `${maxCardHeight}px`,
        }}
      >
        {/* Barra de progresso sutil no topo */}
        <div
          aria-hidden="true"
          className="h-1 w-full bg-subtle shrink-0 overflow-hidden"
        >
          <div
            className="h-full bg-brand transition-[width] duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Cabeçalho compacto fixo: passo + feedback ao vivo + Pular */}
        <div className="shrink-0 px-3.5 pt-2 pb-1 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary tabular-nums shrink-0">
              <span className="w-2 h-2 rounded-full bg-brand" aria-hidden="true" />
              <span className="sr-only">Passo </span>
              {stepIndex + 1}/{steps.length}
            </span>

            {currentStep.liveHint && (
              <span
                className={[
                  'inline-flex items-center px-2 py-0.5 rounded-full border text-xs font-bold tabular-nums truncate',
                  liveHintClass,
                ].join(' ')}
              >
                {currentStep.liveHint}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onSkip}
            className="min-h-[44px] px-2.5 -my-2 -mr-2 rounded-xl text-xs font-semibold text-secondary hover:text-primary hover:bg-subtle transition-colors duration-150 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
          >
            Pular
          </button>
        </div>

        {/* Corpo enxuto (overflow-y-auto apenas como rede de segurança se teclado virtual encolher muito) */}
        <div
          data-onboarding-body="true"
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3.5 pt-1 pb-2.5 space-y-2.5"
        >
          <div className="space-y-0.5">
            <h3
              id="onboarding-step-title"
              className="text-[15px] font-bold text-primary leading-snug"
            >
              {currentStep.title}
            </h3>
            <p className="text-xs text-secondary leading-snug">
              {currentStep.description}
            </p>
          </div>

          {currentStep.choiceGroups && currentStep.choiceGroups.length > 0 && (
            <div className="space-y-2">
              {currentStep.choiceGroups.map((group) => {
                const isOtherOpen = Boolean(openOtherGroups[group.id]);
                const anyPresetSelected = group.options.some((o) => o.selected);
                const hasCustomValue =
                  Boolean(otherDrafts[group.id]) || Boolean(group.otherInput?.initialValue);
                const showOtherSelected = isOtherOpen || (!anyPresetSelected && hasCustomValue);
                const otherPanelId = `onboarding-other-${currentStep.id}-${group.id}`;
                const totalButtons = group.options.length + (group.otherInput ? 1 : 0);
                const gridClass = resolveChoiceGridClass(totalButtons);
                const shouldShowLabel =
                  group.showLabel ?? (currentStep.choiceGroups?.length ?? 0) > 1;

                return (
                  <div key={group.id} className="space-y-1.5">
                    {shouldShowLabel && (
                      <span className="block text-xs font-semibold text-secondary">
                        {group.label}
                      </span>
                    )}

                    <div className={gridClass} role="group" aria-label={group.label}>
                      {group.options.map((opt) => {
                        const active = Boolean(opt.selected) && !isOtherOpen;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => {
                              setOpenOtherGroups((prev) => ({ ...prev, [group.id]: false }));
                              setOtherDrafts((prev) => {
                                if (!(group.id in prev)) return prev;
                                const next = { ...prev };
                                delete next[group.id];
                                return next;
                              });
                              opt.onSelect();
                            }}
                            className={[
                              'min-h-[44px] px-1 rounded-xl text-xs font-bold inline-flex items-center justify-center whitespace-nowrap tabular-nums transition-colors duration-150',
                              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary',
                              active
                                ? 'bg-action-primary text-action-primary-text shadow-sm'
                                : 'bg-subtle border border-border text-primary hover:border-border-strong',
                            ].join(' ')}
                          >
                            {opt.label}
                          </button>
                        );
                      })}

                      {group.otherInput && (
                        <button
                          type="button"
                          aria-expanded={isOtherOpen}
                          aria-controls={otherPanelId}
                          onClick={() => {
                            const nextOpen = !openOtherGroups[group.id];
                            setOpenOtherGroups((prev) => ({ ...prev, [group.id]: nextOpen }));
                            if (
                              nextOpen &&
                              otherDrafts[group.id] === undefined &&
                              group.otherInput?.initialValue
                            ) {
                              const initial = group.otherInput.initialValue;
                              setOtherDrafts((d) => ({ ...d, [group.id]: initial }));
                            }
                          }}
                          className={[
                            'min-h-[44px] px-1 rounded-xl text-xs font-bold inline-flex items-center justify-center whitespace-nowrap transition-colors duration-150',
                            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary',
                            showOtherSelected
                              ? 'bg-action-primary text-action-primary-text shadow-sm'
                              : 'bg-subtle border border-border text-secondary hover:text-primary hover:border-border-strong',
                          ].join(' ')}
                        >
                          Outro
                        </button>
                      )}
                    </div>

                    {isOtherOpen && group.otherInput && (
                      <div id={otherPanelId} className="animate-fade-soft">
                        <input
                          type="text"
                          inputMode={group.otherInput.inputMode ?? 'decimal'}
                          autoComplete="off"
                          autoFocus
                          maxLength={group.otherInput.maxLength ?? 24}
                          aria-label={group.otherInput.ariaLabel}
                          placeholder={group.otherInput.placeholder}
                          value={otherDrafts[group.id] ?? ''}
                          onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest' })}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAdvance();
                            }
                          }}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setOtherDrafts((prev) => ({ ...prev, [group.id]: raw }));
                            group.otherInput?.onApply(raw);
                          }}
                          className="w-full h-11 bg-subtle border border-action-primary/70 rounded-xl px-3 text-base font-semibold text-primary placeholder:text-muted placeholder:font-normal placeholder:text-xs tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary/30"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Rodapé sempre ancorado e visível: Voltar + Próximo / Começar a usar */}
        <div className="shrink-0 px-3.5 py-2 border-t border-border/60 bg-surface flex items-center justify-between gap-2">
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
            data-onboarding-next="true"
            onClick={handleAdvance}
            className="min-h-[44px] px-4 rounded-xl bg-action-primary text-action-primary-text text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 hover:bg-action-primary/85 active:bg-action-primary/75 active:scale-[0.98] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
          >
            <span>{isLastStep ? 'Começar a usar' : 'Próximo'}</span>
            {!isLastStep && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
          </button>
        </div>
      </div>
    </div>
  );
}
