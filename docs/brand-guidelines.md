# Valô — Manual de Marca (Brand Guidelines)

> **Aviso de status:** **Valô** é o **nome de trabalho** da identidade visual em desenvolvimento. O registro de marca no **INPI não foi verificado** ainda, e o aplicativo publicado continua se chamando **MotoLucro** até decisão explícita do fundador de renomear.

Este guia é a referência prática de marca para design e desenvolvimento no dia a dia.

---

## 1. Essência, Posicionamento e Voz

- **Lema do produto:** *"O importante é saber seus custos e seus ganhos."*
- **Papel na rotina:** Fechamento financeiro de bolso para entregadores de moto no Brasil — lançar o dia em ≤10 segundos, com uma mão só, sem cadastro obrigatório e sem gráficos de vaidade.
- **Personalidade:** Parceiro de corre + minimalista. Prático, direto e confiável.
- **Referências de craft:** Clareza de interface e ritmo brasileiro do **iFood** somados à disciplina tipográfica, contraste e silêncio visual da **Apple**.
- **Anti-posicionamento:** Zero overdelivery, zero gamificação rasa, zero neon/gradiente de IA, zero cara de planilha ou banco engessado.

---

## 2. Logotipo (`Líquido`)

### Conceito
Um bloco sólido cortado por uma diagonal **ascendente** (da esquerda para a direita) em duas massas: a fatia menor, embaixo à direita, representa os custos; o volume maior, em cima à esquerda, representa o que fica limpo no bolso.

### Construção, Área de Proteção e Tamanho Mínimo
- **Grid do símbolo master:** `64×64` (bloco de `48×48` com cantos externos `r = 10u`, corte diagonal transparente a `45°` subindo da esquerda para a direita com canal de `5,66u`).
- **Wordmark:** `Valô` composto em **Geist 700** (`tracking -0,032em`) usando o **circunflexo original da fonte** (convertido em `<path>` nos SVGs finais para não depender de fonte instalada).
- **Assinatura horizontal:** `viewBox="0 0 153 56"` — símbolo `48×48` à esquerda, respiro horizontal de `14u` e wordmark `Valô` opticamente centralizado pela altura das maiúsculas.
- **Área de proteção (respiro mínimo):** `1x = 12u` ao redor do símbolo (`25%` da largura do bloco). Nenhum texto, botão ou borda deve invadir essa margem.
- **Tamanho mínimo:**
  - **Símbolo isolado:** `16×16px` — **obrigatório** usar a versão óptica `valo-simbolo-16-*.svg` (corte ligeiramente mais aberto para manter nitidez em telas 1x).
  - **Assinatura horizontal:** `24px` de altura (`~66px` de largura). Abaixo disso, usar só o símbolo.

### Versões Oficiais (`brand/logo/`)

| Arquivo | Uso indicado |
| :--- | :--- |
| `valo-simbolo-sol.svg` | Símbolo isolado em `#CC4414` sobre superfícies claras (`Sol`) |
| `valo-simbolo-noite.svg` | Símbolo isolado em `#F06A3A` sobre superfícies escuras (`Noite`) |
| `valo-simbolo-preto.svg` | Monocromático `#141619` (documentos, impressão P&B, selos neutros) |
| `valo-simbolo-branco.svg` | Monocromático `#FFFFFF` (sobre fotos, fundos escuros ou sólidos) |
| `valo-simbolo-16-*.svg` | Versões ópticas exclusivas para `16×16px` (`sol`, `noite`, `preto`, `branco`) |
| `valo-horizontal-sol.svg` | Header e peças institucionais no tema Sol (`#CC4414` + `#141619`) |
| `valo-horizontal-noite.svg` | Header e peças institucionais no tema Noite (`#F06A3A` + `#F2F4F7`) |
| `valo-horizontal-preto.svg` / `branco.svg` | Assinatura horizontal monocromática |
| `valo-wordmark-preto.svg` / `branco.svg` | Wordmark `Valô` isolado em path (quando o símbolo já domina o contexto) |

### Ícones de App e Favicon (`brand/icons/`)
- **Regra estrutural:** O ícone principal é **um só** — fundo `#CC4414` de borda a borda com corte diagonal ascendente branco (`#FFFFFF`), **nunca** um bloco pequeno dentro de outro bloco.
- **iOS (`apple-touch-icon.png` 180px):** quadrado, 100% opaco e sem cantos arredondados (o iOS aplica a máscara).
- **Android / PWA (`icon-512-maskable.png`):** quadrado, 100% opaco, com o corte posicionado para permanecer plenamente reconhecível dentro da zona segura circular de 80%.
- **Telegram (`telegram-avatar-512.png`):** quadrado opaco conferido em recorte circular.
- **Variante Noite (`icon-512-noite.png`):** arquivo extra em `#F06A3A` com corte `#111315`. Detalhes de integração em [brand/icons/LEIA-ME.md](../brand/icons/LEIA-ME.md).

### Usos Errados (Nunca fazer)
1. **Nunca inverter o corte para descendente** (diagonal descendo da esquerda para a direita remete a queda financeira).
2. **Nunca colocar o bloco do símbolo dentro de outro quadrado** para gerar ícone de app ou avatar.
3. **Nunca redesenhar o circunflexo** nem substituir a fonte `Geist` no wordmark.
4. **Nunca girar, esticar, inclinar ou alterar a largura do canal diagonal.**
5. **Nunca aplicar sombras, brilhos neon, gradientes ou contornos (strokes) sobre a marca.**
6. **Nunca colocar o símbolo ou a cor Laranja-Sinal colados a valores monetários** (lucro, custo ou prejuízo).

---

## 3. Paleta de Cores — Tinta & Sinal (Sol & Noite)

A cor da marca é **separada da semântica financeira**. A interface opera em monocromático de altíssimo contraste para que os números falem em 1 segundo.

### Tokens Aprovados e Contrastes Verificados (WCAG)

| Token | Sol (Claro) | Contraste Sol | Noite (Escuro) | Contraste Noite | Papel |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `--brand` | `#CC4414` | `4,77:1` em `--surface` (AA) · **`4,29:1` em `--canvas`** | `#F06A3A` | `5,62:1` em `--surface` (AA) · `6,05:1` com `--brand-on` | Selo de marca (logo, ícone, onboarding) |
| `--brand-on` | `#FFFFFF` | `4,77:1` sobre `--brand` (AA) | `#111315` | `6,05:1` sobre `--brand` (AA) | Corte/conteúdo sobre `--brand` |
| `--action-primary` | `#141619` | `18,13:1` com `--action-primary-text` (AAA) | `#F2F4F7` | `16,90:1` com `--action-primary-text` (AAA) | Botão principal, aba ativa, seleção |
| `--action-primary-text` | `#FFFFFF` | — | `#111315` | — | Texto sobre `--action-primary` |
| `--canvas` | `#F3F3F1` | Base da tela | `#0F1113` | Base da tela | Fundo geral (nível 0) |
| `--surface` | `#FFFFFF` | Cartão / header | `#181B1F` | Cartão / header | Superfície elevada (nível 1 — máximo) |
| `--subtle` | `#EAEAE6` | Pills e áreas secundárias | `#22262C` | Pills e áreas secundárias | Fundo sutil de apoio |
| `--border` | `#DCDCD6` | Divisórias e inputs | `#2C313A` | Divisórias e inputs | Borda padrão `1px` |
| `--text-primary` | `#141619` | `18,13:1` em `--surface` · `16,31:1` em `--canvas` (AAA) | `#F2F4F7` | `15,68:1` em `--surface` · `17,17:1` em `--canvas` (AAA) | Títulos, valores e texto principal |
| `--text-secondary` | `#4E535C` | `7,73:1` em `--surface` · `6,96:1` em `--canvas` (AA/AAA) | `#A9B0BC` | `7,92:1` em `--surface` · `8,67:1` em `--canvas` (AAA) | Subtítulos, descrições e rótulos |
| `--text-muted` | `#686E78` | `5,13:1` em `--surface` · `4,62:1` em `--canvas` (AA) | `#848C99` | `5,09:1` em `--surface` · `5,58:1` em `--canvas` (AA) | Metadados e dicas de apoio |
| `--profit` | `#0F7A42` | `5,41:1` em `--surface` (AA) | `#38C982` | `8,10:1` em `--surface` (AAA) | **Apenas** lucro positivo e meta batida |
| `--cost` | `#8F5A00` | `5,78:1` em `--surface` (AA) | `#E5B54F` | `9,10:1` em `--surface` (AAA) | Custos, abaixo da meta e pendente local |
| `--loss` | `#C4252D` | `5,75:1` em `--surface` (AA) | `#F26B6B` | `5,83:1` em `--surface` (AA) | Prejuízo, erro e ação destrutiva |

### Regras Inegociáveis de Cor
1. **Regra do Laranja-Sinal (`--brand`):** Funciona exclusivamente como **selo** — logotipo, ícone do app/bot e destaques pontuais do onboarding.
   - **Nunca usar junto de valores financeiros.** Laranja e vermelho de prejuízo são vizinhos no círculo cromático (~19° no Sol e ~16° na Noite); prejuízo deve sempre carregar sinal `-` e/ou rótulo textual explícito (nunca depender só da cor).
   - **Nunca usar em texto pequeno.** Sobre `--canvas` no Sol, `#CC4414` marca `4,29:1` — atende elementos gráficos (`≥3:1`, WCAG 1.4.11), mas fica abaixo de AA (`4,5:1`) para texto normal.
2. **Regra do Verde (`--profit`):** Reservado **somente** para lucro líquido positivo e barra/badge de meta batida. Status de sincronização fica neutro (`--text-muted`) quando está tudo certo e usa `--cost` só quando há pendência. **Nunca** usar verde em CTA principal (`Salvar dia`), aba ativa de navegação ou pill de custo fixo (`R$ 0,31/km`).
3. **Ação Principal (`--action-primary`):** Grafite (`#141619`) no Sol e Giz (`#F2F4F7`) na Noite. Mantém silêncio cromático para o resultado financeiro saltar em 1 segundo.

---

## 4. Tipografia — Geist (Família Única)

- **Família principal:** `Geist` (`400`, `500`, `600`, `700`, `800`).
- **Fallback stack:** `"Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`.
- **Regra numérica obrigatória:** Todo valor em `R$`, distância em `km`, hora, taxa (`R$/km`) e data em tabela (`DD/MM`) **deve** aplicar `font-variant-numeric: tabular-nums` (`class="tabular-nums"` no Tailwind).

### Escala Funcional (Mobile-First)

| Nível | Tamanho | Peso | Tracking / Leading | Uso |
| :--- | :--- | :--- | :--- | :--- |
| **Lucro Protagonista** | `30–36px` | `800` | `-0,03em` / `1,08` | Resultado líquido principal do dia |
| **KPI / Projeção** | `22–26px` | `700–800` | `-0,025em` / `1,12` | Faturamento semanal e estimativa do mês |
| **Título de Tela / Card** | `16–20px` | `700` | `-0,02em` / `1,25` | Cabeçalhos de card e seções |
| **Input Financeiro / KM** | `16–18px` *(mín. 16px)* | `600–700` | `-0,01em` / `1,3` | Campos numéricos (evita zoom automático no iOS) |
| **Corpo e Botões** | `14–15px` | `500–700` | `0` / `1,45` | Textos de apoio, listas e CTAs |
| **Rótulos e Metadados** | `12–13px` *(nunca <12px em dado vital)* | `500–600` | `0` / `1,35` | Labels de campo, datas, subtítulos |

**Disciplina tipográfica:** Preferir *sentence case* (`Fechamento do dia`, `Meta batida`). Evitar `ALL-CAPS` decorativo em rótulos e nunca destacar uma única palavra no meio de um título com cor diferente.

---

## 5. Voz e Exemplos de Copy (Certo vs. Errado)

Falamos como um parceiro prático e honesto: frases curtas, verbos ativos, vocabulário real da rua em pt-BR e zero jargão técnico ou bancário.

| Contexto | Certo (Valô) | Errado (Evitar) |
| :--- | :--- | :--- |
| **Botão principal** | `Salvar dia` | `Submeter lançamento` / `Confirmar operação` |
| **Lucro do dia** | `Lucro líquido de hoje` · `+R$ 228,03` | `L.L. diário` · `Performance de receita` |
| **Dia negativo** | `Dia no prejuízo` · `-R$ 34,80` | `Ops! Saldo negativo hoje :(` |
| **Custo da moto** | `Sua moto custa R$ 0,31 por km` | `Taxa de depreciação operacional ativa` |
| **Status offline** | `Salvo neste aparelho · 2 dias faltam subir` | `Pending localStorage sync queue (2 UUIDs)` |
| **Onboarding** | `Quantos km sua moto faz por litro?` | `Configure os parâmetros de consumo médio` |
| **Erro de campo** | `O KM final precisa ser maior que o KM inicial.` | `Desculpe, ocorreu um erro de validação.` |
| **Exclusão** | `Dia apagado.` + botão `Desfazer` | `Registro removido da base com sucesso!` |
