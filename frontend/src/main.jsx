import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import "./index.css";
import AuthGate from "./components/AuthGate.jsx";
import { ChatProvider } from "./chat/ChatContext.jsx";
import { PortfolioProvider } from "./components/PortfolioContext.jsx";
import Shell from "./components/Shell.jsx";
import { SettingsProvider } from "./settings.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import LandingPage from "./pages/LandingPage.jsx";
import MarketsPage from "./pages/MarketsPage.jsx";
const SetupsPage = React.lazy(() => import("./pages/SetupsPage.jsx"));
import ResearchPage from "./pages/ResearchPage.jsx";

const AppLayout = () => (
    <PortfolioProvider>
        <ChatProvider>
            <Shell />
        </ChatProvider>
    </PortfolioProvider>
);

// No React.StrictMode: the TradingView widgets inject <script> tags in effects, and
// StrictMode's dev-only second effect run drew every chart twice.
ReactDOM.createRoot(document.getElementById("root")).render(
    <SettingsProvider>
        <AuthGate>
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route element={<AppLayout />}>
                    <Route path="/app" element={<DashboardPage />} />
                    <Route path="/research" element={<ResearchPage />} />
                    <Route path="/research/:symbol" element={<ResearchPage />} />
                    <Route path="/setups" element={<React.Suspense fallback={null}><SetupsPage /></React.Suspense>} />
                    <Route path="/setups/:symbol" element={<React.Suspense fallback={null}><SetupsPage /></React.Suspense>} />
                    <Route path="/markets" element={<MarketsPage />} />
                </Route>
                {/* Pages from the old layout, now part of the three views above. */}
                <Route path="/chart" element={<Navigate to="/research" replace />} />
                <Route path="/charts" element={<Navigate to="/research" replace />} />
                <Route path="/recommendations" element={<Navigate to="/research" replace />} />
                <Route path="/maps" element={<Navigate to="/markets" replace />} />
                <Route path="/sentiment" element={<Navigate to="/markets" replace />} />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </BrowserRouter>
        </AuthGate>
    </SettingsProvider>,
);
