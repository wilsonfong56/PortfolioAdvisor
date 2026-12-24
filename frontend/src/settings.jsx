import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

// Every customization the visitor can make, kept in this browser's localStorage.
// Components read and change them through useSettings().

const STORAGE_KEY = "marketmentor.settings";

export const ACCENTS = {
    blue: { label: "Blue", rgb: "59 130 246" },
    violet: { label: "Violet", rgb: "139 92 246" },
    emerald: { label: "Emerald", rgb: "16 185 129" },
    amber: { label: "Amber", rgb: "245 158 11" },
    rose: { label: "Rose", rgb: "244 63 94" },
    cyan: { label: "Cyan", rgb: "6 182 212" },
};

// Blue/orange is the colorblind-friendly alternative to green/red.
export const GAIN_COLORS = {
    "green-red": { label: "Green / red", up: "38 194 129", down: "239 83 80" },
    "blue-orange": { label: "Blue / orange", up: "56 140 237", down: "240 120 40" },
};

export const HOLDING_COLUMNS = [
    { id: "source", label: "Account" },
    { id: "quantity", label: "Quantity" },
    { id: "avgCost", label: "Avg cost" },
    { id: "price", label: "Price" },
    { id: "marketValue", label: "Market value" },
    { id: "dayChange", label: "Today" },
    { id: "totalGain", label: "Total gain" },
    { id: "weight", label: "Weight" },
];

const DEFAULTS = {
    theme: "dark",
    accent: "blue",
    gainColors: "green-red",
    density: "compact",
    hideBalances: false,
    sidebarCollapsed: false,
    columns: { source: true, quantity: true, avgCost: true, price: true, marketValue: true, dayChange: true, totalGain: true, weight: true },
    sort: { key: "marketValue", direction: "desc" },
    groupBy: "none",
    allocationBy: "holding",
    dashboardLayout: null, // null = the default layout (see pages/DashboardPage.jsx)
    hiddenWidgets: ["sentiment", "indices"], // widgets off the dashboard until added back
    watchlist: ["SPY", "QQQ", "NVDA", "AAPL", "MSFT"],
    focusSymbol: null,
};

function loadSettings() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
        if (!saved || typeof saved !== "object") return DEFAULTS;
        return { ...DEFAULTS, ...saved, columns: { ...DEFAULTS.columns, ...(saved.columns || {}) } };
    } catch {
        return DEFAULTS;
    }
}

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
    const [settings, setSettings] = useState(loadSettings);

    useEffect(() => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    }, [settings]);

    // Push the theme, accent and gain colors onto <html> as CSS variables.
    useEffect(() => {
        const root = document.documentElement;
        root.dataset.theme = settings.theme;
        root.style.setProperty("--accent", (ACCENTS[settings.accent] || ACCENTS.blue).rgb);
        const gains = GAIN_COLORS[settings.gainColors] || GAIN_COLORS["green-red"];
        root.style.setProperty("--up", gains.up);
        root.style.setProperty("--down", gains.down);
    }, [settings.theme, settings.accent, settings.gainColors]);

    const update = useCallback((changes) => {
        setSettings((previous) => ({ ...previous, ...(typeof changes === "function" ? changes(previous) : changes) }));
    }, []);

    const reset = useCallback((keys) => {
        setSettings((previous) => {
            const next = { ...previous };
            for (const key of keys) next[key] = DEFAULTS[key];
            return next;
        });
    }, []);

    return <SettingsContext.Provider value={{ settings, update, reset }}>{children}</SettingsContext.Provider>;
}

export const useSettings = () => useContext(SettingsContext);
