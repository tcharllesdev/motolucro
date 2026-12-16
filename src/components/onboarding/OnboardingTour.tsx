import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Bike, Check, X } from 'lucide-react';
import { Button } from '../ui/Button';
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

const CUTOUT_PADDING = 10;
const VIEWPORT_MARGIN = 12;
const STICKY_HEADER_CLEARANCE = 76;

function readViewportMetrics(): ViewportMetrics {
  if (typeof window === 'undefined') {
    return { width: 375, height: 740, offsetTop: 0, offsetLeft: 0 };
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
    return Math.min(24, Math.max(14, Math.round(parsed + 4)));
  }
  return 16;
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
  const [cardHeight, setCardHeight] = useState<number>(280);
  const [openOtherGroups, setOpenOtherGroups] = useState<Record<string, boolean>>({});
  const [otherDrafts, setOtherDrafts] = useState<Record<string, string>>({});
  const cardRef = useRef<HTMLDivElement | null>(null);
  const welcomeDialogRef = useRef<HTMLDivElement | null>(null);

  const [viewport, setViewport] = useState<ViewportMetrics>(readViewportMetrics);

  const currentStep = steps[stepIndex] ?? null;
  const isLastStep = stepIndex >= steps.length - 1;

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
    let settleTimer = 0;

    const scrollAndMeasure = () => {
      const el = findVisibleTarget(currentStep.target);
      if (el) {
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
            bestAvailable < 360
          ) {
            const deltaY = rect.top - desiredTop;
            if (Math.abs(deltaY) > 12) {
              window.scrollBy({
                top: deltaY,
                behavior: prefersReducedMotion ? 'auto' : 'smooth',
              });
            }
          }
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
        ref={welcomeDialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-welcome-title"
        className="fixed inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4 animate-fade-soft focus:outline-none"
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
              O importante é saber seus custos e seus ganhos. Em{' '}
              <strong className="text-primary">30 segundos</strong> você já configura sua moto e testa seu primeiro fechamento com 1 toque —{' '}
              <strong className="text-primary">sem precisar criar conta</strong>.
            </p>
          </div>

          <div className="bg-subtle border border-border rounded-xl px-3.5 py-2.5 text-xs text-secondary leading-relaxed">
            Tudo fica salvo neste aparelho e você pode pular o guia quando quiser.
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

  // Calcula posição inteligente do card de explicação usando a altura real medida e visualViewport
  const visibleTop = viewport.offsetTop;
  const visibleBottom = viewport.offsetTop + viewport.height;
  const visibleLeft = viewport.offsetLeft;
  const visibleRight = viewport.offsetLeft + viewport.width;

  const cardWidth = Math.min(400, viewport.width - VIEWPORT_MARGIN * 2);
  let maxCardHeight = Math.max(150, viewport.height - VIEWPORT_MARGIN * 2);
  const effectiveCardHeight = Math.min(cardHeight, maxCardHeight);

  let cardTop = Math.max(visibleTop + VIEWPORT_MARGIN, visibleTop + (viewport.height - effectiveCardHeight) / 2);
  let cardLeft = Math.max(visibleLeft + VIEWPORT_MARGIN, visibleLeft + (viewport.width - cardWidth) / 2);

  if (targetRect) {
    const aboveBottomLimit = Math.min(targetRect.top - 12, visibleBottom - VIEWPORT_MARGIN);
    const usableAbove = aboveBottomLimit - (visibleTop + VIEWPORT_MARGIN);
    const belowTopLimit = Math.max(targetRect.top + targetRect.height + 12, visibleTop + VIEWPORT_MARGIN);
    const usableBelow = (visibleBottom - VIEWPORT_MARGIN) - belowTopLimit;

    const placeBelow =
      usableBelow >= cardHeight || (usableAbove < cardHeight && usableBelow >= usableAbove);

    if (placeBelow) {
      maxCardHeight = Math.max(140, Math.floor(usableBelow));
      cardTop = belowTopLimit;
    } else {
      maxCardHeight = Math.max(140, Math.floor(usableAbove));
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

          {/* Recorte visual único: overlay escuro acompanha exatamente o border-radius sem cantos retos vazando */}
          <div
            aria-hidden="true"
            className="fixed pointer-events-none border-2 border-profit transition-[top,left,width,height,border-radius] duration-200"
            style={{
              top: `${targetRect.top}px`,
              left: `${targetRect.left}px`,
              width: `${targetRect.width}px`,
              height: `${targetRect.height}px`,
              borderRadius: `${targetRect.radius}px`,
              boxShadow:
                '0 0 0 4px rgba(34, 197, 94, 0.25), 0 0 0 9999px rgba(0, 0, 0, 0.72)',
            }}
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          className="fixed inset-0 bg-black/75 pointer-events-auto"
        />
      )}

      {/* Card flutuante de instrução + escolhas rápidas em 1 toque */}
      <div
        ref={cardRef}
        className="fixed pointer-events-auto bg-surface border border-border-strong rounded-2xl p-4 shadow-2xl space-y-3 overflow-y-auto overscroll-contain animate-fade-soft"
        style={{
          top: `${Math.max(visibleTop + VIEWPORT_MARGIN, cardTop)}px`,
          left: `${cardLeft}px`,
          width: `${cardWidth}px`,
          maxHeight: `${maxCardHeight}px`,
        }}
      >
        {/* Progresso + Pular (sempre acessível) */}
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-profit tabular-nums">
            <span className="w-2 h-2 rounded-full bg-profit" aria-hidden="true" />
            Passo {stepIndex + 1} de {steps.length}
          </span>
          <button
            type="button"
            onClick={onSkip}
            className="min-h-[44px] px-2.5 -my-1.5 -mr-2 rounded-lg text-xs font-semibold text-secondary hover:text-primary hover:bg-subtle transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary"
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

        {/* Grupos de múltipla escolha rápida + opção "Outro" */}
        {currentStep.choiceGroups && currentStep.choiceGroups.length > 0 && (
          <div className="space-y-2.5">
            {currentStep.choiceGroups.map((group) => {
              const isOtherOpen = Boolean(openOtherGroups[group.id]);
              const anyPresetSelected = group.options.some((o) => o.selected);
              const hasCustomValue =
                Boolean(otherDrafts[group.id]) || Boolean(group.otherInput?.initialValue);
              const showOtherSelected = isOtherOpen || (!anyPresetSelected && hasCustomValue);
              const otherPanelId = `onboarding-other-${currentStep.id}-${group.id}`;

              return (
                <div key={group.id} className="space-y-1.5">
                  <span className="block text-xs font-semibold text-secondary">
                    {group.label}
                  </span>

                  <div className="flex flex-wrap gap-1.5" role="group" aria-label={group.label}>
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
                            'min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 tabular-nums transition-colors duration-150',
                            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary',
                            active
                              ? 'bg-action-primary text-action-primary-text'
                              : 'bg-subtle border border-border text-primary hover:border-border-strong',
                          ].join(' ')}
                        >
                          {active && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                          <span>{opt.label}</span>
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
                          'min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 transition-colors duration-150',
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action-primary',
                          showOtherSelected
                            ? 'bg-profit/15 border border-profit/45 text-profit'
                            : 'bg-subtle border border-border text-secondary hover:text-primary hover:border-border-strong',
                        ].join(' ')}
                      >
                        <span>Outro</span>
                      </button>
                    )}
                  </div>

                  {isOtherOpen && group.otherInput && (
                    <div id={otherPanelId} className="pt-0.5 animate-fade-soft">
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

        {/* Retorno ao vivo do impacto da escolha */}
        {currentStep.liveHint && (
          <div className="bg-profit/10 border border-profit/30 rounded-xl px-3 py-1.5 text-xs font-semibold text-profit tabular-nums">
            {currentStep.liveHint}
          </div>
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
