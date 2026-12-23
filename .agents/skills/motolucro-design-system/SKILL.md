---
name: motolucro-design-system
description: >-
  Diretrizes de direção visual, design tokens, tipografia financeira e arquitetura de componentes
  React + Tailwind CSS para o MotoLucro. Use na Etapa 2 (Direção Visual & Tokens) e na Etapa 4
  (Implementação e Componentização).
---

# MotoLucro — Design System Minimalista & Utilitário

Combine esta skill com `.agents/skills/motolucro-essencialismo/SKILL.md`, `.agents/skills/frontend-design/SKILL.md` e `.agents/skills/ui-ux-pro-max/SKILL.md`.
Em caso de conflito entre estética exuberante e clareza/velocidade, **o essencialismo do MotoLucro sempre vence**.

---

## 1. Identidade Visual (Estética Alvo)

O MotoLucro deve transmitir: **precisão de painel de moto + clareza de app financeiro moderno + zero frescura**.
- **Evitar:** estética "template genérico de dashboard dark Tailwind" (`slate-950` + `slate-900` + bordas pesadas por toda parte + texto `10px` em caixa alta).
- **Buscar:** superfícies limpas (máximo 2 níveis de elevação), respiro intencional (escala 8pt), tipografia nítida com números protagonistas e cor usada com disciplina semântica.

---

## 2. Regras Técnicas Obrigatórias (React + Tailwind)

### Tipografia & Números
- Todo valor monetário (`R$`), KM, hora e taxa por KM **DEVE** usar `tabular-nums` (`font-variant-numeric: tabular-nums`).
- Escala legível em movimento/rua:
  - Evitar textos abaixo de `12px` (`text-xs`) para informações importantes.
  - Inputs em mobile devem ter pelo menos `16px` (`text-base`) para evitar zoom automático no iOS Safari.
  - Destaque claro para o **Lucro Líquido** (peso e tamanho claramente superiores aos custos secundários).

### Cor & Semântica
Referência oficial de tokens, tipografia (`Geist`) e logotipo: `docs/brand-guidelines.md`.

- **Marca (`--brand` / Laranja-Sinal):** selo exclusivo para logotipo, ícone do app e destaques pontuais do onboarding. Nunca usar junto de valores financeiros nem em texto pequeno.
- **Ação Principal & Seleção (`--action-primary`):** grafite (`#141619` no Sol) e giz (`#F2F4F7` na Noite) para botão principal, aba ativa, chip selecionado e foco.
- **Lucro & Meta (`--profit`):** verde reservado **somente** para lucro líquido positivo e meta batida (nunca em CTA principal, aba ativa, ganho bruto ou status neutro de sync).
- **Custo / Atenção / Pendente local (`--cost`):** âmbar quente e sóbrio.
- **Prejuízo / Erro / Destrutivo (`--loss`):** vermelho claro e inequívoco.
- **Nunca depender apenas de cor** para status (combinar com ícone, sinal `+/-` ou rótulo claro).

### Superfícies & Layout Mobile-First
- **Máximo 2 níveis de profundidade:** fundo da tela + superfície de card/seção. Eliminar "card dentro de card dentro de card".
- **Container responsivo:** otimizado para 360px–430px no celular e centralizado confortavelmente em desktop (`max-w-xl` ou `max-w-2xl`).
- **Área de toque:** botões primários ≥ 48px de altura; ícones clicáveis e itens de navegação ≥ 44×44px.
- **Safe area:** respeitar `pb-[env(safe-area-inset-bottom)]` na barra de navegação inferior.

---

## 3. Processo da Etapa 2 (Proposta de Direção Visual)

Antes de alterar o código da aplicação, o UI Designer deve apresentar **2 direções visuais contrastantes** para escolha do usuário:
1. **Direção A — Dark Utilitário de Alto Contraste** (evolução refinada do MVP: superfícies neutras profundas tipo asfalto/grafite em vez de azulado genérico, acento verde cirúrgico, leitura confortável à noite).
2. **Direção B — Adaptável Sol & Noite (Claro + Escuro com alternância)** (modo Claro de altíssimo contraste pensado para sol forte na rua + modo Escuro limpo para a noite, usando CSS variables semânticas).

Cada direção deve especificar:
- Paleta semântica (CSS variables / tokens Tailwind).
- Tipografia (família + hierarquia de tamanhos/pesos).
- Estrutura visual da tela `Fechamento do Dia` e do card de resumo financeiro.
- Inventário de componentes reutilizáveis (`src/components/ui/` + componentes por domínio) para fatiar `src/App.tsx`.
