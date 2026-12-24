import React, { useContext, useEffect, useState } from "react";
import { Navigate, useNavigate, useOutletContext, useParams } from "react-router-dom";
import { Activity, BarChart3, Building2, CandlestickChart, Newspaper, Sparkles, Star, Users } from "lucide-react";
import { getCompany } from "../api.js";
import NewsList from "../components/NewsList.jsx";
import { PortfolioContext } from "../components/PortfolioContext.jsx";
import TradingViewWidget from "../components/TradingViewWidget.jsx";
import { Button, Widget } from "../components/ui/index.jsx";
import { useChat } from "../chat/ChatContext.jsx";
import { usePortfolioRows } from "../lib/portfolio.js";
import { useQuotes } from "../lib/useQuotes.js";
import { compactNumber, money, percent, tone } from "../lib/format.js";
import { useSettings } from "../settings.jsx";

const STATS = [
    ["Market cap", (c) => (c.profile?.market_cap_millions ? `$${compactNumber(c.profile.market_cap_millions * 1e6)}` : "—")],
    ["P/E (TTM)", (c) => fixed(c.metrics?.pe_ttm)],
    ["Forward P/E", (c) => fixed(c.metrics?.forward_pe)],
    ["Revenue growth (YoY)", (c) => percent(c.metrics?.revenue_growth_ttm_yoy_percent, { digits: 1 })],
    ["EPS growth (YoY)", (c) => percent(c.metrics?.eps_growth_ttm_yoy_percent, { digits: 1 })],
    ["Gross margin", (c) => percent(c.metrics?.gross_margin_ttm_percent, { signed: false, digits: 1 })],
    ["Net margin", (c) => percent(c.metrics?.net_margin_ttm_percent, { signed: false, digits: 1 })],
    ["Beta", (c) => fixed(c.metrics?.beta)],
];
// TradingView's smaller widgets need an exchange prefix ("NASDAQ:PLTR"). The API
// looks the listing up on TradingView; if that fails, guess from Finnhub's exchange
// name ("NASDAQ NMS - GLOBAL MARKET", "NEW YORK STOCK EXCHANGE, INC.").
function tradingViewSymbol(symbol, exchange = "") {
    const name = exchange.toUpperCase();
    if (name.includes("NASDAQ")) return `NASDAQ:${symbol}`;
    if (name.includes("ARCA") || name.includes("AMERICAN") || name.includes("CBOE")) return `AMEX:${symbol}`;
    if (name.includes("NEW YORK") || name.includes("NYSE")) return `NYSE:${symbol}`;
    return symbol;
}

const fixed = (value) => (value == null ? "—" : value.toFixed(2));

// Where today's price sits between the 52-week low and high.
function RangeBar({ low, high, price }) {
    if (low == null || high == null || price == null || high <= low) return null;
    const position = Math.min(Math.max(((price - low) / (high - low)) * 100, 0), 100);
    return (
        <div>
            <div className="flex justify-between text-2xs text-muted">
                <span>52-week low</span>
                <span>52-week high</span>
            </div>
            <div className="relative my-1.5 h-1 rounded-full bg-raised">
                <span className="absolute -top-1 h-3 w-0.5 -translate-x-1/2 rounded bg-fg" style={{ left: `${position}%` }} title={`${position.toFixed(0)}% of the range`} />
            </div>
            <div className="num flex justify-between text-xs text-fg">
                <span>{money(low)}</span>
                <span>{money(high)}</span>
            </div>
        </div>
    );
}

function Peers({ symbols }) {
    const navigate = useNavigate();
    const { quotes } = useQuotes(symbols);
    if (symbols.length === 0) return <p className="p-3 text-xs text-muted">No peers listed.</p>;
    return (
        <ul className="num text-xs">
            {symbols.map((symbol) => (
                <li key={symbol}>
                    <button onClick={() => navigate(`/research/${symbol}`)} className="flex w-full items-center gap-2 border-b border-line/60 px-3 py-1.5 last:border-0 hover:bg-raised/60">
                        <span className="w-16 text-left font-mono font-medium text-fg">{symbol}</span>
                        <span className="ml-auto text-fg/90">{money(quotes[symbol]?.price)}</span>
                        <span className={`w-16 text-right ${tone(quotes[symbol]?.change)}`}>{percent(quotes[symbol]?.change_percent)}</span>
                    </button>
                </li>
            ))}
        </ul>
    );
}

function Position({ symbol }) {
    const { settings } = useSettings();
    const { rows } = usePortfolioRows();
    const mine = rows.filter((row) => row.chartSymbol === symbol);
    if (mine.length === 0) return null;
    const value = mine.reduce((sum, row) => sum + (row.marketValue || 0), 0);
    const gain = mine.reduce((sum, row) => sum + (row.totalGain || 0), 0);
    const hidden = settings.hideBalances;
    return (
        <div className="rounded-lg border border-accent/30 bg-accent/5 p-3">
            <div className="text-2xs font-semibold uppercase tracking-wider text-accent">Your position</div>
            <div className="num mt-1 flex items-baseline gap-3">
                <span className="text-lg font-semibold text-fg">{money(value, { hidden })}</span>
                <span className={`text-sm ${tone(gain)}`}>{money(gain, { hidden, signed: true })} total</span>
            </div>
            <ul className="mt-1 space-y-0.5 text-xs text-muted">
                {mine.map((row) => (
                    <li key={row.id}>
                        {row.kind === "option" ? `${row.shares} × ${row.label.title}` : `${row.shares} shares`} · {row.source === "manual" ? "Manual" : row.account || row.source}
                    </li>
                ))}
            </ul>
        </div>
    );
}

export default function ResearchPage() {
    const { symbol: param } = useParams();
    const { settings, update } = useSettings();
    const { chartSymbols } = useContext(PortfolioContext);
    const { send } = useChat();
    const { openAssistant } = useOutletContext();
    const [company, setCompany] = useState({ data: null, error: null });
    const symbol = param?.toUpperCase();

    useEffect(() => {
        if (!symbol) return undefined;
        let cancelled = false;
        setCompany({ data: null, error: null });
        getCompany(symbol)
            .then((data) => !cancelled && setCompany({ data, error: null }))
            .catch((error) => !cancelled && setCompany({ data: null, error: error.message }));
        return () => {
            cancelled = true;
        };
    }, [symbol]);

    if (!symbol) return <Navigate to={`/research/${settings.focusSymbol || chartSymbols[0] || "SPY"}`} replace />;

    const data = company.data;
    const tvSymbol = data ? data.tradingview_symbol || tradingViewSymbol(symbol, data.profile?.exchange) : null;
    const loadingBox = <div className="m-3 h-24 animate-pulse rounded bg-raised" />;
    const quote = data?.quote;
    const watching = settings.watchlist.includes(symbol);
    const toggleWatch = () =>
        update((previous) => ({
            watchlist: watching ? previous.watchlist.filter((item) => item !== symbol) : [...previous.watchlist, symbol],
        }));
    const ask = () => {
        openAssistant();
        send(`Give me a quick read on ${symbol}: what it does, how it's trading, recent news and valuation.`);
    };

    return (
        <div className="mx-auto max-w-[1600px] space-y-3 px-3 pb-8 pt-3">
            <header className="flex flex-wrap items-end justify-between gap-3 px-1">
                <div>
                    <div className="flex items-center gap-2">
                        <h1 className="font-mono text-2xl font-semibold tracking-tight">{symbol}</h1>
                        <button
                            onClick={toggleWatch}
                            title={watching ? "Remove from watchlist" : "Add to watchlist"}
                            aria-label={watching ? "Remove from watchlist" : "Add to watchlist"}
                            className={watching ? "text-amber-400" : "text-faint hover:text-fg"}
                        >
                            <Star size={18} fill={watching ? "currentColor" : "none"} />
                        </button>
                    </div>
                    <p className="text-sm text-muted">
                        {data?.name || (company.error ? "" : data ? "" : "Loading…")}
                        {data?.profile?.industry && <span className="text-faint"> · {data.profile.industry}</span>}
                        {tvSymbol?.includes(":") && <span className="text-faint"> · {tvSymbol.split(":")[0]}</span>}
                    </p>
                    {company.error && <p className="text-sm text-down">{company.error}</p>}
                </div>
                <div className="flex items-end gap-4">
                    {quote && (
                        <div className="num text-right">
                            <div className="text-2xl font-semibold text-fg">{money(quote.price)}</div>
                            <div className={`text-sm ${tone(quote.change)}`}>
                                {money(quote.change, { signed: true })} ({percent(quote.change_percent)}) today
                            </div>
                        </div>
                    )}
                    <Button variant="primary" onClick={ask}>
                        <Sparkles size={14} /> Ask the assistant
                    </Button>
                </div>
            </header>

            <div className="grid gap-3 xl:grid-cols-[1fr_320px]">
                <div className="h-[520px]">
                    <Widget title="Chart" icon={CandlestickChart} padded={false}>
                        <TradingViewWidget
                            widget="advanced-chart"
                            config={{
                                autosize: true,
                                symbol,
                                interval: "D",
                                timezone: "exchange",
                                style: "1",
                                withdateranges: true,
                                hide_side_toolbar: false,
                                allow_symbol_change: false,
                                save_image: false,
                                studies: ["STD;EMA", "STD;RSI"],
                                support_host: "https://www.tradingview.com",
                            }}
                        />
                    </Widget>
                </div>
                <div className="flex flex-col gap-3">
                    <Position symbol={symbol} />
                    <Widget title="Key stats" icon={BarChart3} className="flex-1">
                        {data ? (
                            <div className="space-y-3">
                                <RangeBar low={data.metrics?.["52_week_low"]} high={data.metrics?.["52_week_high"]} price={quote?.price} />
                                <dl className="num divide-y divide-line/60 text-xs">
                                    {STATS.map(([label, read]) => (
                                        <div key={label} className="flex justify-between py-1.5">
                                            <dt className="text-muted">{label}</dt>
                                            <dd className="text-fg">{read(data)}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {[0, 1, 2, 3, 4].map((index) => (
                                    <div key={index} className="h-5 animate-pulse rounded bg-raised" />
                                ))}
                            </div>
                        )}
                    </Widget>
                </div>
            </div>

            <div className="grid gap-3 lg:grid-cols-3">
                <div className="h-[420px]">
                    <Widget title="Technical rating" icon={Activity} padded={false}>
                        {tvSymbol ? (
                            <TradingViewWidget
                                widget="technical-analysis"
                                config={{ symbol: tvSymbol, interval: "1D", width: "100%", height: "100%", showIntervalTabs: true, displayMode: "single" }}
                            />
                        ) : (
                            loadingBox
                        )}
                    </Widget>
                </div>
                <div className="h-[420px]">
                    <Widget title={`News · ${symbol}`} icon={Newspaper} padded={false}>
                        <NewsList symbol={symbol} images={false} />
                    </Widget>
                </div>
                <div className="h-[420px]">
                    <Widget title="Industry peers" icon={Users} padded={false}>
                        {data ? <Peers symbols={data.peers.slice(0, 12)} /> : loadingBox}
                    </Widget>
                </div>
            </div>

            <div className="grid gap-3 lg:grid-cols-2">
                <div className="h-[480px]">
                    <Widget title="Financials" icon={BarChart3} padded={false}>
                        {tvSymbol ? <TradingViewWidget widget="financials" config={{ symbol: tvSymbol, displayMode: "regular", width: "100%", height: "100%" }} /> : loadingBox}
                    </Widget>
                </div>
                <div className="h-[480px]">
                    <Widget title="Company profile" icon={Building2} padded={false}>
                        {tvSymbol ? <TradingViewWidget widget="symbol-profile" config={{ symbol: tvSymbol, width: "100%", height: "100%" }} /> : loadingBox}
                    </Widget>
                </div>
            </div>
        </div>
    );
}
