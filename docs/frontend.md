# Frontend (React + Vite)

1. **What it is**: the MarketMentor web app: portfolio table, brokerage connect panel, assistant chat, and TradingView-based chart, peer, heat map and sentiment pages.
2. **How to run it**: `cd frontend && npm ci && npm run dev` (port 5173; needs the backend on 5050 for `/api`). Production build: `npm run build` -> `frontend/dist`.
3. **Stack**: React 18, Vite 6, Tailwind CSS 3, React Router 7, lucide-react icons, TradingView embed widgets.
4. **Key files**
   - `src/main.jsx`: routes. `/` is the landing page; `/app`, `/charts`, `/chart`, `/recommendations`, `/maps`, `/sentiment` share the header and portfolio state.
   - `src/api.js`: fetch helpers for `/api/*`, including the server-sent-events reader for the chat.
   - `src/components/PortfolioContext.jsx`: holdings state. Manual holdings live in `localStorage`; broker positions come from `/api/broker/holdings`; quotes refresh every 60 s.
   - `src/components/Portfolio.jsx`, `BrokerPanel.jsx`, `ChatInterface.jsx`: the dashboard pieces.
   - `src/components/tradingview/*`: thin wrappers that inject TradingView widget scripts.
5. **How it relates**: no API keys in the browser; everything goes through the backend (`docs/backend.md`).
