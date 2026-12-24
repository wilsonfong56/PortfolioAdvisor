import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Star, X } from "lucide-react";
import { Empty, IconButton, Widget } from "../components/ui/index.jsx";
import { useQuotes } from "../lib/useQuotes.js";
import { money, percent, tone } from "../lib/format.js";
import { useSettings } from "../settings.jsx";

const SYMBOL_PATTERN = /^[A-Z][A-Z0-9.-]{0,9}$/;

export default function WatchlistWidget({ editing, onHide }) {
    const { settings, update } = useSettings();
    const navigate = useNavigate();
    const { quotes } = useQuotes(settings.watchlist);
    const [input, setInput] = useState("");

    const add = (event) => {
        event.preventDefault();
        const symbol = input.trim().toUpperCase();
        if (SYMBOL_PATTERN.test(symbol) && !settings.watchlist.includes(symbol)) update((previous) => ({ watchlist: [...previous.watchlist, symbol] }));
        setInput("");
    };
    const remove = (symbol) => update((previous) => ({ watchlist: previous.watchlist.filter((item) => item !== symbol) }));

    return (
        <Widget title="Watchlist" icon={Star} editing={editing} onHide={onHide} padded={false}>
            <form onSubmit={add} className="border-b border-line p-2">
                <input
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    placeholder="Add a ticker and press Enter"
                    className="h-7 w-full rounded-md bg-bg px-2 font-mono text-xs uppercase text-fg placeholder:font-sans placeholder:normal-case placeholder:text-faint focus:outline-none focus:ring-1 focus:ring-accent"
                />
            </form>
            {settings.watchlist.length === 0 ? (
                <Empty icon={Star} title="Your watchlist is empty" />
            ) : (
                <ul className="num text-xs">
                    {settings.watchlist.map((symbol) => {
                        const quote = quotes[symbol];
                        return (
                            <li key={symbol} className="group flex items-center gap-2 border-b border-line/60 px-3 py-1.5 last:border-0 hover:bg-raised/60">
                                <button onClick={() => navigate(`/research/${symbol}`)} className="w-16 text-left font-mono font-medium text-fg hover:text-accent">
                                    {symbol}
                                </button>
                                <span className="ml-auto text-fg/90">{money(quote?.price)}</span>
                                <span className={`w-16 text-right ${tone(quote?.change)}`}>{percent(quote?.change_percent)}</span>
                                <IconButton label={`Remove ${symbol}`} onClick={() => remove(symbol)} className="h-5 w-5 opacity-0 group-hover:opacity-100">
                                    <X size={12} />
                                </IconButton>
                            </li>
                        );
                    })}
                </ul>
            )}
        </Widget>
    );
}
