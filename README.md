# MarketMentor (PortfolioAdvisor)

A portfolio tracker that syncs your holdings from your brokerage and pairs them with an AI assistant that looks up live market data before it answers.

- **Brokerage sync**: connect Robinhood, Fidelity, Schwab, Vanguard, E\*TRADE, Webull and more through [SnapTrade](https://snaptrade.com), read-only. Or add holdings by hand (saved in your browser).
- **Portfolio assistant**: an LLM agent with tool calling. It decides which tools to call (live quotes, recent news, fundamentals, industry peers), then answers using what they returned. The UI shows each lookup as it happens.
- **Customizable dashboard**: drag, resize and hide widgets (holdings, allocation, today's movers, chart, assistant, watchlist, news, accounts, Fear & Greed, indices); choose table columns, sorting and grouping; dark or light theme, accent color, green/red or blue/orange gains, compact or comfortable density, and a hide-balances switch. Saved in your browser.
- **Research any ticker**: search by name or symbol for a chart with indicators, key stats, technical rating, news, peers, financials and your own position.
- **Markets**: index moves, sector heat maps (S&P 500, Nasdaq 100, all US, crypto), CNN's Fear & Greed index, top movers and headlines.

No sign-up: open the app and load the demo portfolio, connect a brokerage, or type in your own holdings.

## Stack
- **Frontend**: React 18, Vite, Tailwind CSS, React Router, react-grid-layout, TradingView widgets (`frontend/`)
- **Backend**: Python Flask API, one Vercel Function (`backend/`, entry point `api/index.py`)
- **Data**: Finnhub (quotes, news, profiles, peers, metrics, search); Yahoo (option quotes); CNN (Fear & Greed); SnapTrade (brokerage positions); Groq or any OpenAI-compatible LLM API (assistant)

## Run locally
```
cp .env.example .env            # fill in the keys you have
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
set -a; source .env; set +a
.venv/bin/python -m backend.app # API on :5050
cd frontend && npm ci && npm run dev   # app on :5173, proxies /api to :5050
```
Each integration switches on when its key is present; `GET /api/health` shows which are on.

## Deploy
Vercel builds `frontend/` to static files and serves `api/index.py` as a Python function (see `vercel.json`). Set the variables from `.env.example` in the Vercel project settings.

See `docs/` for how each part works.
