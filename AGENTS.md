# MotoLucro — Diretrizes do Projeto & Equipe de UI/UX

## Filosofia do Produto
**"O importante é saber seus custos e seus ganhos."**

O MotoLucro é um web app mobile-first (`React 18 + Vite + TypeScript + Tailwind CSS + Supabase + Bot Telegram`) feito para o dia a dia real de motoboys.
- **Anti-overdelivery:** Não adicionar métricas de vaidade, gráficos complexos ou formulários longos que ninguém mantém atualizados.
- **Velocidade:** Fechar o dia em ≤10 segundos, com uma mão só.
- **Integridade:** Proteger `src/calculations.ts`, `src/earningsExpression.ts`, `src/syncState.ts` e a integração com Supabase/Telegram.

## Equipe de UI/UX e Pipeline de Etapas

| Etapa | Papel | Skills Principais |
| :--- | :--- | :--- |
| **1. Descoberta & Fluxo** | UX Researcher & Arquiteto de Informação | `motolucro-essencialismo`, `motolucro-ux-audit` |
| **2. Direção Visual & Tokens** | UI & Design System Designer | `motolucro-essencialismo`, `motolucro-design-system`, `frontend-design`, `ui-ux-pro-max` |
| **3. Copy & Microinterações** | UX Writer & Interaction Designer | `motolucro-essencialismo`, `web-design-guidelines` |
| **4. Implementação & Componentização** | Design Engineer | `motolucro-essencialismo`, `motolucro-design-system`, `frontend-design` |
| **5. QA Mobile & Acessibilidade** | Design Engineer / QA | `motolucro-ui-qa`, `web-design-guidelines` |

## Regras de Trabalho
- Nunca pular o alinhamento com o usuário entre etapas de decisão (Arquitetura de Informação → Direção Visual → Implementação).
- Toda edição de UI deve terminar com `npm run build` passando sem erros.
