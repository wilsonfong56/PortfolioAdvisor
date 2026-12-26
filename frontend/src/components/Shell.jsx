import React, { useContext, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { CandlestickChart, Eye, EyeOff, Globe2, LayoutDashboard, LineChart, PanelLeftClose, PanelLeftOpen, Settings, Sparkles } from "lucide-react";
import { useSettings } from "../settings.jsx";
import ChatPanel from "../chat/ChatPanel.jsx";
import { useChat } from "../chat/ChatContext.jsx";
import SettingsDrawer from "./SettingsDrawer.jsx";
import TickerSearch from "./TickerSearch.jsx";
import { Drawer, IconButton } from "./ui/index.jsx";
import { PortfolioContext } from "./PortfolioContext.jsx";
import LogoMark from "./Logo.jsx";

const NAV = [
    { to: "/app", label: "Dashboard", icon: LayoutDashboard },
    { to: "/setups", label: "Setups", icon: CandlestickChart },
    { to: "/research", label: "Research", icon: LineChart },
    { to: "/markets", label: "Markets", icon: Globe2 },
];

function Logo({ collapsed }) {
    return (
        <Link to="/" className="flex h-14 items-center gap-2.5 px-3">
            <LogoMark size={28} />
            {!collapsed && <span className="text-[17px] font-bold tracking-tight">MarketMentor</span>}
        </Link>
    );
}

// The app frame: a collapsible sidebar, a top bar with search and quick toggles,
// and two slide-outs (the assistant and the settings). Pages render in <Outlet />.
export default function Shell() {
    const { settings, update } = useSettings();
    const { broker, connections } = useContext(PortfolioContext);
    const { messages } = useChat();
    const [assistantOpen, setAssistantOpen] = useState(false);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const location = useLocation();
    const collapsed = settings.sidebarCollapsed;
    const synced = broker.registered && connections.length > 0;

    return (
        <div className="flex h-full">
            <aside className={`hidden shrink-0 flex-col bg-rail text-white md:flex ${collapsed ? "w-14" : "w-56"}`}>
                <Logo collapsed={collapsed} />
                <nav className="flex-1 space-y-0.5 px-2 pt-4">
                    {NAV.map(({ to, label, icon: Icon }) => (
                        <NavLink
                            key={to}
                            to={to}
                            title={label}
                            className={({ isActive }) =>
                                `flex h-10 items-center gap-3 rounded-md px-3 text-[15px] font-medium transition-colors ${
                                    isActive ? "bg-rail-raised text-white ring-1 ring-inset ring-brass/50" : "text-rail-fg hover:bg-rail-raised/60 hover:text-white"
                                }`
                            }
                        >
                            <Icon size={17} className="shrink-0" />
                            {!collapsed && label}
                        </NavLink>
                    ))}
                </nav>
                <div className="space-y-2 border-t border-white/10 p-2">
                    {!collapsed && (
                        <div className="flex items-center gap-2 px-2 text-xs text-rail-muted">
                            <span className={`h-1.5 w-1.5 rounded-full ${synced ? "bg-up" : "bg-faint"}`} />
                            {synced
                                ? broker.loading
                                    ? "Updating from your brokerage…"
                                    : `${connections.length} brokerage${connections.length > 1 ? "s" : ""} synced`
                                : broker.loading
                                  ? "Checking for a brokerage…"
                                  : "No brokerage linked"}
                        </div>
                    )}
                    <IconButton
                        label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                        onClick={() => update({ sidebarCollapsed: !collapsed })}
                        className="!text-rail-muted hover:!bg-rail-raised hover:!text-white"
                    >
                        {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
                    </IconButton>
                </div>
            </aside>

            <div className="flex min-w-0 flex-1 flex-col">
                <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-surface px-4">
                    <div className="md:hidden">
                        <Logo collapsed />
                    </div>
                    <TickerSearch />
                    <div className="ml-auto flex items-center gap-1">
                        <IconButton
                            label={settings.hideBalances ? "Show balances" : "Hide balances"}
                            onClick={() => update({ hideBalances: !settings.hideBalances })}
                            active={settings.hideBalances}
                        >
                            {settings.hideBalances ? <EyeOff size={16} /> : <Eye size={16} />}
                        </IconButton>
                        <IconButton label="Settings" onClick={() => setSettingsOpen(true)}>
                            <Settings size={16} />
                        </IconButton>
                        <button
                            onClick={() => setAssistantOpen(true)}
                            className="ml-1 inline-flex h-9 items-center gap-1.5 rounded-md bg-accent px-3.5 text-sm font-semibold text-on-accent hover:bg-accent/90"
                        >
                            <Sparkles size={15} /> Ask the assistant
                            {messages.length > 0 && <span className="h-1.5 w-1.5 rounded-full bg-on-accent" />}
                        </button>
                    </div>
                </header>

                {/* Mobile tab bar */}
                <nav className="flex border-b border-line bg-surface md:hidden">
                    {NAV.map(({ to, label }) => (
                        <NavLink
                            key={to}
                            to={to}
                            className={({ isActive }) => `flex-1 py-2 text-center text-xs font-medium ${isActive ? "border-b-2 border-accent text-fg" : "text-muted"}`}
                        >
                            {label}
                        </NavLink>
                    ))}
                </nav>

                <main key={location.pathname.split("/")[1]} className="min-h-0 flex-1 overflow-y-auto">
                    <Outlet context={{ openAssistant: () => setAssistantOpen(true) }} />
                </main>
            </div>

            <Drawer
                open={assistantOpen}
                onClose={() => setAssistantOpen(false)}
                title="Portfolio assistant"
                subtitle="Looks up live quotes, news and fundamentals. Not financial advice."
            >
                <ChatPanel />
            </Drawer>
            <SettingsDrawer open={settingsOpen} onClose={() => setSettingsOpen(false)} />
        </div>
    );
}
