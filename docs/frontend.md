# Frontend (React + Vite)

1. **What it is**: the MarketMentor web app: portfolio table, brokerage connect panel, assistant chat, and TradingView-based chart, peer, heat map and sentiment pages.
2. **How to run it**: `cd frontend && npm ci && npm run dev` (port 5173; needs the backend on 5050 for `/api`). Production build: `npm run build` -> `frontend/dist`.
3. **Stack**: React 18, Vite 6, Tailwind CSS 3, React Router 7, lucide-react icons, TradingView embed widgets.
4. **Key files**
   - `src/main.jsx`: routes. `/` is the landing page; `/app`, `/charts`, `/chart`, `/recommendations`, `/maps`, `/sentiment` share the header and portfolio state.
   - `src/api.js`: fetch helpers for `/api/*`, including the server-sent-events reader for the chat.
   - `src/components/PortfolioContext.jsx`: holdings state. Manual holdings live in `localStorage`; broker positions come from `/api/broker/holdings`; quotes refresh every 60 s. Options are valued per share × multiplier (100). When a brokerage syncs, demo holdings and manual holdings of a ticker the brokerage also reports are removed; manual holdings no brokerage reports are kept and listed so the visitor can remove them. Each brokerage expands to its accounts (name, type, masked number, position count) with an on/off switch; switched-off account ids are kept in `localStorage` (`marketmentor.hiddenAccounts`) and their positions are left out of the table, totals, charts and chat. `chartSymbols` (stocks plus option underlyings) feeds the chart and peer pages.
   - `src/components/Portfolio.jsx`, `BrokerPanel.jsx`, `ChatInterface.jsx`: the dashboard pieces.
   - `src/components/tradingview/*`: thin wrappers that inject TradingView widget scripts.
5. **How it relates**: no API keys in the browser; everything goes through the backend (`docs/backend.md`).
