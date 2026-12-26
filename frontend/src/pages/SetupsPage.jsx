import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getSetupCases, getSetupChart } from "../api.js";
import SetupChart, { AVERAGES } from "../components/SetupChart.jsx";
import { isStockLike } from "../components/PortfolioContext.jsx";
import { Empty } from "../components/ui/index.jsx";
import { money, percent, tone } from "../lib/format.js";
import { usePortfolioRows } from "../lib/portfolio.js";
import { useSettings } from "../settings.jsx";

const HORIZONS = [
    { key: "short", name: "Short term", span: "days to weeks" },
    { key: "medium", name: "Medium term", span: "months" },
    { key: "long", name: "Long term", span: "a year or more" },
];
const LEAN_TEXT = { bullish: "Leans bullish", bearish: "Leans bearish", mixed: "Mixed" };
const LEAN_CLASS = { bullish: "text-up bg-up/10", bearish: "text-down bg-down/10", mixed: "text-muted bg-raised" };

// Charts load once per symbol per visit; the written cases are cached on the
// server for the day, so switching back and forth costs nothing.
const chartCache = new Map();
const caseCache = new Map();
function once(cache, key, load) {
    if (!cache.has(key)) cache.set(key, load(key).catch((error) => (cache.delete(key), Promise.reject(error))));
    return cache.get(key);
}

function useLoad(cache, symbol, load) {
    const [state, setState] = useState({ symbol: null, data: null, error: null });
    useEffect(() => {
        if (!symbol) return undefined;
        let cancelled = false;
        setState((previous) => (previous.symbol === symbol ? previous : { symbol, data: null, error: null }));
        once(cache, symbol, load)
            .then((data) => !cancelled && setState({ symbol, data, error: null }))
            .catch((error) => !cancelled && setState({ symbol, data: null, error: error.message }));
        return () => {
            cancelled = true;
        };
    }, [cache, symbol, load]);
    return state.symbol === symbol ? state : { data: null, error: null };
}

function LeanDot({ lean, label }) {
    const color = lean === "bullish" ? "bg-up" : lean === "bearish" ? "bg-down" : "bg-faint";
    return <span title={`${label}: ${LEAN_TEXT[lean] || "loading"}`} className={`inline-block h-2 w-2 rounded-full ${lean ? color : "bg-line"}`} />;
}

// One row in the stock list, which fetches its own chart data for the S/M/L dots.
function StockRow({ item, active, onSelect }) {
    const { data } = useLoad(chartCache, item.symbol, getSetupChart);
    return (
        <button
            onClick={onSelect}
            aria-current={active ? "true" : undefined}
            className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left transition-colors ${active ? "bg-accent/10" : "hover:bg-raised"}`}
        >
            <span className="min-w-0 flex-1">
                <span className="block font-semibold text-fg">{item.symbol}</span>
                <span className="block truncate text-xs text-muted">{data?.setups?.length ? data.setups.map((s) => s.name).join(", ") : item.onlyOptions ? "via your options" : " "}</span>
            </span>
            <span className={`text-sm tabular-nums ${tone(data?.change_pct)}`}>{data ? percent(data.change_pct, { digits: 1 }) : ""}</span>
            <span className="flex gap-1" aria-hidden="true">
                {HORIZONS.map((h) => (
                    <LeanDot key={h.key} lean={data?.horizons?.[h.key]?.lean} label={h.name} />
                ))}
            </span>
        </button>
    );
}

function Cases({ symbol, chart }) {
    const { data, error } = useLoad(caseCache, symbol, getSetupCases);
    return (
        <div>
            <div className="grid gap-px overflow-hidden rounded-[10px] border border-line bg-line md:grid-cols-3">
                {HORIZONS.map((h) => {
                    const lean = chart?.horizons?.[h.key]?.lean;
                    const text = data?.cases?.[h.key];
                    return (
                        <section key={h.key} className="flex flex-col gap-3 bg-surface p-4">
                            <header className="flex items-baseline justify-between gap-2">
                                <h3 className="text-[15px] font-semibold text-fg">
                                    {h.name} <span className="font-normal text-muted">· {h.span}</span>
                                </h3>
                                {lean && <span className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold ${LEAN_CLASS[lean]}`}>{LEAN_TEXT[lean]}</span>}
                            </header>
                            {["bull", "bear"].map((side) => (
                                <div key={side}>
                                    <div className={`text-xs font-semibold ${side === "bull" ? "text-up" : "text-down"}`}>{side === "bull" ? "Bull case" : "Bear case"}</div>
                                    <p className="mt-0.5 text-sm leading-relaxed text-fg">
                                        {text ? text[side] : error ? "Couldn't write this one. Try again in a minute." : <span className="inline-block h-3.5 w-11/12 animate-pulse rounded bg-raised align-middle" />}
                                    </p>
                                </div>
                            ))}
                        </section>
                    );
                })}
            </div>
            <p className="mt-2 text-xs text-muted">
                {data?.source === "rules"
                    ? "Written from fixed rules using the levels on the chart."
                    : "Worded by AI from the levels on the chart; every price and percentage is checked against the data, and any sentence that fails is replaced by a fixed rule."}{" "}
                Lean = how many of the trend checks for that horizon point each way. Not financial advice.
            </p>
        </div>
    );
}

export default function SetupsPage() {
    const navigate = useNavigate();
    const { symbol: routeSymbol } = useParams();
    const { rows, value } = usePortfolioRows();
    const { settings } = useSettings();
    const [shown, setShown] = useState({ ema8: true, ema21: true, sma50: true, sma200: true, levels: true });

    // Each held stock once (options count through their stock), biggest first.
    const stocks = useMemo(() => {
        const map = new Map();
        for (const row of rows) {
            if (!row.chartSymbol || !(row.kind === "option" || isStockLike(row))) continue;
            const viaOption = row.kind === "option";
            const previous = map.get(row.chartSymbol) || { symbol: row.chartSymbol, value: 0, onlyOptions: true };
            map.set(row.chartSymbol, { ...previous, value: previous.value + (row.marketValue || 0), onlyOptions: previous.onlyOptions && viaOption });
        }
        return [...map.values()].sort((a, b) => b.value - a.value);
    }, [rows]);

    const symbol = (routeSymbol || stocks[0]?.symbol || "").toUpperCase();
    const { data: chart, error: chartError } = useLoad(chartCache, symbol || null, getSetupChart);
    const quiet = stocks.length === 0;

    if (quiet && !routeSymbol) {
        return (
            <div className="mx-auto max-w-6xl p-6">
                <h1 className="text-2xl font-semibold text-fg">Setups</h1>
                <div className="mt-6 h-64 rounded-[10px] border border-line bg-surface">
                    <Empty title="No stocks yet">Add or sync holdings and each one gets a chart with its key levels and a bull and bear case for the short, medium and long term.</Empty>
                </div>
            </div>
        );
    }

    return (
        <div className="mx-auto grid max-w-[1400px] gap-5 p-4 md:p-6 lg:grid-cols-[260px_minmax(0,1fr)]">
            <aside className="lg:sticky lg:top-4 lg:self-start">
                <h1 className="px-3 text-2xl font-semibold text-fg">Setups</h1>
                <p className="mt-1 px-3 text-sm text-muted">Your stocks with key levels, and the case each way. Dots: short, medium, long term.</p>
                <nav aria-label="Your stocks" className="mt-3 flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
                    {stocks.map((item) => (
                        <div key={item.symbol} className="min-w-[200px] lg:min-w-0">
                            <StockRow item={item} active={item.symbol === symbol} onSelect={() => navigate(`/setups/${item.symbol}`)} />
                        </div>
                    ))}
                </nav>
            </aside>

            <main className="min-w-0 space-y-4">
                <div className="rounded-[10px] border border-line bg-surface">
                    <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line px-4 py-3">
                        <h2 className="text-xl font-semibold text-fg">{symbol}</h2>
                        {chart && (
                            <>
                                <span className="text-lg tabular-nums text-fg">{money(chart.price)}</span>
                                <span className={`tabular-nums ${tone(chart.change_pct)}`}>{percent(chart.change_pct, { digits: 2 })}</span>
                                <span className="text-xs text-muted">Daily close {new Date(`${chart.as_of}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
                            </>
                        )}
                        {chart?.setups?.map((setup) => (
                            <span key={setup.key} className="rounded border border-brass/50 px-1.5 py-0.5 text-xs font-semibold text-fg" title="Today's Cortex Lite screen">
                                {setup.name} <span className={setup.bullish ? "text-up" : "text-down"}>{setup.bullish ? "bullish" : "bearish"}</span>
                            </span>
                        ))}
                        <button onClick={() => navigate(`/research/${symbol}`)} className="ml-auto text-sm font-semibold text-accent hover:underline">
                            Research {symbol}
                        </button>
                    </header>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 pt-3 text-xs text-muted">
                        {AVERAGES.map((average) => (
                            <label key={average.key} className="flex cursor-pointer items-center gap-1.5">
                                <input type="checkbox" className="accent-[rgb(var(--accent))]" checked={shown[average.key]} onChange={(e) => setShown((s) => ({ ...s, [average.key]: e.target.checked }))} />
                                <span className="inline-block h-0.5 w-4 rounded" style={{ background: average.color }} />
                                {average.label} average
                            </label>
                        ))}
                        <label className="flex cursor-pointer items-center gap-1.5">
                            <input type="checkbox" className="accent-[rgb(var(--accent))]" checked={shown.levels} onChange={(e) => setShown((s) => ({ ...s, levels: e.target.checked }))} />
                            Levels (support, resistance, 52-week high, setup)
                        </label>
                    </div>
                    <div className="h-[420px] px-2 pb-2">
                        {chart ? (
                            <SetupChart data={chart} shown={shown} theme={settings.theme + settings.gainColors} />
                        ) : chartError ? (
                            <Empty title={`Couldn't load ${symbol}`}>{chartError}</Empty>
                        ) : (
                            <div className="m-2 h-[400px] animate-pulse rounded bg-raised" />
                        )}
                    </div>
                </div>
                {symbol && <Cases symbol={symbol} chart={chart} />}
            </main>
        </div>
    );
}
