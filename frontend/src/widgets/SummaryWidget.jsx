import React, { useContext } from "react";
import AccountPicker from "../components/AccountPicker.jsx";
import { PortfolioContext } from "../components/PortfolioContext.jsx";
import { usePortfolioRows } from "../lib/portfolio.js";
import { money, percent, tone } from "../lib/format.js";
import { useSettings } from "../settings.jsx";

// "2:14 PM" today, "Dec 24, 2:14 PM" on another day.
function clockTime(date) {
    const time = date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    if (date.toDateString() === new Date().toDateString()) return time;
    return `${date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}, ${time}`;
}

function Stat({ label, children }) {
    return (
        <div className="min-w-0">
            <div className="text-[13px] text-muted">{label}</div>
            <div className="num truncate text-xl font-semibold tracking-tight">{children}</div>
        </div>
    );
}

// The headline card: what the portfolio is worth, how it changed since yesterday's
// close, then the total gain, cash, positions and which accounts count.
export default function SummaryWidget({ editing, onHide }) {
    const { settings } = useSettings();
    const { accounts, hiddenAccounts, connectBrokerage, connecting, broker, positionsAsOf } = useContext(PortfolioContext);
    const { totals } = usePortfolioRows();
    const hidden = settings.hideBalances;
    const hiddenCount = accounts.filter((account) => hiddenAccounts.includes(account.id)).length;
    const scope = accounts.length === 0 ? "" : hiddenCount ? ` · ${accounts.length - hiddenCount} of ${accounts.length} accounts` : ` · all ${accounts.length} accounts`;

    return (
        <section
            className={`flex h-full flex-col overflow-hidden rounded-[10px] border border-line bg-surface px-5 py-4 ${editing ? "widget-drag cursor-move ring-1 ring-accent/30" : ""}`}
        >
            <div className="flex items-start justify-between gap-3">
                <div className="text-[13px] text-muted">Portfolio value{scope}</div>
                {accounts.length > 0 && (positionsAsOf || broker.loading) && (
                    <div
                        className="num shrink-0 text-[13px] text-muted"
                        title="When SnapTrade last read your positions from the brokerage. Checked again every 5 minutes while this page is open."
                    >
                        {positionsAsOf ? `Positions as of ${clockTime(positionsAsOf)}` : ""}
                        {broker.loading && (positionsAsOf ? " · updating…" : "Updating…")}
                    </div>
                )}
                {editing && onHide && (
                    <button onMouseDown={(event) => event.stopPropagation()} onClick={onHide} className="shrink-0 text-xs text-muted hover:text-fg">
                        Hide
                    </button>
                )}
            </div>
            <div className="num mt-0.5 truncate text-[44px] font-semibold leading-tight tracking-tight">{money(totals.value, { hidden })}</div>
            <div className={`num text-[17px] font-semibold ${tone(totals.day)}`}>
                {money(totals.day, { hidden, signed: true })} ({percent(totals.dayPercent)}) since yesterday's close
            </div>
            <div className="mt-auto grid grid-cols-2 gap-x-6 gap-y-3 border-t border-line pt-3 sm:grid-cols-4">
                <Stat label="Total gain">
                    <span className={tone(totals.gain)}>{money(totals.gain, { hidden, signed: true })}</span>
                </Stat>
                <Stat label="Cash">{money(totals.cash, { hidden })}</Stat>
                <Stat label="Positions">{totals.positions}</Stat>
                <div className="min-w-0" onMouseDown={(event) => event.stopPropagation()}>
                    <div className="text-[13px] text-muted">{accounts.length ? "Showing" : "Accounts"}</div>
                    {accounts.length > 0 ? (
                        <AccountPicker />
                    ) : broker.available ? (
                        <button onClick={connectBrokerage} disabled={connecting} className="text-sm font-semibold text-accent hover:underline disabled:opacity-60">
                            {connecting ? "Opening SnapTrade…" : "Connect a brokerage"}
                        </button>
                    ) : (
                        <div className="text-xl font-semibold">None linked</div>
                    )}
                </div>
            </div>
        </section>
    );
}
