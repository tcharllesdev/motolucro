# Ícones do Valô — Guia de Integração (Proposta)

> **Status:** Arquivos prontos para revisão do fundador. **Ainda não aplicados** em `public/` nem em `index.html`.
> **Nome de trabalho:** `Valô` (o app publicado continua como MotoLucro até decisão formal de renomear).

## Mapa de arquivos e destino no app

| Arquivo em `brand/icons/` | Formato / Dimensão | Destino proposto no app | Uso |
| :--- | :--- | :--- | :--- |
| `favicon.svg` | SVG (`48×48`, cantos arredondados) | `public/favicon.svg` | Favicon vetorial principal em navegadores modernos |
| `favicon.ico` | ICO multi-resolução (`16×16` + `32×32`) | `public/favicon.ico` | Fallback legado e compatibilidade universal |
| `favicon-16.png` | PNG `16×16` (corte óptico) | `public/favicon-16.png` | Fallback explícito `16×16` |
| `favicon-32.png` | PNG `32×32` | `public/favicon-32.png` | Fallback explícito `32×32` |
| `apple-touch-icon.png` | PNG `180×180` (quadrado, 100% opaco, sem cantos arredondados) | `public/apple-touch-icon.png` | Atalho na tela inicial do iOS (o sistema aplica a máscara) |
| `icon-192.png` | PNG `192×192` | `public/icons/icon-192.png` | PWA (`purpose: "any"`) — Android e desktop |
| `icon-512.png` | PNG `512×512` | `public/icons/icon-512.png` | PWA (`purpose: "any"`) — splash screen e instalação |
| `icon-512-maskable.png` | PNG `512×512` (quadrado, 100% opaco, corte ajustado à zona segura de 80%) | `public/icons/icon-512-maskable.png` | PWA (`purpose: "maskable"`) — ícones adaptativos no Android |
| `telegram-avatar-512.png` | PNG `512×512` (quadrado, 100% opaco) | Upload no `@BotFather` (`/setuserpic`) | Avatar circular do Bot no Telegram |
| `icon-512-noite.png` | PNG `512×512` (extra: `#F06A3A` com corte `#111315`) | Opcional / materiais em tema Noite | Variante escura extra para apresentações, redes ou modo alternativo |

---

## Proposta de trecho para `<head>` em `index.html`

> Aplicar apenas após aprovação final (ajustando `<title>` e `manifest` conforme a decisão de nome).

```html
<link rel="icon" href="/favicon.ico" sizes="32x32" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32" />
<link rel="icon" href="/favicon-16.png" type="image/png" sizes="16x16" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180" />
<link rel="manifest" href="/manifest.webmanifest" />
<meta name="theme-color" content="#F3F3F1" media="(prefers-color-scheme: light)" />
<meta name="theme-color" content="#0F1113" media="(prefers-color-scheme: dark)" />
```

---

## Proposta de `public/manifest.webmanifest`

```json
{
  "name": "Valô",
  "short_name": "Valô",
  "description": "O importante é saber seus custos e seus ganhos.",
  "lang": "pt-BR",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#F3F3F1",
  "theme_color": "#F3F3F1",
  "icons": [
    {
      "src": "/icons/icon-192.png",
      "sizes": "192x192",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "/icons/icon-512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "/icons/icon-512-maskable.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "maskable"
    }
  ]
}
```
