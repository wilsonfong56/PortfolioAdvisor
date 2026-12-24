import React, { useContext } from "react";
import AccountPicker from "../components/AccountPicker.jsx";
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
    const { accounts, hiddenAccounts, connectBrokerage, connecting, broker } = useContext(PortfolioContext);
    const { rows, totals } = usePortfolioRows();
    const hidden = settings.hideBalances;
    const hiddenCount = accounts.filter((account) => hiddenAccounts.includes(account.id)).length;
    return (
        <section
            className={`flex h-full items-center overflow-hidden rounded-xl border border-line bg-surface px-3 ${editing ? "widget-drag cursor-move ring-1 ring-accent/30" : ""}`}
        >
            <div className="grid w-full grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
                <Stat label="Portfolio value" value={money(totals.value, { hidden })} sub={totals.cash ? `${totals.positions} positions · ${money(totals.cash, { hidden })} cash` : `${totals.positions} positions`} large />
                <Stat label="Today" value={money(totals.day, { hidden, signed: true })} sub={percent(totals.dayPercent)} valueClass={tone(totals.day)} />
                <Stat label="Total gain" value={money(totals.gain, { hidden, signed: true })} sub={percent(totals.gainPercent)} valueClass={tone(totals.gain)} />
                {accounts.length > 0 ? (
                    <div className="min-w-0 px-4 py-2">
                        <div className="text-2xs font-medium uppercase tracking-wider text-faint">Showing</div>
                        <AccountPicker />
                        <div className="text-xs text-muted">
                            {hiddenCount ? `${hiddenCount} hidden from every total` : "Click to choose which accounts count"}
                        </div>
                    </div>
                ) : (
                    <div className="min-w-0 px-4 py-2">
                        <div className="text-2xs font-medium uppercase tracking-wider text-faint">Accounts</div>
                        <div className="text-lg font-semibold tracking-tight text-fg">None linked</div>
                        {broker.available && (
                            <button onClick={connectBrokerage} disabled={connecting} className="text-xs font-medium text-accent hover:underline disabled:opacity-60">
                                {connecting ? "Opening SnapTrade…" : "Connect a brokerage"}
                            </button>
                        )}
                    </div>
                )}
            </div>
            {editing && onHide && (
                <button onMouseDown={(event) => event.stopPropagation()} onClick={onHide} className="ml-2 shrink-0 text-xs text-muted hover:text-fg">
                    Hide
                </button>
            )}
        </section>
    );
}
