import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Empty, Widget } from "../components/ui/index.jsx";
import { isStockLike } from "../components/PortfolioContext.jsx";
import { CORTEX_URL, loadCortex } from "../lib/cortex.js";
import { usePortfolioRows } from "../lib/portfolio.js";

function shortDate(date) {
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// Which of the user's stocks (or the stocks under their options) showed up in
// Cortex Lite's daily screens: chart setups first, then its strength lists.
export default function SetupsWidget({ editing, onHide }) {
    const navigate = useNavigate();
    const { rows } = usePortfolioRows();
    const [cortex, setCortex] = useState(null);
    const [error, setError] = useState(null);

    useEffect(() => {
        let cancelled = false;
        loadCortex()
            .then((data) => !cancelled && (setCortex(data), setError(null)))
            .catch((err) => !cancelled && setError(err.message));
        return () => {
            cancelled = true;
        };
    }, []);

    // Each symbol once, noting whether it's held only through options.
    const held = useMemo(() => {
        const map = new Map();
        for (const row of rows) {
            if (!row.chartSymbol || !(row.kind === "option" || isStockLike(row))) continue;
            const viaOption = row.kind === "option";
            const previous = map.get(row.chartSymbol);
            map.set(row.chartSymbol, { symbol: row.chartSymbol, onlyOptions: previous ? previous.onlyOptions && viaOption : viaOption });
        }
        return [...map.values()];
    }, [rows]);

    const footer = (
        <a href={`${CORTEX_URL}#screener`} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-accent hover:underline">
            Open Cortex
        </a>
    );

    let body;
    if (error) {
        body = <Empty title="Couldn't reach Cortex">Its screens will show here once the connection comes back.</Empty>;
    } else if (!cortex) {
        body = <p className="text-sm text-muted">Loading today's screens…</p>;
    } else if (held.length === 0) {
        body = <Empty title="No stocks yet">Add or sync holdings to see which of them show up in Cortex's screens.</Empty>;
    } else {
        const covered = held.filter((item) => cortex.covered.has(item.symbol));
        const hits = covered
            .map((item) => ({ ...item, ...(cortex.byTicker.get(item.symbol) || { setups: [], lists: [] }) }))
            .filter((item) => item.setups.length || item.lists.length)
            .sort((a, b) => b.setups.length - a.setups.length || b.lists.length - a.lists.length || a.symbol.localeCompare(b.symbol));
        const quiet = covered.length - hits.length;
        body = (
            <div className="flex h-full flex-col">
                {hits.length === 0 ? (
                    <p className="text-sm text-fg">
                        None of your {covered.length} covered stocks showed up in a setup or strength list on {cortex.asOf ? shortDate(cortex.asOf) : "the last run"}.
                    </p>
                ) : (
                    <ul className="divide-y divide-line">
                        {hits.map((item) => (
                            <li key={item.symbol} className="py-2 first:pt-0">
                                <div className="flex items-baseline gap-2">
                                    <button onClick={() => navigate(`/research/${item.symbol}`)} className="font-semibold text-fg hover:underline" title={`Open ${item.symbol}`}>
                                        {item.symbol}
                                    </button>
                                    {item.onlyOptions && <span className="text-xs text-muted">via your options</span>}
                                </div>
                                {item.setups.map((setup) => (
                                    <div key={setup.key} className="mt-0.5 text-sm">
                                        <span className="font-medium text-fg">{setup.name}</span>{" "}
                                        <span className={setup.bullish ? "text-up" : "text-down"}>{setup.bullish ? "bullish" : "bearish"}</span>
                                        <div className="text-xs text-muted">{setup.what}</div>
                                    </div>
                                ))}
                                {item.lists.length > 0 && <div className="mt-0.5 text-xs text-muted">{item.lists.join(" · ")}</div>}
                            </li>
                        ))}
                    </ul>
                )}
                <p className="mt-auto pt-2 text-xs text-muted">
                    Cortex screens S&P 500 and Nasdaq 100 stocks after each close{cortex.asOf ? ` (last run ${shortDate(cortex.asOf)})` : ""}.{" "}
                    {covered.length} of your {held.length} stocks {covered.length === 1 ? "is" : "are"} covered
                    {quiet > 0 && hits.length > 0 ? `; ${quiet} had nothing today` : ""}. Not advice.
                </p>
            </div>
        );
    }

    return (
        <Widget title="Setups in your holdings" editing={editing} onHide={onHide} actions={footer}>
            {body}
        </Widget>
    );
}
