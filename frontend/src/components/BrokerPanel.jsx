import React, { useContext, useState } from "react";
import { Link2, RefreshCw, Unplug } from "lucide-react";
import { disconnectBroker, startBrokerConnection } from "../api.js";
import { PortfolioContext } from "./PortfolioContext.jsx";

// Connect a brokerage through SnapTrade's Connection Portal. The portal sends the
// visitor back to /app?broker=connected, and DashboardPage refreshes the holdings.
// Each portal visit adds another connection, so a visitor can link several brokerages
// and remove them one at a time; "Disconnect all" deletes the SnapTrade user.
const BrokerPanel = () => {
    const { broker, connections, refreshBroker, removeConnection } = useContext(PortfolioContext);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);

    const connect = async () => {
        setBusy(true);
        setError(null);
        try {
            const { url } = await startBrokerConnection();
            window.location.assign(url);
        } catch (err) {
            setError(err.message);
            setBusy(false);
        }
    };

    const disconnect = async () => {
        setBusy(true);
        setError(null);
        try {
            await disconnectBroker();
            await refreshBroker();
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const removeOne = async (connection) => {
        setBusy(true);
        setError(null);
        try {
            await removeConnection(connection.id);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const connected = broker.registered && connections.length > 0;

    return (
        <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h2 className="text-xl font-semibold">Brokerage sync</h2>
                    <p className="text-sm text-gray-500 mt-1 max-w-xl">
                        {!broker.available && !broker.loading
                            ? "Brokerage sync isn't switched on for this deployment. Manual holdings still work."
                            : connected
                              ? "Read-only positions from every brokerage you connect. MarketMentor can't place trades."
                              : "Connect Robinhood, Fidelity, Schwab, Vanguard, E*TRADE, Webull and more through SnapTrade. Access is read-only. Pick \"Sandbox\" in the portal to try it with test data."}
                    </p>
                </div>
                {broker.available && (
                    <div className="flex gap-2">
                        {connected && (
                            <>
                                <button
                                    onClick={refreshBroker}
                                    disabled={busy || broker.loading}
                                    className="px-3 py-2 border border-gray-300 rounded-md hover:bg-gray-50 flex items-center gap-2 text-sm"
                                >
                                    <RefreshCw size={16} className={broker.loading ? "animate-spin" : ""} /> Refresh
                                </button>
                                <button
                                    onClick={disconnect}
                                    disabled={busy}
                                    className="px-3 py-2 border border-red-300 text-red-600 rounded-md hover:bg-red-50 flex items-center gap-2 text-sm"
                                >
                                    <Unplug size={16} /> Disconnect all
                                </button>
                            </>
                        )}
                        <button
                            onClick={connect}
                            disabled={busy}
                            className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 flex items-center gap-2 text-sm disabled:opacity-60"
                        >
                            <Link2 size={16} /> {connected ? "Add a brokerage" : "Connect brokerage"}
                        </button>
                    </div>
                )}
            </div>
            {connected && (
                <ul className="mt-4 divide-y border rounded-md">
                    {connections.map((connection) => (
                        <li key={connection.id} className="flex items-center justify-between px-4 py-2 text-sm">
                            <span>
                                <span className="font-medium">{connection.institution}</span>
                                <span className="text-gray-500">
                                    {" "}
                                    · {connection.accounts} {connection.accounts === 1 ? "account" : "accounts"}
                                    {connection.disabled && " · needs reconnecting"}
                                </span>
                            </span>
                            <button
                                onClick={() => removeOne(connection)}
                                disabled={busy}
                                className="text-xs text-gray-500 hover:text-red-600 disabled:opacity-60"
                            >
                                Remove
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            {(error || broker.error) && <p className="mt-3 text-sm text-red-600">{error || broker.error}</p>}
        </div>
    );
};

export default BrokerPanel;
