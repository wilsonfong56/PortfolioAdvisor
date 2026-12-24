import React, { useContext, useState } from "react";
import { PortfolioContext } from "./PortfolioContext.jsx";

const SYMBOL_PATTERN = /^[A-Z][A-Z0-9.-]{0,9}$/;

const money = (value) =>
    value == null || Number.isNaN(value) ? "—" : `${value < 0 ? "-" : ""}$${Math.abs(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const percent = (value) => (value == null || Number.isNaN(value) ? "—" : `${value > 0 ? "+" : ""}${value.toFixed(2)}%`);
const tone = (value) => (value == null || value === 0 ? "" : value > 0 ? "text-green-600" : "text-red-600");

// Options are quoted per share; show the per-contract amount underneath.
const PerShare = ({ value, multiplier }) => (
    <td className="py-3 pr-4 text-right whitespace-nowrap">
        {money(value)}
        {multiplier > 1 && value != null && <div className="text-xs text-gray-500">{money(value * multiplier)}/contract</div>}
    </td>
);

const Portfolio = () => {
    const {
        holdings,
        quotes,
        addManualHolding,
        sellManualHolding,
        loadDemoHoldings,
        clearManualHoldings,
        manualHoldings,
        syncNotice,
        dismissSyncNotice,
        removeManualHoldings,
    } = useContext(PortfolioContext);
    const [form, setForm] = useState({ symbol: "", shares: "", price: "" });
    const [formError, setFormError] = useState(null);
    const [selling, setSelling] = useState(null);
    const [sharesToSell, setSharesToSell] = useState("");

    const handleAdd = (event) => {
        event.preventDefault();
        const symbol = form.symbol.trim().toUpperCase();
        const shares = parseFloat(form.shares);
        const price = parseFloat(form.price);
        if (!SYMBOL_PATTERN.test(symbol)) return setFormError("Enter a ticker symbol like AAPL.");
        if (!(shares > 0) || !(price > 0)) return setFormError("Shares and price must be positive numbers.");
        addManualHolding(symbol, shares, price);
        setForm({ symbol: "", shares: "", price: "" });
        setFormError(null);
    };

    const handleSell = (event) => {
        event.preventDefault();
        const shares = parseFloat(sharesToSell);
        if (!(shares > 0) || shares > selling.shares) return;
        sellManualHolding(selling.symbol, shares);
        setSelling(null);
        setSharesToSell("");
    };

    const rows = holdings.map((holding) => {
        const quote = quotes[holding.kind === "option" ? holding.occ_symbol : holding.symbol];
        const price = quote?.price ?? holding.broker_price ?? null;
        // Option prices are per share; each contract covers `multiplier` shares (usually 100).
        const units = holding.shares * (holding.multiplier || 1);
        const marketValue = price != null ? price * units : null;
        const costValue = holding.average_cost != null ? holding.average_cost * units : null;
        const totalGain = marketValue != null && costValue != null ? marketValue - costValue : null;
        return {
            ...holding,
            price,
            marketValue,
            dayChange: quote?.change != null ? quote.change * units : null,
            dayPercent: quote?.change_percent ?? null,
            totalGain,
            totalPercent: totalGain != null && costValue ? (totalGain / costValue) * 100 : null,
        };
    });
    const totalValue = rows.reduce((sum, row) => sum + (row.marketValue || 0), 0);
    const totalDay = rows.reduce((sum, row) => sum + (row.dayChange || 0), 0);
    const totalGain = rows.reduce((sum, row) => sum + (row.totalGain || 0), 0);

    const inputClass = "w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500";

    return (
        <div className="space-y-6">
            <div className="bg-white rounded-lg shadow-md">
                <div className="p-6 border-b border-gray-200 flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-semibold">Your portfolio</h2>
                        <p className="text-sm text-gray-500">Quotes refresh every minute. Manual holdings are saved in this browser.</p>
                    </div>
                    {rows.length > 0 && (
                        <div className="flex gap-6 text-right">
                            <div>
                                <div className="text-xs text-gray-500">Market value</div>
                                <div className="text-lg font-semibold">{money(totalValue)}</div>
                            </div>
                            <div>
                                <div className="text-xs text-gray-500">Today</div>
                                <div className={`text-lg font-semibold ${tone(totalDay)}`}>{money(totalDay)}</div>
                            </div>
                            <div>
                                <div className="text-xs text-gray-500">Total gain</div>
                                <div className={`text-lg font-semibold ${tone(totalGain)}`}>{money(totalGain)}</div>
                            </div>
                        </div>
                    )}
                </div>
                <div className="p-6">
                    {syncNotice &&
                        (syncNotice.removedDemo.length > 0 || syncNotice.removedDuplicates.length > 0 || syncNotice.notInBrokerage.length > 0) && (
                            <div className="mb-4 p-3 rounded-md bg-indigo-50 text-sm text-indigo-900 space-y-1">
                                {syncNotice.removedDemo.length > 0 && (
                                    <p>Removed the demo holdings ({syncNotice.removedDemo.join(", ")}) now that a brokerage is connected.</p>
                                )}
                                {syncNotice.removedDuplicates.length > 0 && (
                                    <p>
                                        Removed manual {syncNotice.removedDuplicates.join(", ")}: your brokerage reports{" "}
                                        {syncNotice.removedDuplicates.length === 1 ? "it" : "them"}, so {syncNotice.removedDuplicates.length === 1 ? "it was" : "they were"} counted twice.
                                    </p>
                                )}
                                {syncNotice.notInBrokerage.length > 0 && (
                                    <p>
                                        {syncNotice.notInBrokerage.join(", ")} {syncNotice.notInBrokerage.length === 1 ? "isn't" : "aren't"} in any connected brokerage.
                                        Keep {syncNotice.notInBrokerage.length === 1 ? "it" : "them"} if you hold {syncNotice.notInBrokerage.length === 1 ? "it" : "them"} elsewhere, or{" "}
                                        <button onClick={() => removeManualHoldings(syncNotice.notInBrokerage)} className="underline font-medium">
                                            remove {syncNotice.notInBrokerage.length === 1 ? "it" : "them"}
                                        </button>
                                        .
                                    </p>
                                )}
                                <button onClick={dismissSyncNotice} className="text-xs text-indigo-700 hover:underline">
                                    Dismiss
                                </button>
                            </div>
                        )}
                    {rows.length === 0 ? (
                        <div className="text-center text-gray-500 py-6">
                            <p>No holdings yet. Connect a brokerage, add a stock below, or</p>
                            <button onClick={loadDemoHoldings} className="mt-3 px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700">
                                Load a demo portfolio
                            </button>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="text-left text-gray-500">
                                        <th className="pb-3 pr-4">Symbol</th>
                                        <th className="pb-3 pr-4">Source</th>
                                        <th className="pb-3 pr-4 text-right">Quantity</th>
                                        <th className="pb-3 pr-4 text-right">Avg cost</th>
                                        <th className="pb-3 pr-4 text-right">Price</th>
                                        <th className="pb-3 pr-4 text-right">Market value</th>
                                        <th className="pb-3 pr-4 text-right">Today</th>
                                        <th className="pb-3 pr-4 text-right">Total gain</th>
                                        <th className="pb-3" />
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((row) => (
                                        <tr key={`${row.source}-${row.account || ""}-${row.symbol}`} className="border-t">
                                            <td className="py-3 pr-4" title={row.description || ""}>
                                                <div className="font-medium whitespace-nowrap">{row.label.title}</div>
                                                {row.label.subtitle && <div className="text-xs text-gray-500 whitespace-nowrap">{row.label.subtitle}</div>}
                                            </td>
                                            <td className="py-3 pr-4" title={row.account || ""}>
                                                <span className={`px-2 py-0.5 rounded-full text-xs whitespace-nowrap ${row.source === "manual" ? "bg-gray-100 text-gray-600" : "bg-indigo-50 text-indigo-700"}`}>
                                                    {row.source}
                                                </span>
                                                {row.account && row.account !== row.source && (
                                                    <div className="text-xs text-gray-500 mt-1 whitespace-nowrap">{row.account}</div>
                                                )}
                                            </td>
                                            <td className="py-3 pr-4 text-right whitespace-nowrap">
                                                {Number(row.shares.toFixed(4))}
                                                {row.kind === "option" && (
                                                    <span className="text-xs text-gray-500"> {Math.abs(row.shares) === 1 ? "contract" : "contracts"}</span>
                                                )}
                                            </td>
                                            <PerShare value={row.average_cost} multiplier={row.multiplier} />
                                            <PerShare value={row.price} multiplier={row.multiplier} />
                                            <td className="py-3 pr-4 text-right">{money(row.marketValue)}</td>
                                            <td className={`py-3 pr-4 text-right ${tone(row.dayChange)}`}>
                                                {money(row.dayChange)} <span className="text-xs">({percent(row.dayPercent)})</span>
                                            </td>
                                            <td className={`py-3 pr-4 text-right ${tone(row.totalGain)}`}>
                                                {money(row.totalGain)} <span className="text-xs">({percent(row.totalPercent)})</span>
                                            </td>
                                            <td className="py-3 text-right">
                                                {row.source === "manual" && (
                                                    <button
                                                        onClick={() => setSelling(row)}
                                                        className="px-3 py-1 bg-red-500 hover:bg-red-600 text-white rounded-md text-xs"
                                                    >
                                                        Sell
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            {manualHoldings.length > 0 && (
                                <button onClick={clearManualHoldings} className="mt-4 text-xs text-gray-500 hover:text-red-600">
                                    Clear manual holdings
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>

            <div className="bg-white rounded-lg shadow-md p-6">
                <h2 className="text-xl font-semibold mb-4">Add a holding by hand</h2>
                <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <input
                        name="symbol"
                        placeholder="Symbol (e.g. AAPL)"
                        value={form.symbol}
                        onChange={(e) => setForm({ ...form, symbol: e.target.value.toUpperCase() })}
                        className={`${inputClass} uppercase`}
                    />
                    <input
                        type="number"
                        step="any"
                        placeholder="Shares"
                        value={form.shares}
                        onChange={(e) => setForm({ ...form, shares: e.target.value })}
                        className={inputClass}
                    />
                    <input
                        type="number"
                        step="any"
                        placeholder="Price per share"
                        value={form.price}
                        onChange={(e) => setForm({ ...form, price: e.target.value })}
                        className={inputClass}
                    />
                    <button type="submit" className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2 px-4 rounded-md">
                        Add
                    </button>
                </form>
                {formError && <p className="mt-2 text-sm text-red-600">{formError}</p>}
            </div>

            {selling && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 w-96">
                        <h3 className="text-xl font-semibold mb-4">Sell {selling.symbol}</h3>
                        <form onSubmit={handleSell} className="space-y-4">
                            <label className="block text-sm text-gray-700">You hold {Number(selling.shares.toFixed(4))} shares</label>
                            <input
                                type="number"
                                step="any"
                                min="0"
                                max={selling.shares}
                                value={sharesToSell}
                                onChange={(e) => setSharesToSell(e.target.value)}
                                placeholder="Shares to sell"
                                className={inputClass}
                                autoFocus
                            />
                            <div className="flex justify-end space-x-3">
                                <button type="button" onClick={() => setSelling(null)} className="px-4 py-2 border border-gray-300 rounded-md">
                                    Cancel
                                </button>
                                <button type="submit" className="px-4 py-2 bg-red-500 text-white rounded-md hover:bg-red-600">
                                    Sell
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Portfolio;
