import { useEffect, useState } from "react";
import { getQuotes } from "../api.js";

// Quotes for a list of tickers that aren't holdings (watchlist, indices, peers),
// refreshed every minute while the component is on screen.
export function useQuotes(symbols, refreshMs = 60_000) {
    const [quotes, setQuotes] = useState({});
    const [loading, setLoading] = useState(true);
    const key = symbols.join(",");
    useEffect(() => {
        if (!key) {
            setLoading(false);
            return undefined;
        }
        let cancelled = false;
        const load = () =>
            getQuotes(key.split(","))
                .then((result) => !cancelled && setQuotes(result.quotes))
                .catch(() => {})
                .finally(() => !cancelled && setLoading(false));
        load();
        const timer = setInterval(load, refreshMs);
        return () => {
            cancelled = true;
            clearInterval(timer);
        };
    }, [key, refreshMs]);
    return { quotes, loading };
}
