---
name: motolucro-essencialismo
description: >-
  Guardião da filosofia minimalista do MotoLucro ("O importante é saber seus custos e seus ganhos").
  Use em TODA decisão de UX, arquitetura de informação, design visual, microcopy ou implementação de UI
  para evitar overdelivery, proteger a velocidade de uso no dia a dia do motoboy e impedir regressões funcionais.
---

# MotoLucro — Princípios de Essencialismo em UX/UI

> **Lema do produto:** *"O importante é saber seus custos e seus ganhos."*

A maioria dos apps para entregadores falha por **overdelivery**: excesso de gráficos, metas gamificadas, categorias demais e formulários longos que ninguém consegue manter atualizados no fim de um dia cansativo na rua. O MotoLucro vence pela **clareza radical e velocidade**.

---

## 1. Os 6 Princípios Inegociáveis

1. **Regra dos 10 segundos no Fechamento do Dia**
   - A tarefa principal (lançar ganhos + KM final + salvar) precisa funcionar quase no automático, com **uma única mão (polegar)**, no fim do expediente.
   - Campos opcionais (como horários) nunca podem atrasar ou competir visualmente com os 3 dados vitais: **Quanto entrou**, **Quanto rodou**, **Quanto sobrou limpo**.

2. **Hierarquia de 1 segundo (Olhou, entendeu)**
   - Em qualquer tela financeira, o olho precisa bater primeiro em:
     1. **Lucro Líquido** (o que realmente ficou no bolso)
     2. **Ganho Bruto** vs. **Custos** (de onde veio o número)
   - Detalhes secundários (R$/hora, desdobramento de manutenção, km inicial/final) ficam em segundo plano visual — presentes, mas nunca gritando.

3. **Anti-Overdelivery (Zero Métricas de Vaidade)**
   - Não inventar dashboards complexos, gráficos decorativos, streaks/gamificação, categorias extras ou filtros que o usuário não pediu.
   - Antes de adicionar qualquer elemento à tela, passar pelo **Teste do Corte** abaixo.

4. **Ergonomia de Rua (Sol forte, Noite, Mão cansada)**
   - Alvos de toque ≥ 44–48px em botões principais, abas e ações de lista.
   - Alto contraste real para leitura ao ar livre e sem ofuscamento à noite.
   - Números financeiros e de odômetro sempre com `tabular-nums` para leitura escaneável.

5. **Linguagem de Rua, Zero Jargão Técnico**
   - Nunca expor termos de desenvolvedor (`localStorage`, `UUID`, `sync`) nem siglas crípticas (`L.L`) sem clareza imediata.
   - Textos curtos, diretos, humanos e confiáveis em pt-BR.

6. **Proteção Total do Núcleo Funcional (Ouro do MVP)**
   - Nunca remover, esconder ou quebrar:
     - Soma estilo Excel no campo de ganhos (`=120+85,50` e botão `+`) em `src/components/EarningsInput.tsx`.
     - Auto-preenchimento do `KM Inicial` com o último `KM Final`.
     - Cálculo automático de custo por KM (combustível + manutenção diluída por KM + imprevistos).
     - Funcionamento *offline-first* (`localStorage` + fila `syncState.ts` + sync Supabase).
     - Desfazer exclusão (*Undo*) e vinculação com o Bot do Telegram.

---

## 2. O Teste do Corte (Filtro Obrigatório)

Antes de aprovar qualquer mudança ou novo elemento na UI, responda:

1. **O motoboy usa isso toda semana ou todo dia?** Se for raro, não pode ocupar espaço nobre da tela principal.
2. **Isso ajuda a responder "quanto ganhei" ou "quanto gastei"?** Se não, corte ou mova para uma área secundária.
3. **Dá para remover uma borda, caixa, rótulo ou passo sem perder clareza?** Se sim, remova.
4. **Funciona com uma mão numa tela de 360px?** Se não, redesenhe.
5. **Preserva 100% dos cálculos e dados existentes?** Se há risco, valide em `src/calculations.ts` e `src/syncState.ts`.
