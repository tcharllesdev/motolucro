---
name: motolucro-ux-audit
description: >-
  Roteiro estruturado para realizar Auditoria de UX, avaliação heurística e proposta de Arquitetura de
  Informação no projeto MotoLucro. Use na Etapa 1 (Descoberta & Fluxo) ou ao avaliar novas telas e jornadas.
---

# MotoLucro — Protocolo de Auditoria de UX & Arquitetura de Informação

Antes de executar este roteiro, leia obrigatoriamente `.agents/skills/motolucro-essencialismo/SKILL.md`.

---

## 1. Escopo da Auditoria no Código

Inspecione diretamente os arquivos reais do projeto (sem suposições):
- `src/App.tsx` — Header, banners de status/undo/erro, as 5 abas (`lancar`, `historico`, `custos`, `imprevistos`, `nuvem`) e barra de navegação inferior.
- `src/components/EarningsInput.tsx` e `src/components/DateInput.tsx` — Experiência dos campos críticos.
- `src/calculations.ts` — Quais métricas existem e quais realmente merecem destaque visual.
- `src/syncState.ts` — Estados de dados locais vs. nuvem e como isso aparece ao usuário.

---

## 2. Jornadas Críticas a Auditar (Medir atrito real)

Avalie cada jornada contando **número de toques, decisões mentais e ruído visual**:

1. **Fechamento do Dia (diária — tarefa #1)**
   - Abrir o app → confirmar data/KM inicial → lançar valor ganho (incluindo soma de apps) → lançar KM final → conferir lucro real → salvar.
2. **Consulta Rápida de Desempenho (semanal/mensal — tarefa #2)**
   - Abrir Histórico → filtrar período → bater o olho em Bruto × Custos × Lucro Líquido → editar ou corrigir um dia.
3. **Ajuste de Custos da Moto (mensal/eventual — tarefa #3)**
   - Atualizar preço da gasolina, consumo ou peça de manutenção (óleo, pneu, relação).
4. **Registro de Imprevisto (pontual — tarefa #4)**
   - Registrar gasto inesperado (furo de pneu, guincho, multa, peça quebrada) e entender como impacta o lucro do dia/mês.
5. **Conta, Backup na Nuvem e Telegram (setup inicial / eventual — tarefa #5)**
   - Entender se os dados estão seguros, fazer login/sync e vincular o bot do Telegram sem medo de perder dados locais.

---

## 3. Dimensões de Avaliação

Para cada tela/aba, avalie:
- **Arquitetura de Informação & Navegação:** As 5 abas atuais (`Lançar`, `Histórico`, `Custos`, `Imprevistos`, `Nuvem`) são ideais ou há sobreposição (ex.: `Custos` + `Imprevistos` juntos vs. separados; `Nuvem/Conta` no header vs. bottom nav)?
- **Orçamento Cognitivo:** Quantos números, badges e rótulos competem ao mesmo tempo?
- **Ergonomia Mobile (360px–430px):** Zona do polegar, altura do formulário, rolagem excessiva, botões pequenos ou próximos demais.
- **Clareza de Estados:** Modo edição, alterações pendentes locais, erro de validação, lista vazia, exclusão com desfazer.
- **Microcopy:** Onde há jargão técnico, textos longos demais ou abreviações pouco claras.

---

## 4. Formato Obrigatório do Relatório de Auditoria

Entregue um relatório estruturado contendo:
1. **Resumo Executivo** (os 3–5 maiores gargalos de UX hoje).
2. **Tabela de Achados Priorizados**:
   - `ID` | `Severidade (P0/P1/P2)` | `Tela/Jornada` | `Evidência no Código (arquivo/linhas)` | `Impacto no Motoboy` | `Recomendação Enxuta`
3. **Proposta de Arquitetura de Informação (Antes × Depois)**:
   - Estrutura recomendada de navegação (quantas abas, o que fica em cada uma, o que vai para o topo/drawer/sheet).
   - Hierarquia visual recomendada para a tela principal (`Fechamento do Dia`) e `Histórico`.
4. **O que NÃO mexer** (lista explícita de acertos funcionais preservados).
