import React, { useContext, useState } from "react";
import { Building2, ChevronDown, ChevronRight, Link2, RefreshCw, Unplug } from "lucide-react";
import { disconnectBroker } from "../api.js";
import { money } from "../lib/format.js";
import { useSettings } from "../settings.jsx";
import { PortfolioContext } from "../components/PortfolioContext.jsx";
import { Button, IconButton, Switch, Widget } from "../components/ui/index.jsx";

// Brokerage connections through SnapTrade's Connection Portal. The portal sends the
// visitor back to /app?broker=connected, and the dashboard refreshes the holdings.
// Each brokerage expands to its accounts, and each account can be switched off.
export default function AccountsWidget({ editing, onHide }) {
    const { broker, connections, accounts, hiddenAccounts, toggleAccount, refreshBroker, removeConnection, connectBrokerage, connecting, connectError } = useContext(PortfolioContext);
    const { settings } = useSettings();
    const [busy, setBusy] = useState(false);
    const [expanded, setExpanded] = useState({});
    const [error, setError] = useState(null);
    const connected = broker.registered && connections.length > 0;

    const run = async (task) => {
        setBusy(true);
        setError(null);
        try {
            await task();
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const actions = connected && (
        <>
            <IconButton label="Refresh holdings" onClick={() => refreshBroker()} disabled={busy || broker.loading}>
                <RefreshCw size={13} className={broker.loading ? "animate-spin" : ""} />
            </IconButton>
            <Button size="sm" variant="ghost" onClick={connectBrokerage} disabled={busy || connecting}>
                <Link2 size={13} /> {connecting ? "Opening…" : "Add"}
            </Button>
        </>
    );

    return (
        <Widget title="Accounts" icon={Building2} editing={editing} onHide={onHide} actions={actions} padded={false}>
            {!connected ? (
                <div className="flex h-full flex-col justify-center gap-3 p-4">
                    <p className="text-sm text-fg">Sync your brokerage</p>
                    <p className="text-xs text-muted">
                        {!broker.available && !broker.loading
                            ? "Brokerage sync isn't switched on for this deployment. Manual holdings still work."
                            : "Robinhood, Fidelity, Schwab, Vanguard, E*TRADE, Webull and more through SnapTrade. Read-only: MarketMentor can't place trades. Pick \"Sandbox\" in the portal to try it with test data."}
                    </p>
                    {broker.available && (
                        <Button variant="primary" onClick={connectBrokerage} disabled={busy || connecting} className="self-start">
                            <Link2 size={14} /> {connecting ? "Opening SnapTrade…" : "Connect brokerage"}
                        </Button>
                    )}
                </div>
            ) : (
                <ul>
                    {connections.map((connection) => {
                        const own = accounts.filter((account) => account.connection_id === connection.id);
                        const tracked = own.filter((account) => !hiddenAccounts.includes(account.id)).length;
                        const open = expanded[connection.id] !== false;
                        return (
                            <li key={connection.id} className="border-b border-line/60 last:border-0">
                                <div className="flex items-center gap-2 px-3 py-2">
                                    <button
                                        onClick={() => setExpanded({ ...expanded, [connection.id]: !open })}
                                        aria-expanded={!!open}
                                        className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-sm"
                                    >
                                        {open ? <ChevronDown size={14} className="text-muted" /> : <ChevronRight size={14} className="text-muted" />}
                                        <span className="font-medium text-fg">{connection.institution}</span>
                                        <span className="truncate text-xs text-muted">
                                            {own.length} {own.length === 1 ? "account" : "accounts"}
                                            {tracked < own.length && `, ${tracked} tracked`}
                                            {connection.disabled && " · needs reconnecting"}
                                        </span>
                                    </button>
                                    <button onClick={() => run(() => removeConnection(connection.id))} disabled={busy} className="text-2xs text-faint hover:text-down">
                                        Remove
                                    </button>
                                </div>
                                {open && (
                                    <ul className="pb-2 pl-8 pr-3">
                                        {own.map((account) => {
                                            const on = !hiddenAccounts.includes(account.id);
                                            return (
                                                <li key={account.id} className="flex items-center justify-between gap-3 py-1.5">
                                                    <div className={`min-w-0 text-xs ${on ? "text-fg" : "text-faint"}`}>
                                                        <div className="truncate">
                                                            {account.name}
                                                            {account.number && <span className="font-mono text-faint"> {account.number}</span>}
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
                                                    <Switch checked={on} onChange={() => toggleAccount(account.id)} label={`Track ${account.name}`} />
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </li>
                        );
                    })}
                    <li className="px-3 py-2">
                        <button onClick={() => run(async () => { await disconnectBroker(); await refreshBroker(); })} disabled={busy} className="flex items-center gap-1 text-2xs text-faint hover:text-down">
                            <Unplug size={11} /> Disconnect all brokerages
                        </button>
                    </li>
                </ul>
            )}
            {(error || connectError || broker.error) && <p className="px-3 pb-2 text-xs text-down">{error || connectError || broker.error}</p>}
        </Widget>
    );
}
