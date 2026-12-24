import React, { useContext } from "react";
import { ChevronDown } from "lucide-react";
import { money } from "../lib/format.js";
import { useSettings } from "../settings.jsx";
import { PortfolioContext } from "./PortfolioContext.jsx";
import { Popover, Switch } from "./ui/index.jsx";

// Which brokerage accounts count toward the dashboard. Switched-off accounts are
// left out of every total, table and chart (saved in this browser).
export default function AccountPicker() {
    const { settings } = useSettings();
    const { connections, accounts, hiddenAccounts, toggleAccount, showAllAccounts } = useContext(PortfolioContext);
    const shown = accounts.filter((account) => !hiddenAccounts.includes(account.id)).length;
    const label = shown === accounts.length ? `All ${accounts.length} accounts` : `${shown} of ${accounts.length} accounts`;

    return (
        <Popover
            width="w-80"
            align="left"
            trigger={({ toggle, open }) => (
                <button
                    onClick={toggle}
                    aria-expanded={open}
                    className="num -ml-1 inline-flex max-w-full items-center gap-1 rounded-md px-1 text-lg font-semibold tracking-tight text-fg hover:bg-raised"
                >
                    <span className="truncate">{label}</span>
                    <ChevronDown size={16} className={`shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} />
                </button>
            )}
        >
            <div className="flex items-center justify-between px-2 pb-1 pt-1.5">
                <span className="text-2xs font-semibold uppercase tracking-wider text-faint">Accounts to include</span>
                {shown < accounts.length && (
                    <button onClick={showAllAccounts} className="text-2xs font-medium text-accent hover:underline">
                        Show all
                    </button>
                )}
            </div>
            {connections.map((connection) => {
                const own = accounts.filter((account) => account.connection_id === connection.id);
                if (own.length === 0) return null;
                return (
                    <div key={connection.id} className="py-1">
                        <div className="px-2 py-1 text-xs font-medium text-muted">{connection.institution}</div>
                        {own.map((account) => {
                            const on = !hiddenAccounts.includes(account.id);
                            return (
                                <label
                                    key={account.id}
                                    className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-2 py-1.5 hover:bg-raised"
                                >
                                    <div className={`min-w-0 text-sm ${on ? "text-fg" : "text-faint"}`}>
                                        <div className="truncate">
                                            {account.name}
                                            {account.number && <span className="font-mono text-xs text-faint"> {account.number}</span>}
                                        </div>
                                        <div className="text-2xs text-muted">
                                            {[
                                                account.type,
                                                `${account.positions} ${account.positions === 1 ? "position" : "positions"}`,
                                                account.cash ? `${money(account.cash, { hidden: settings.hideBalances })} cash` : null,
                                            ]
                                                .filter(Boolean)
                                                .join(" · ")}
                                        </div>
                                    </div>
                                    <Switch checked={on} onChange={() => toggleAccount(account.id)} label={`Include ${account.name}`} />
                                </label>
                            );
                        })}
                    </div>
                );
            })}
        </Popover>
    );
}
