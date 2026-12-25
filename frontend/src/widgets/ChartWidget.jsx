import React, { useContext } from "react";
import { CandlestickChart } from "lucide-react";
import TradingViewWidget from "../components/TradingViewWidget.jsx";
import { PortfolioContext } from "../components/PortfolioContext.jsx";
import { Widget } from "../components/ui/index.jsx";
import { useSettings } from "../settings.jsx";

// A full TradingView chart of the focused ticker. Clicking a holding (or a chip
// here) changes the focus, and the news widget follows it too.
export default function ChartWidget({ editing, onHide }) {
    const { settings, update } = useSettings();
    const { chartSymbols } = useContext(PortfolioContext);
    const symbol = settings.focusSymbol || chartSymbols[0] || "SPY";
    const chips = [...new Set([...chartSymbols, ...settings.watchlist])].slice(0, 12);

    const actions = (
        <div className="flex max-w-[28rem] gap-1 overflow-x-auto">
            {chips.map((chip) => (
                <button
                    key={chip}
                    onClick={() => update({ focusSymbol: chip })}
                    className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold ${chip === symbol ? "bg-accent/15 text-accent" : "text-muted hover:bg-raised hover:text-fg"}`}
                >
                    {chip}
                </button>
            ))}
        </div>
    );

    return (
        <Widget title={`Chart · ${symbol}`} icon={CandlestickChart} editing={editing} onHide={onHide} actions={actions} padded={false}>
            <TradingViewWidget
                widget="advanced-chart"
                config={{
                    autosize: true,
                    symbol,
                    interval: "D",
                    timezone: "exchange",
                    style: "1",
                    withdateranges: true,
                    hide_side_toolbar: true,
                    allow_symbol_change: false,
                    save_image: false,
                    studies: ["STD;EMA"],
                    support_host: "https://www.tradingview.com",
                }}
            />
        </Widget>
    );
}
