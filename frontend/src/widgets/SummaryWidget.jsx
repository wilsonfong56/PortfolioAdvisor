import React, { useContext } from "react";
import { PortfolioContext } from "../components/PortfolioContext.jsx";
import { usePortfolioRows } from "../lib/portfolio.js";
import { money, percent, tone } from "../lib/format.js";
import { useSettings } from "../settings.jsx";

function Stat({ label, value, sub, valueClass = "text-fg", large = false }) {
    return (
        <div className="min-w-0 px-4 py-2 first:pl-1">
            <div className="text-2xs font-medium uppercase tracking-wider text-faint">{label}</div>
            <div className={`num truncate font-semibold tracking-tight ${large ? "text-2xl" : "text-lg"} ${valueClass}`}>{value}</div>
            {sub && <div className={`num text-xs ${valueClass === "text-fg" ? "text-muted" : valueClass}`}>{sub}</div>}
        </div>
    );
}

// The headline numbers across the top of the dashboard.
export default function SummaryWidget({ editing, onHide }) {
    const { settings } = useSettings();
    const { quotes } = useContext(PortfolioContext);
    const { rows, totals } = usePortfolioRows();
    const hidden = settings.hideBalances;
    // Cash needs no quote, so the priced count covers investments only.
    const investments = rows.filter((row) => row.kind !== "cash");
    const priced = investments.filter((row) => row.price != null).length;
    return (
        <section
            className={`flex h-full items-center overflow-hidden rounded-xl border border-line bg-surface px-3 ${editing ? "widget-drag cursor-move ring-1 ring-accent/30" : ""}`}
        >
            <div className="grid w-full grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
                <Stat label="Portfolio value" value={money(totals.value, { hidden })} sub={totals.cash ? `${totals.positions} positions · ${money(totals.cash, { hidden })} cash` : `${totals.positions} positions`} large />
                <Stat label="Today" value={money(totals.day, { hidden, signed: true })} sub={percent(totals.dayPercent)} valueClass={tone(totals.day)} />
                <Stat label="Total gain" value={money(totals.gain, { hidden, signed: true })} sub={percent(totals.gainPercent)} valueClass={tone(totals.gain)} />
                <Stat
                    label="Quotes"
                    value={investments.length === 0 ? "—" : `${priced}/${investments.length} priced`}
                    sub={Object.keys(quotes).length ? "Refreshes every minute" : "Waiting for prices"}
                />
            </div>
            {editing && onHide && (
                <button onMouseDown={(event) => event.stopPropagation()} onClick={onHide} className="ml-2 shrink-0 text-xs text-muted hover:text-fg">
                    Hide
                </button>
            )}
        </section>
    );
}
