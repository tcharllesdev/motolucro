---
name: motolucro-ui-qa
description: >-
  Checklist rigoroso de QA de Engenharia de UI, Acessibilidade (WCAG), responsividade mobile e
  regressão zero para o projeto MotoLucro. Use na Etapa 5 (Validação Final) e após cada bloco de
  refatoração visual.
---

# MotoLucro — Checklist de QA de UI, Acessibilidade & Regressão Zero

Combine esta skill com `.agents/skills/web-design-guidelines/SKILL.md` e `.agents/skills/motolucro-essencialismo/SKILL.md`.

---

## 1. Regressão Zero (Integridade Funcional)

Verifique obrigatoriamente que nenhuma mudança de UI quebrou:
- [ ] `src/calculations.ts`: cálculos de `fuelCost`, `maintenanceCost`, `unexpectedCost`, `netProfit`, `grossPerKm`, `netPerKm`, `hoursWorked` e `calculatePeriodSummary`.
- [ ] `src/earningsExpression.ts` e `EarningsInput`: soma estilo Excel (`=120+85,50`), botão `+`, resolução no `Enter` e no `blur`.
- [ ] Auto-preenchimento do `KM Inicial` com o último `KM Final` registrado.
- [ ] `src/syncState.ts`: rastreamento de alterações locais pendentes, merge com nuvem e persistência em `localStorage`.
- [ ] Fluxos de edição (principal e inline), exclusão com confirmação + *Undo*, exportação e vínculo do Bot Telegram.

---

## 2. Ergonomia Mobile & Layout (360px, 390px, 430px e Desktop)

- [ ] Nenhum overflow horizontal em viewport de `360px`.
- [ ] Barra inferior respeita `safe-area-inset-bottom` e não sobrepõe o último botão da página.
- [ ] Todos os botões principais têm altura ≥ 48px; botões de ícone/ação têm área clicável ≥ 44×44px.
- [ ] Inputs têm `font-size >= 16px` em mobile e `inputMode` correto (`decimal` para KM/custos, `text` para expressão de ganhos).
- [ ] Todos os valores financeiros e de KM usam `tabular-nums`.

---

## 3. Acessibilidade (WCAG AA)

- [ ] Contraste de texto ≥ 4.5:1 (texto normal) e ≥ 3:1 (texto grande, ícones e bordas de input).
- [ ] Todos os inputs possuem `<label htmlFor>` associado e mensagens de erro acessíveis (`role="alert"` / `aria-invalid` / `aria-describedby`).
- [ ] Feedbacks dinâmicos (toast, undo, status de sync) usam `role="status"` / `aria-live="polite"`.
- [ ] Navegação por teclado funcional com anel de foco (`focus-visible`) nítido.
- [ ] Respeito a `prefers-reduced-motion` em animações e transições.
- [ ] Ícones decorativos marcados com `aria-hidden="true"` e botões apenas com ícone possuem `aria-label`.

---

## 4. Verificação Técnica Obrigatória

1. Rodar `npm run build` (`tsc -b && vite build`) e garantir **exit code 0** sem erros de TypeScript.
2. Conferir que `src/App.tsx` e os componentes extraídos estão limpos, tipados e sem código morto.
3. Registrar no relatório de QA: o que foi validado, eventuais pendências e confirmação de build verde.
