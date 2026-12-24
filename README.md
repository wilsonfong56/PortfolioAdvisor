# MarketMentor (PortfolioAdvisor)

A portfolio tracker that syncs your holdings from your brokerage and pairs them with an AI assistant that looks up live market data before it answers.

- **Brokerage sync**: connect Robinhood, Fidelity, Schwab, Vanguard, E\*TRADE, Webull and more through [SnapTrade](https://snaptrade.com), read-only. Or add holdings by hand (saved in your browser).
- **Portfolio assistant**: an LLM agent with tool calling. It decides which tools to call (live quotes, recent news, fundamentals, industry peers), then answers using what they returned. The UI shows each lookup as it happens.
- **Market context**: TradingView charts and technicals per holding, industry peers, S&P 500 and crypto heat maps, Fear & Greed, and put/call ratios.

No sign-up: open the app and load the demo portfolio, connect a brokerage, or type in your own holdings.

## Stack
- **Frontend**: React 18, Vite, Tailwind CSS, React Router, TradingView widgets (`frontend/`)
- **Backend**: Python Flask API, one Vercel Function (`backend/`, entry point `api/index.py`)
- **Data**: Finnhub (quotes, news, profiles, peers, metrics); SnapTrade (brokerage positions); Groq or any OpenAI-compatible LLM API (assistant)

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
