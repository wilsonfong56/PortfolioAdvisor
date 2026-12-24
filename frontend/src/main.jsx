import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Outlet, Route, Routes } from "react-router-dom";
import "./index.css";
import AppHeader from "./components/AppHeader.jsx";
import { PortfolioProvider } from "./components/PortfolioContext.jsx";
import LandingPage from "./pages/LandingPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import ChartPage from "./pages/ChartPage.jsx";
import ChartsPage from "./pages/ChartsPage.jsx";
import HeatmapPage from "./pages/HeatmapPage.jsx";
import MarketHealthPage from "./pages/MarketHealthPage.jsx";
import RecommendationPage from "./pages/RecommendationPage.jsx";

const AppLayout = () => (
    <PortfolioProvider>
        <AppHeader />
        <main className="pt-16">
            <Outlet />
        </main>
    </PortfolioProvider>
);

// No React.StrictMode: the TradingView widgets inject <script> tags in effects, and
// StrictMode's dev-only second effect run drew every chart twice.
ReactDOM.createRoot(document.getElementById("root")).render(
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route element={<AppLayout />}>
                    <Route path="/app" element={<DashboardPage />} />
                    <Route path="/chart" element={<ChartPage />} />
                    <Route path="/charts" element={<ChartsPage />} />
                    <Route path="/maps" element={<HeatmapPage />} />
                    <Route path="/sentiment" element={<MarketHealthPage />} />
                    <Route path="/recommendations" element={<RecommendationPage />} />
                </Route>
                <Route path="*" element={<LandingPage />} />
            </Routes>
        </BrowserRouter>
,
);
