import React, { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { getNews } from "../api.js";
import { Empty } from "./ui/index.jsx";

const ago = (unixSeconds) => {
    const minutes = Math.round((Date.now() / 1000 - unixSeconds) / 60);
    if (minutes < 60) return `${Math.max(minutes, 1)}m ago`;
    if (minutes < 60 * 24) return `${Math.round(minutes / 60)}h ago`;
    return `${Math.round(minutes / 1440)}d ago`;
};

// The past week's headlines for one ticker (Finnhub company news).
export default function NewsList({ symbol, limit = 30, images = true }) {
    const [state, setState] = useState({ items: [], loading: true, error: null });
    useEffect(() => {
        let cancelled = false;
        setState({ items: [], loading: true, error: null });
        getNews(symbol)
            .then((data) => !cancelled && setState({ items: data.news || [], loading: false, error: null }))
            .catch((error) => !cancelled && setState({ items: [], loading: false, error: error.message }));
        return () => {
            cancelled = true;
        };
    }, [symbol]);

    if (state.loading)
        return (
            <div className="space-y-3 p-3">
                {[0, 1, 2, 3].map((index) => (
                    <div key={index} className="h-10 animate-pulse rounded bg-raised" />
                ))}
            </div>
        );
    if (state.error) return <Empty title="News is unavailable">{state.error}</Empty>;
    if (state.items.length === 0) return <Empty title={`No ${symbol} news this week`} />;
    return (
        <ul>
            {state.items.slice(0, limit).map((item) => (
                <li key={item.url} className="border-b border-line/60 last:border-0">
                    <a href={item.url} target="_blank" rel="noopener noreferrer" className="group flex gap-3 px-3 py-2.5 hover:bg-raised/60">
                        {images && item.image && <img src={item.image} alt="" loading="lazy" className="h-12 w-16 shrink-0 rounded object-cover" />}
                        <div className="min-w-0">
                            <p className="line-clamp-2 text-xs font-medium leading-snug text-fg group-hover:text-accent">{item.headline}</p>
                            <p className="mt-1 flex items-center gap-1.5 text-2xs text-faint">
                                {item.source} · {ago(item.published)} <ExternalLink size={10} className="opacity-0 group-hover:opacity-100" />
                            </p>
                        </div>
                    </a>
                </li>
            ))}
        </ul>
    );
}
