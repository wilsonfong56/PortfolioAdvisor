# Backend (Flask API)

1. **What it is**: the server side of MarketMentor. It holds every API key, serves market data, syncs brokerage positions through SnapTrade and runs the tool-calling portfolio assistant.
2. **How to run it**: `set -a; source .env; set +a; python -m backend.app` (port 5050). On Vercel, `api/index.py` imports `backend.app:app`.
3. **Stack**: Python 3.12, Flask 3, requests, `openai` SDK (pointed at Groq or any OpenAI-compatible API), `snaptrade-python-sdk`, `cryptography` (Fernet).
4. **Key files**
   - `backend/app.py`: creates the app, mounts the blueprints under `/api`, `GET /api/health` reports which integrations have keys.
   - `backend/market.py`: Finnhub client with an in-memory TTL cache (free tier is 60 calls/min). Option contracts (OCC symbols like `PLTR270219C00210000`) are priced from Yahoo's public chart API instead, since Finnhub's free tier has no options; `chartPreviousClose` with `range=1d` is the previous session's close. Routes: `GET /api/quotes?symbols=` (tickers and OCC symbols mixed), `GET /api/news?symbol=`, `POST /api/recommendations`.
   - `backend/broker.py`: SnapTrade. No app accounts or database: the first "Connect brokerage" registers a SnapTrade user and stores its id and secret in an encrypted httpOnly cookie (`pa_broker`, key derived from `SESSION_SECRET`). A visitor can connect several brokerages: each portal visit adds a connection. Routes under `/api/broker`: `status`, `connect` (returns a Connection Portal URL), `holdings` (connections with brokerage names, accounts, and positions; options carry underlying, type, strike, expiry and multiplier), `connections/<id>/remove` (drops one brokerage), `disconnect` (deletes the SnapTrade user and every connection).
   - `backend/chat.py`: `POST /api/chat`. Runs up to 5 rounds of model -> tool calls -> results, streaming server-sent events (`tool`, `text`, `done`, `error`). Tools: `get_portfolio_summary` (prices the user's holdings and computes values, day change, gains and weights in Python, so the model never does arithmetic), `get_quotes`, `get_company_news`, `get_fundamentals`, `get_peers`. Provider: `LLM_API_KEY` plus optional `LLM_BASE_URL` / `LLM_MODEL` (default Groq `openai/gpt-oss-120b`).
   - `api/index.py`: Vercel entry point.
5. **How it relates**: the frontend calls these routes on the same origin (`/api/...`); in development Vite proxies `/api` to port 5050.

Limits worth knowing: SnapTrade's free plan allows 5 brokerage connections in total across all users ($100/month Launch plan beyond that), and its test keys show a "Sandbox" brokerage with fake data. The Finnhub cache is per server instance.
