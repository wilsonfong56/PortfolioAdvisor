# MarketMentor design

Chosen 2026-12-24 from three looks in the "safer" round (Wilson picked "What moved today"). Mode: operate. Product context is in PRODUCT.md; the dashboard's direction contract is in `.impeccable/surfaces/frontend-src-pages-dashboardpage-jsx.md`.

## World
Private-bank calm: a deep navy sidebar, a cool grey workspace with white cards, slate text, one ink-navy accent. Light is the default; dark is the same world at night.

## Tokens (`frontend/src/index.css`, RGB triplets used through Tailwind)
| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | 243 244 246 | 10 14 24 | workspace |
| `--surface` | 255 255 255 | 17 23 37 | cards, top bar |
| `--raised` | 240 242 246 | 25 33 51 | hover, inputs |
| `--line` | 225 228 235 | 36 46 68 | borders, centre lines |
| `--fg` / `--muted` / `--faint` | 24 35 58 / 93 104 126 / 128 138 158 | 230 234 242 / 150 161 184 / 108 120 145 | text |
| `--rail` / `--rail-raised` | 20 33 61 / 34 50 90 | 7 11 20 / 24 33 54 | sidebar, active item |
| `--rail-fg` / `--rail-muted` | 201 209 224 / 140 151 174 | same | sidebar text |
| `--brass` | 176 141 87 | 196 162 108 | ring on the current page only |
| `--accent` | Ink 31 58 122 (default; other accents in settings) | 140 166 222 | primary buttons, links |
| `--up` / `--down` | 47 125 91 / 181 69 47 | 84 190 138 / 240 122 103 | gains and losses (blue/orange option in settings) |

`--accent`, `--on-accent`, `--up`, `--down` are set from Settings in `frontend/src/settings.jsx`, with separate dark values.

## Type
Source Sans 3 (400/500/600/700), tabular figures on every number (`.num`). Sizes: total 44px/600; card titles 15px/600 in plain case; labels 13px muted; table 13px. No uppercase letter-spaced labels and no monospace for tickers.

## Layout
- Sidebar 224px (56px collapsed), logo = the favicon's green rising line (`frontend/src/components/Logo.jsx`).
- Top bar 56px: search, hide balances, settings, "Ask the assistant" (solid accent).
- Dashboard grid (react-grid-layout, 12 cols, 30px rows, 16px gaps). Default: Summary (7 cols) + What moved today (5) on top; Holdings (8) with Allocation and Accounts (4) beside it; Chart, Assistant, Watchlist, News below. The % movers, Fear & Greed and Indices widgets start hidden.
- Cards: white, 1px `--line` border, 10px radius, no shadows.

## Signature: "What moved your total today" (`frontend/src/widgets/ContributionWidget.jsx`)
Each holding's dollar change today as a bar either side of a centre line, gains right in `--up`, losses left in `--down`, all on one scale (largest move fills its half). Top 6 by size, the rest folded into "N others". The header shows the day's total. Labels are text colour; values carry the gain colour plus a sign, so the meaning never rests on colour alone.

## Rules
- The total, today's change and total gain are read first.
- Every number shown comes from data; no invented claims.
- Controls that change totals (which accounts count) live in the summary card.
- Motion 150-250 ms, colour and opacity only; no bounce.

## Migration
Saved settings carry `lookVersion`. On first load after the redesign (version 2) the theme, accent and layout move to the new defaults once; everything else (hidden accounts, watchlist, gain colours) is kept.
