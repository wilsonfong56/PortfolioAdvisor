import React, { useEffect, useRef } from "react";
import { createChart, CrosshairMode, LineStyle } from "lightweight-charts";

// The daily candles with the moving averages and the levels the bull/bear cases
// talk about drawn on top. Colors come from the page's CSS variables, so the
// chart follows light/dark mode and the user's gain colors.
export const AVERAGES = [
    { key: "ema8", label: "8-day", color: "#1E88C8" },
    { key: "ema21", label: "21-day", color: "#E08A1E" },
    { key: "sma50", label: "50-day", color: "#8A5CC2" },
    { key: "sma200", label: "200-day", color: "#7A8394" },
];

function cssColor(name, alpha = 1) {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value ? `rgba(${value.split(/\s+/).join(", ")}, ${alpha})` : undefined;
}

export default function SetupChart({ data, shown, theme }) {
    const box = useRef(null);

    useEffect(() => {
        if (!box.current || !data) return undefined;
        const up = cssColor("--up");
        const down = cssColor("--down");
        const chart = createChart(box.current, {
            autoSize: true,
            layout: { background: { color: "transparent" }, textColor: cssColor("--muted"), fontFamily: "'Source Sans 3', system-ui, sans-serif", fontSize: 12, attributionLogo: true },
            grid: { vertLines: { visible: false }, horzLines: { color: cssColor("--line", 0.7) } },
            rightPriceScale: { borderVisible: false },
            timeScale: { borderVisible: false, rightOffset: 4 },
            crosshair: { mode: CrosshairMode.Normal },
        });
        const candles = chart.addCandlestickSeries({ upColor: up, downColor: down, wickUpColor: up, wickDownColor: down, borderVisible: false, priceLineVisible: false });
        candles.setData(data.bars);
        for (const average of AVERAGES) {
            if (!shown[average.key] || !data.lines[average.key]?.length) continue;
            const line = chart.addLineSeries({ color: average.color, lineWidth: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
            line.setData(data.lines[average.key]);
        }
        const styles = {
            support: { color: up, lineStyle: LineStyle.Dashed },
            resistance: { color: down, lineStyle: LineStyle.Dashed },
            high: { color: cssColor("--muted"), lineStyle: LineStyle.Dotted },
            setup: { color: cssColor("--brass"), lineStyle: LineStyle.Solid },
        };
        for (const level of data.levels) {
            if (!shown.levels) break;
            candles.createPriceLine({ price: level.price, lineWidth: 1, axisLabelVisible: true, title: level.label, ...styles[level.kind] });
        }
        // Open on the last six months; the full year is a scroll away.
        const from = data.bars[Math.max(0, data.bars.length - 126)]?.time;
        if (from) chart.timeScale().setVisibleRange({ from, to: data.bars[data.bars.length - 1].time });
        return () => chart.remove();
    }, [data, shown, theme]);

    return <div ref={box} className="h-full w-full" role="img" aria-label={data ? `${data.symbol} daily chart with moving averages and key levels` : "Chart"} />;
}
