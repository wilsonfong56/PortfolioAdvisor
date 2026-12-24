import React, { useState } from "react";
import { Flame, Gauge, LayoutGrid, Newspaper } from "lucide-react";
import FearGreedGauge from "../components/FearGreedGauge.jsx";
import IndexTiles from "../components/IndexTiles.jsx";
import TradingViewWidget from "../components/TradingViewWidget.jsx";
import { Segmented, Widget } from "../components/ui/index.jsx";

const MAPS = {
    SPX500: { label: "S&P 500" },
    NASDAQ100: { label: "Nasdaq 100" },
    AllUSA: { label: "All US" },
    crypto: { label: "Crypto" },
};

// The whole market at a glance: indices, sentiment, a heat map, the day's lists and headlines.
export default function MarketsPage() {
    const [map, setMap] = useState("SPX500");
    const [colorBy, setColorBy] = useState("change");

    const heatmap =
        map === "crypto" ? (
            <TradingViewWidget
                key="crypto"
                widget="crypto-coins-heatmap"
                config={{ dataSource: "Crypto", blockSize: "market_cap_calc", blockColor: "change", hasTopBar: false, isZoomEnabled: true, hasSymbolTooltip: true, width: "100%", height: "100%" }}
            />
        ) : (
            <TradingViewWidget
                key={map}
                widget="stock-heatmap"
                config={{
                    dataSource: map,
                    exchanges: [],
                    grouping: "sector",
                    blockSize: "market_cap_basic",
                    blockColor: colorBy,
                    hasTopBar: false,
                    isDataSetEnabled: false,
                    isZoomEnabled: true,
                    hasSymbolTooltip: true,
                    isMonoSize: false,
                    width: "100%",
                    height: "100%",
                }}
            />
        );

    return (
        <div className="mx-auto max-w-[1600px] space-y-3 px-3 pb-8 pt-3">
            <div className="px-1">
                <h1 className="text-base font-semibold tracking-tight">Markets</h1>
                <p className="text-2xs text-muted">Click an index for its chart and stats.</p>
            </div>
            <IndexTiles />
            <div className="grid gap-3 xl:grid-cols-[1fr_400px]">
                <div className="h-[600px]">
                    <Widget
                        title="Heat map"
                        icon={LayoutGrid}
                        padded={false}
                        actions={
                            <div className="flex gap-2">
                                {map !== "crypto" && (
                                    <Segmented
                                        size="sm"
                                        value={colorBy}
                                        onChange={setColorBy}
                                        options={[
                                            { value: "change", label: "Today" },
                                            { value: "Perf.W", label: "Week" },
                                            { value: "Perf.1M", label: "Month" },
                                            { value: "Perf.YTD", label: "YTD" },
                                        ]}
                                    />
                                )}
                                <Segmented size="sm" value={map} onChange={setMap} options={Object.entries(MAPS).map(([value, { label }]) => ({ value, label }))} />
                            </div>
                        }
                    >
                        {heatmap}
                    </Widget>
                </div>
                <div className="flex flex-col gap-3">
                    <div className="h-[270px]">
                        <Widget title="Fear & Greed" icon={Gauge}>
                            <FearGreedGauge />
                        </Widget>
                    </div>
                    <div className="min-h-0 flex-1">
                        <Widget title="Top movers" icon={Flame} padded={false}>
                            <TradingViewWidget
                                widget="hotlists"
                                config={{ exchange: "US", dateRange: "1D", showChart: false, showSymbolLogo: true, showFloatingTooltip: false, width: "100%", height: "100%" }}
                            />
                        </Widget>
                    </div>
                </div>
            </div>
            <div className="h-[460px]">
                <Widget title="Market headlines" icon={Newspaper} padded={false}>
                    <TradingViewWidget widget="timeline" config={{ feedMode: "market", market: "stock", displayMode: "regular", width: "100%", height: "100%" }} />
                </Widget>
            </div>
        </div>
    );
}
