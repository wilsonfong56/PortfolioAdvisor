import React, { memo, useEffect, useRef } from "react";
import { useSettings } from "../settings.jsx";

// Embeds any TradingView widget (https://www.tradingview.com/widget-docs/).
// `widget` is the embed script name, e.g. "advanced-chart" or "stock-heatmap";
// `config` is that widget's options. Theme and a transparent background are added
// here so every widget matches MarketMentor's theme, and the widget is rebuilt
// whenever its options or the theme change.
function TradingViewWidget({ widget, config, className = "" }) {
    const container = useRef(null);
    const { settings } = useSettings();
    const theme = settings.theme;
    const configKey = JSON.stringify(config);

    useEffect(() => {
        const element = container.current;
        if (!element) return undefined;
        element.innerHTML = '<div class="tradingview-widget-container__widget"></div>';
        const script = document.createElement("script");
        script.src = `https://s3.tradingview.com/external-embedding/embed-widget-${widget}.js`;
        script.type = "text/javascript";
        script.async = true;
        const surface = theme === "dark" ? "#11141a" : "#ffffff";
        script.innerHTML = JSON.stringify({
            locale: "en",
            colorTheme: theme,
            theme, // the advanced chart reads "theme" instead of "colorTheme"
            isTransparent: true,
            backgroundColor: surface,
            gridColor: theme === "dark" ? "rgba(255, 255, 255, 0.04)" : "rgba(0, 0, 0, 0.05)",
            ...JSON.parse(configKey),
        });
        element.appendChild(script);
        return () => {
            element.innerHTML = "";
        };
    }, [widget, configKey, theme]);

    return <div ref={container} className={`tradingview-widget-container ${className}`} />;
}

export default memo(TradingViewWidget);
