# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Everyday retail investors (confirmed 2026-12-24) who hold stocks, ETFs and sometimes options at one or more brokerages (Robinhood, Fidelity, Schwab and others) and want one clear picture of their money without a trader's toolkit. They open it on a laptop or phone, usually once or twice a day, to see how they are doing.

## Product Purpose
MarketMentor pulls a person's holdings from all their brokerages into one portfolio and pairs it with an AI assistant that looks up live quotes, news and fundamentals before it answers. The main job on opening (confirmed): "How am I doing?": total value including cash, today's change, total gain, across every linked account. Success is that a non-expert understands their position in seconds and knows where to look next.

## Positioning
Read-only sync across several brokerages at once (SnapTrade), with per-account include/exclude, options shown as readable contracts valued x100, and an assistant whose every number comes from a tool call rather than the model's guess.

## Operating Context
Opened alongside the brokerage apps themselves; the brokerage is where trades happen, MarketMentor is where the combined picture lives. Sessions are short check-ins, with occasional deeper looks at one ticker (Research) or the market (Markets).

## Capabilities and Constraints
- Pages: Dashboard, Research (any ticker), Markets; the assistant is a slide-out panel.
- Dashboard widgets: summary (value, today, total gain, account picker), allocation, today's movers, holdings table, chart, assistant, watchlist, news, accounts, Fear & Greed, indices.
- Must keep (confirmed): drag/resize/hide widgets; light and dark themes with the accent and gain-color settings; the dense holdings table (columns, sorting, grouping, option detail).
- Read-only: no trading, no advice. The assistant must say it is not financial advice.
- Data: Finnhub, Yahoo (option quotes), CNN Fear & Greed, SnapTrade, an OpenAI-compatible LLM (Groq). TradingView embeds for charts.
- Site is currently private behind a password page.
- Stack: React 18, Vite, Tailwind 3, react-grid-layout 1.5.4 (pinned).

## Brand Commitments
Name: MarketMentor. Favicon: green rising line on a dark rounded square (chosen 2026-12-24).

## Evidence on Hand
A demo portfolio and real brokerage-synced data. No testimonials, user counts, or press; do not invent any.

## Product Principles
1. The total, today and gain are understood before anything else.
2. Every number is real and traceable (synced or looked up), never estimated.
3. Plain words over trader jargon; detail is available, not imposed.
4. The person controls what counts (accounts, layout, columns).
