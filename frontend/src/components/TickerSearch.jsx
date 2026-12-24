import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { searchSymbols } from "../api.js";

// The search box in the top bar: type a company or ticker, pick a result (or press
// Enter on a ticker) to open it in Research. "/" focuses it from anywhere.
export default function TickerSearch() {
    const navigate = useNavigate();
    const [query, setQuery] = useState("");
    const [results, setResults] = useState([]);
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const inputRef = useRef(null);

    useEffect(() => {
        const onKey = (event) => {
            const typing = ["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName);
            if (event.key === "/" && !typing) {
                event.preventDefault();
                inputRef.current?.focus();
            }
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, []);

    useEffect(() => {
        const text = query.trim();
        if (!text) return setResults([]);
        let cancelled = false;
        const timer = setTimeout(() => {
            searchSymbols(text)
                .then((data) => {
                    if (!cancelled) {
                        setResults(data.results || []);
                        setActive(0);
                    }
                })
                .catch(() => !cancelled && setResults([]));
        }, 200);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [query]);

    const go = (symbol) => {
        if (!symbol) return;
        navigate(`/research/${encodeURIComponent(symbol.toUpperCase())}`);
        setQuery("");
        setResults([]);
        setOpen(false);
        inputRef.current?.blur();
    };

    const onKeyDown = (event) => {
        if (event.key === "ArrowDown") {
            event.preventDefault();
            setActive((index) => Math.min(index + 1, results.length - 1));
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActive((index) => Math.max(index - 1, 0));
        } else if (event.key === "Enter") {
            event.preventDefault();
            const typed = query.trim().toUpperCase();
            go(results[active]?.symbol || (/^[A-Z][A-Z0-9.-]{0,9}$/.test(typed) ? typed : null));
        } else if (event.key === "Escape") {
            setOpen(false);
            inputRef.current?.blur();
        }
    };

    return (
        <div className="relative w-full max-w-md">
            <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" />
            <input
                ref={inputRef}
                value={query}
                onChange={(event) => {
                    setQuery(event.target.value);
                    setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                onBlur={() => setTimeout(() => setOpen(false), 150)}
                onKeyDown={onKeyDown}
                placeholder="Search a ticker or company"
                aria-label="Search a ticker or company"
                className="h-8 w-full rounded-md border border-line bg-bg pl-8 pr-8 text-sm text-fg placeholder:text-faint focus:border-accent focus:outline-none"
            />
            <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-line px-1.5 font-mono text-2xs text-faint">/</kbd>
            {open && results.length > 0 && (
                <ul className="absolute z-50 mt-1 w-full overflow-hidden rounded-lg border border-line bg-surface py-1 shadow-xl shadow-black/30">
                    {results.map((result, index) => (
                        <li key={result.symbol}>
                            <button
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => go(result.symbol)}
                                onMouseEnter={() => setActive(index)}
                                className={`flex w-full items-center gap-3 px-3 py-1.5 text-left text-sm ${index === active ? "bg-raised" : ""}`}
                            >
                                <span className="w-16 shrink-0 font-mono font-medium text-fg">{result.symbol}</span>
                                <span className="truncate text-muted">{result.name}</span>
                                <span className="ml-auto shrink-0 text-2xs text-faint">{result.type === "ETP" ? "ETF" : result.type}</span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
