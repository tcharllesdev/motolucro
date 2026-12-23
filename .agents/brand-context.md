# MotoLucro — Brand Context (Base Estratégica)

> Arquivo de referência lido automaticamente pelas skills `brand-identity`, `brand-guidelines`, `brand-positioning`, `brand` e `svg-logo-designer`.

## 1. Produto & Essência
- **Nome:** MotoLucro
- **Categoria:** Web app financeiro mobile-first (com suporte completo Desktop + Bot no Telegram) para entregadores de moto / motoboys no Brasil.
- **Lema central:** *"O importante é saber seus custos e seus ganhos."*
- **Proposta de valor:** Controle financeiro radicalmente simples, rápido (fechar o dia em ≤10s, sem precisar criar conta) e honesto — calcula lucro líquido real descontando combustível, desgaste de peças por km e imprevistos, além de estimativa mensal e gráfico semanal.
- **Anti-posicionamento (o que combatemos):** Apps da categoria com *overdelivery* de gráficos complexos, gamificação rasa, formulários longos e visual poluído que ninguém consegue manter atualizado na rotina cansativa da rua.

## 2. Público-Alvo Real
- Motoboys e entregadores autônomos no Brasil (rodando em múltiplos apps: iFood, Uber, 99, Lalamove, particular — moto própria 125–160cc / 250cc+ ou alugada).
- **Contexto real de uso:** Celular na mão cansada no fim do expediente, sob sol forte no guidão/posto ou à noite em casa; precisa de leitura imediata ("olhou, entendeu"), zero jargão corporativo e zero barreira de cadastro.

## 3. Estado Atual da Marca & Diretriz de Co-Criação
- **Quem decide a marca:** O fundador do projeto é **UI/UX Designer** — manteve a interface intencionalmente neutra (tokens *Sol & Noite* provisórios + ícone genérico `<Bike />` da Lucide) até validar produto, segurança e onboarding.
- **Em aberto para construir agora (foco atual):**
  - Território de marca, personalidade e posicionamento visual;
  - Logotipo proprietário (símbolo/monograma/wordmark em SVG escalável + favicon + app icon);
  - Paleta de marca autoral (integrada aos temas Claro "Sol" e Escuro "Noite" respeitando WCAG AA/AAA);
  - Direção tipográfica, linguagem visual de superfícies/ícones/ilustrações sutis e Brand Book (`docs/brand-guidelines.md`).
- **Restrições técnicas reais do produto:**
  - Stack: React 18 + TypeScript + Tailwind CSS 3 + Vite 6 + Lucide Icons (tokens semânticos em `src/index.css` e `tailwind.config.js`).
  - Manter `tabular-nums` em valores financeiros/KM, contraste WCAG AA mínimo em Claro e Escuro, e fidelidade absoluta ao essencialismo (`motolucro-essencialismo`).

## 4. Decisões do Fundador (22/12/2026)
> Prevalecem sobre a seção 3 onde houver conflito.

- **Nome de trabalho:** **Valô** (seguir com ele *por enquanto*, sem registro no INPI verificado). O app publicado continua se chamando MotoLucro até decisão explícita de renomear.
- **Personalidade:** parceiro de corre + minimalista. Prático e objetivo.
- **Referências:** iFood e Apple (UI moderna, minimalismo para realizar tarefas, bom contraste, hierarquia tipográfica que guia o usuário).
- **Símbolo:** abstrato ou pictórico.
- **Zona proibida:** neon padrão de IA, gradiente forçado, tom forte sem necessidade, poluição visual, cor competindo com informação (ex.: verde em tudo).
- **Território visual:** **Tinta & Sinal**. Descartados: Cobalto Preciso, Petróleo & Concreto.
- **Tipografia:** **Geist** (família única, `tabular-nums` em valores e KM). Descartada: Onest.

### Tokens aprovados (fonte: `.territory-t1` em `brand/storyboard-valo.html`)
| Token | Sol | Noite |
| :--- | :--- | :--- |
| `--brand` | `#CC4414` | `#F06A3A` |
| `--brand-on` | `#FFFFFF` | `#111315` |
| `--action-primary` | `#141619` | `#F2F4F7` |
| `--action-primary-text` | `#FFFFFF` | `#111315` |
| `--canvas` | `#F3F3F1` | `#0F1113` |
| `--surface` | `#FFFFFF` | `#181B1F` |
| `--subtle` | `#EAEAE6` | `#22262C` |
| `--border` | `#DCDCD6` | `#2C313A` |
| `--text-primary` | `#141619` | `#F2F4F7` |
| `--text-secondary` | `#4E535C` | `#A9B0BC` |
| `--text-muted` | `#686E78` | `#848C99` |
| `--profit` | `#0F7A42` | `#38C982` |
| `--cost` | `#8F5A00` | `#E5B54F` |
| `--loss` | `#C4252D` | `#F26B6B` |

### Regras de uso da cor
- Laranja-Sinal é **selo**: só logo, ícone do app e onboarding. Ação principal é grafite/giz. Verde só para lucro/meta.
- Laranja e vermelho de prejuízo são vizinhos (cerca de 19° de matiz no Sol e 16° na Noite, com luminância quase igual). Laranja nunca aparece junto de valor financeiro, e prejuízo sempre leva sinal `-` ou rótulo.
- `--brand` sobre `--canvas` no Sol dá 4,29:1, abaixo de AA para texto normal. Não usar laranja em texto pequeno.

### Logo aprovado: Líquido (22/12/2026)
- **Conceito:** bloco cortado em duas partes. A fatia menor é o custo, a maior é o que sobra. Descartados: Painel e Percurso.
- **Corte ascendente:** a diagonal sobe da esquerda para a direita, com a fatia menor embaixo à direita. A versão que desce, em `brand/logo-valo.html`, foi substituída.
- **Ícone do app:** o corte atravessa o ícone inteiro, de borda a borda. Nunca um bloco dentro de outro bloco.
- **Wordmark:** `Valô` em Geist 700 com o circunflexo original da fonte, sem acento redesenhado.
- **Referência visual aprovada:** `brand/logo-valo-ajustes.html`.
- **Cores:** mantidos os tokens aprovados acima. O par alternativo sugerido na prancha não foi adotado.
