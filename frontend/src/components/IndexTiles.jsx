import React from "react";
import { useNavigate } from "react-router-dom";
import { useQuotes } from "../lib/useQuotes.js";
import { money, percent, tone } from "../lib/format.js";

export const INDEX_ETFS = [
    { symbol: "SPY", name: "S&P 500" },
    { symbol: "QQQ", name: "Nasdaq 100" },
    { symbol: "DIA", name: "Dow 30" },
    { symbol: "IWM", name: "Russell 2000" },
];

// The major US indices, through the ETFs that track them.
export default function IndexTiles({ className = "" }) {
    const navigate = useNavigate();
    const { quotes } = useQuotes(INDEX_ETFS.map((item) => item.symbol));
    return (
        <div className={`grid grid-cols-2 gap-2 lg:grid-cols-4 ${className}`}>
            {INDEX_ETFS.map(({ symbol, name }) => {
                const quote = quotes[symbol];
                return (
                    <button
                        key={symbol}
                        onClick={() => navigate(`/research/${symbol}`)}
                        className="rounded-lg border border-line bg-surface px-3 py-2 text-left hover:border-accent/40"
                    >
                        <div className="flex items-baseline justify-between">
                            <span className="text-xs font-medium text-muted">{name}</span>
                            <span className="text-xs font-semibold text-muted">{symbol}</span>
                        </div>
                        <div className="num mt-0.5 flex items-baseline justify-between">
                            <span className="text-base font-semibold text-fg">{money(quote?.price)}</span>
                            <span className={`text-xs ${tone(quote?.change)}`}>{percent(quote?.change_percent)}</span>
                        </div>
                    </button>
                );
            })}
        </div>
    );
}
