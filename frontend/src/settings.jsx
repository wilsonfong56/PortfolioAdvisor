import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

// Every customization the visitor can make, kept in this browser's localStorage.
// Components read and change them through useSettings().

const STORAGE_KEY = "marketmentor.settings";
const LOOK_VERSION = 2;

// Each accent may carry a dark-theme colour and the text colour that sits on it.
export const ACCENTS = {
    ink: { label: "Ink", rgb: "31 58 122", dark: "140 166 222", darkOn: "10 14 24" },
    blue: { label: "Blue", rgb: "59 130 246" },
    violet: { label: "Violet", rgb: "139 92 246" },
    emerald: { label: "Emerald", rgb: "16 185 129" },
    amber: { label: "Amber", rgb: "245 158 11" },
    rose: { label: "Rose", rgb: "244 63 94" },
    cyan: { label: "Cyan", rgb: "6 182 212" },
};

// Blue/orange is the colorblind-friendly alternative to green/red.
export const GAIN_COLORS = {
    "green-red": { label: "Green / red", up: "47 125 91", down: "181 69 47", darkUp: "84 190 138", darkDown: "240 122 103" },
    "blue-orange": { label: "Blue / orange", up: "37 99 190", down: "196 98 22", darkUp: "96 156 240", darkDown: "240 140 70" },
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
    theme: "light",
    accent: "ink",
    gainColors: "green-red",
    density: "compact",
    hideBalances: false,
    sidebarCollapsed: false,
    columns: { source: true, quantity: true, avgCost: true, price: true, marketValue: true, dayChange: true, totalGain: true, weight: true },
    sort: { key: "marketValue", direction: "desc" },
    groupBy: "none",
    gainUnit: "dollar", // Today and Total gain columns: "dollar" or "percent"
    allocationBy: "holding",
    dashboardLayout: null, // null = the default layout (see pages/DashboardPage.jsx)
    hiddenWidgets: ["sentiment", "indices", "movers"], // widgets off the dashboard until added back
    watchlist: ["SPY", "QQQ", "NVDA", "AAPL", "MSFT"],
    focusSymbol: null,
    lookVersion: LOOK_VERSION,
};

function loadSettings() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
        if (!saved || typeof saved !== "object") return DEFAULTS;
        // The 2026-12-24 redesign: move saved settings onto the new look once
        // (light theme, ink accent, the new default layout), keeping everything else.
        if (saved.lookVersion !== LOOK_VERSION) {
            Object.assign(saved, {
                lookVersion: LOOK_VERSION,
                theme: DEFAULTS.theme,
                accent: DEFAULTS.accent,
                dashboardLayout: null,
                hiddenWidgets: [...new Set([...(saved.hiddenWidgets || []), "movers"])],
            });
        }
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
        const dark = settings.theme === "dark";
        const accent = ACCENTS[settings.accent] || ACCENTS.ink;
        root.style.setProperty("--accent", (dark && accent.dark) || accent.rgb);
        root.style.setProperty("--on-accent", (dark && accent.darkOn) || "255 255 255");
        const gains = GAIN_COLORS[settings.gainColors] || GAIN_COLORS["green-red"];
        root.style.setProperty("--up", dark ? gains.darkUp : gains.up);
        root.style.setProperty("--down", dark ? gains.darkDown : gains.down);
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
