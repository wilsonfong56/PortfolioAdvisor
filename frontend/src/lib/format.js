// Number formatting shared by every view. `hidden` masks dollar amounts when the
// visitor turns on "Hide balances" in the settings.

const MASK = "••••";

export function money(value, { hidden = false, signed = false, compact = false } = {}) {
    if (value == null || Number.isNaN(value)) return "—";
    if (hidden) return MASK;
    const sign = value < 0 ? "−" : signed && value > 0 ? "+" : "";
    const abs = Math.abs(value);
    if (compact && abs >= 1e3) return `${sign}$${compactNumber(abs)}`;
    return `${sign}$${abs.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function percent(value, { signed = true, digits = 2 } = {}) {
    if (value == null || Number.isNaN(value)) return "—";
    const sign = value < 0 ? "−" : signed && value > 0 ? "+" : "";
    return `${sign}${Math.abs(value).toFixed(digits)}%`;
}

export function compactNumber(value) {
    if (value == null || Number.isNaN(value)) return "—";
    const abs = Math.abs(value);
    if (abs >= 1e12) return `${(value / 1e12).toFixed(2)}T`;
    if (abs >= 1e9) return `${(value / 1e9).toFixed(2)}B`;
    if (abs >= 1e6) return `${(value / 1e6).toFixed(2)}M`;
    if (abs >= 1e3) return `${(value / 1e3).toFixed(1)}K`;
    return value.toFixed(2);
}

export function quantity(value) {
    if (value == null) return "—";
    return Number(value.toFixed(4)).toLocaleString();
}

// Tailwind class for a gain/loss number.
export const tone = (value) => (value == null || value === 0 || Number.isNaN(value) ? "text-muted" : value > 0 ? "text-up" : "text-down");
