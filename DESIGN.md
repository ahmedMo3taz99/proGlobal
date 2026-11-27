# Pro Global — design system

Dark, violet-tinted, calm. Reference: the "Crypto Trading Landing Page" Dribbble shot
(beams from the top, glowing planet-horizon arc, gradient-border cards, hatch-bar chart,
light lavender pill CTA). We reproduce the visual language in CSS/SVG with our own content —
no bitmaps, no third-party logos.

**Layout rule (owner decision): full-bleed.** Sections, hero, join and footer run edge to edge
at full viewport width; there is no inset frame or border around the page. Backgrounds and
glows (Beams, HorizonArc, violet washes) span the full width; readable content is held in
`<Container>` (max-width 1200px + gutter). The hero is at least one full viewport tall
(`.pg-hero-h`, 100svh).

## Tokens

Defined once as CSS variables in `src/index.css` (`:root`, RGB channels) and mapped in
`tailwind.config.js`, so opacity modifiers work (`bg-primary/10`, `text-ink/70`).

| Token      | Hex                     | Tailwind           | Use                                   |
|------------|-------------------------|--------------------|---------------------------------------|
| bg         | `#050309`               | `bg-bg`            | page background                       |
| surface    | `#0E0C12`               | `bg-surface`       | raised areas, inputs, modals          |
| card       | `#18171A`               | `bg-card`          | cards                                 |
| line       | `rgba(255,255,255,.08)` | `border-line`      | hairlines, dividers                   |
| primary    | `#7D24F1`               | `*-primary`        | filled buttons, active chips, borders |
| lavender   | `#A57CFB`               | `*-lavender`       | numbers, eyebrows, glows, focus ring  |
| light      | `#F1EBFE`               | `*-light`          | light pill CTA, highlights            |
| ink        | `#F5F3FA`               | `text-ink`         | primary text                          |
| muted      | `#A9A3B8`               | `text-muted`       | secondary text                        |
| danger / success | `#FF5C7A` / `#34D399` | `text-danger` … | status only                           |
| warn       | `#F5B748`               | `*-warn`           | crypto network / loss warnings only   |

Radii: `rounded-card` 20px, `rounded-frame` 32px; pills are `rounded-full`.
Easing: `ease-out` = `cubic-bezier(.22,1,.36,1)` (`--pg-ease`).

Never hard-code the old palette (`#9333EA`, `#00E5FF`, `#030303`, `#26232E`, Syne/Inter/Cairo). All pages
use the token classes above.

## Typography

- **Fira Sans** 400/500/600 for Latin, **IBM Plex Sans Arabic** 400/500/600 for Arabic — one stack
  for everything (`font-sans` = `font-display` = `font-body`). Arabic glyphs fall through to Plex, so
  mixed text (Arabic + "MT4", "XAU/USD") keeps Fira for the Latin parts. Loaded from Google Fonts with
  `display=swap` + preconnect (index.html).
- Headings: `.pg-display` (weight 500, tight tracking, balanced wrap). In RTL it switches to
  line-height 1.3 and zero tracking automatically. Never letter-space Arabic
  (`rtl:tracking-normal` on any `tracking-*`).
- Eyebrows: `text-xs text-lavender uppercase tracking-[0.18em] rtl:tracking-normal`.

## Components — `src/components/ui` (import from `'../components/ui'`)

| Component | Props | Notes |
|---|---|---|
| `Container` | `className` | max-w 1200 + responsive gutter. |
| `Frame` | `as`, `id`, `className`, `inset?`, `ariaLabel` | Section shell, full-bleed by default (clips glows, no border). `inset` = rounded 32px + light hairline border fading down, for boxed panels. |
| `Beams` | `className` | Violet light fanning down from the top of the nearest positioned parent (conic gradient + blur, one slow opacity breathe). Mid-page, add a `from-bg` top gradient so they don't start on a hard line (see JoinSection). |
| `HorizonArc` | `height`, `width` (planet diameter, e.g. `'max(150%, 980px)'`), `top` (rim offset), `fade`, `children` | Glowing planet rim (box-shadows on one element). `children` are centred on the rim (the hero CTA). |
| `GlowCard` | `number?` ("01"), `solid?`, `lift?`, `as`, `className` | `#18171A` card, gradient border strongest at the bottom-end corner (mirrors in RTL), brightens on hover. `solid` = purple gradient highlight card. |
| `PillButton` | `variant: light \| primary \| outline \| ghost`, `size: sm \| md \| lg`, `to` (router Link) / `href` / `onClick`, `type`, `disabled`, `arrow`, `ariaLabel`, `target` | The only button shape. light = hero CTA, primary = filled, outline = purple border (header), ghost = quiet secondary. Same look via plain classes: `pg-btn pg-btn--light pg-btn--lg`. `Arrow` is exported (mirrors in RTL). |
| `Chip` | `active?`, `onSolid?` | Outline pill tag; `active` = filled purple. |
| `SectionHeading` | `title`, `aside?`, `eyebrow?`, `align: split \| center`, `level` | Title at start, small paragraph at end (desktop), reveals on scroll. |
| `HatchBars` | `values` (0–100), `labels?`, `highlight?`, `ticks?`, `ariaLabel` | SVG pill bars with diagonal hatch, one gradient bar; grow in once on reveal. |
| `Sparkline` | `values`, `height?` | Lavender area line; draws itself when an ancestor gets `is-in`. |
| `StatPanel` | `label`, `value`, `badge?`, `icon?`, `spark?`, `stats?: {label, value}[]` | Side stats card (icon, big value, sparkline, 2-up stats). |
| `Reveal` / `useReveal()` | `delay` (ms), `as`, `className` | Scroll-in: one shared IntersectionObserver adds `is-in`; CSS does opacity+translate (700ms). |

Other shared pieces: `Logo` (wordmark + arc mark), `LangToggle`, `SocialLinks`, `IsoStack`
(isometric cube visual, SVG), `BotVisual` (per-bot SVG artwork), `BotImage` (per-bot product shot
`public/media/bots/<slug>.webp` 1600×1195 + `<slug>-800.webp`, srcset/sizes, lazy by default, `priority` for the
detail hero; falls back to `BotVisual` in the same box if the file is missing — no layout shift).

Store/auth primitives live in `src/components/store/ui.tsx`: `PageShell` (full-bleed Frame + Beams),
`Eyebrow`, `PageTitle`, `Card` (glow card; `plain` = hairline), `Button` (pill `<button>` with `loading`),
`Field` / `PasswordField` / `PhoneField` (`.pg-label` + `.pg-field`), `Alert`, `StatusPill`, `FadeIn`
(`.pg-rise`), `Row`. Selectable tiles (payment method, currency) use `.pg-option` + `is-on`.

Crypto checkout is one page per step (owner decision): `/checkout/:id` (details, method, coupon; with Crypto the
button is "Continue" and a validated draft is saved — `src/lib/cryptoDraft.ts`, one sessionStorage key, 30 min) →
`/checkout/:id/crypto` (coin list, `CoinList`) → `/checkout/:id/crypto/:coin` (`NetworkList`; creates the order via
the shared `buildOrderBody`) → `/payment/crypto` (deposit) → `/payment/callback`. `CryptoFlowShell` + `FlowStepper`
(store/CryptoFlow.tsx) frame the steps. Coin/network metadata lives in `src/lib/cryptoNetworks.ts` (1:1 with the API
currency codes). Deposit QR: level H with the coin in a cleared centre (≤20% of the width) when the coin is known,
plain level M otherwise; tokens (USDT/USDC) encode the bare address and get no wallet deep link. Statuses:
waiting → detected/confirming → completed, plus underpaid (insufficient_amount: top up, keep polling).

## Motion

- Only `transform` and `opacity` animate. 400–700ms, `--pg-ease`.
- Load: `.pg-rise` with `--d` delay (hero). Scroll: `Reveal`. Lists on sub-pages: `.pg-enter-stagger`
  on a parent staggers its children. Dialogs: `.pg-fade-in` (backdrop) + `.pg-pop-in` (panel).
- `prefers-reduced-motion: reduce` disables all of it globally (index.css).
- No GSAP, no three.js, no `motion`/framer (removed in phase B). Multi-step forms use `.pg-step-in`
  (slides in from the reading direction); payment status uses the CSS `StatusEmblem` (`.pg-emblem-*`).

## RTL

Arabic is default (`<html dir="rtl">`). Use logical utilities only: `ps/pe`, `ms/me`, `start/end`,
`text-start/end`, `border-s/e`. Things that must stay LTR (prices, pairs, chart axes, the wordmark)
get `dir="ltr"` on the smallest element — not on absolutely positioned wrappers (their `start/end`
would flip). Directional icons get `rtl:-scale-x-100`.

## Performance rules

- Every route except `/` is lazy (`App.tsx`); the lead form (`GetStartedModal`) loads on first open and
  is prefetched when the browser is idle.
- Visuals are CSS/SVG with fixed aspect ratios (no layout shift). The only raster images are the bot
  product shots (`BotImage`, lazy, 800w/1600w webp).
- Keep the home critical path lean; check `dist/index.html` has a single entry script.

## Customer dashboard (`/dashboard`, `src/pages/dashboard`)

Standalone app shell (no site header/footer; `App.tsx` `APP_PATHS`), lazy chunk with its own strings
(`src/locales/dashboard/{ar,en}.json`, merged under `dashboard.*` by `pages/dashboard/i18n.ts`) and CSS
(`dashboard.css`). `/account*` redirects into it; `/account/orders/:id/invoice` → `/dashboard/orders/:id/invoice`.

- Layout (`DashboardLayout`): collapsible sidebar ≥lg (264px / 84px, remembered in `pg_dash_collapsed`), active item =
  purple wash + glowing lavender bar on the inline-start edge; sticky glass top bar (title, `LangToggle`, bell with
  unread badge, avatar menu); < lg a glass bottom tab bar (Overview, Bots, Orders, Profile, More → bottom sheet).
- Parts (`parts.tsx`): `PageHeader`, `Panel` (glow card section), `Kpi` (`accent` = solid purple), `DaysRing`
  (remaining share of the period, turns danger at ≤7 days), `PeriodBar`, `Avatar`, `Skeleton`/`LoadingBlock`
  (shimmer), `EmptyState` (with `BrowseCta` → /bots), `ErrorState` (retry), `FilterChips` (aria-pressed pills),
  `Drawer` (slides from the inline end, focus trap, Escape), `Detail`, `NotificationIcon`, `MethodLabel`.
- Data: `src/lib/accountCache.ts` is a tiny shared stale-while-revalidate cache (`useResource`, `mutate`,
  `invalidate`; refetch on mount after 30 s; checkout / payment callback invalidate orders + subscriptions);
  `model.ts` normalises subscriptions (user_packages + package_subscriptions), names bots via the catalog.
  Dashboard-only endpoints live in `src/lib/accountApi.ts` so they stay out of the home entry.
- Lists and tables use `BotThumb` (eager 800w shot, no fade); cards use `BotImage`. The profile phone is
  read-only (it is the sign-in key; changes go through support). API dates without a zone are UTC (`parseApiDate`).
