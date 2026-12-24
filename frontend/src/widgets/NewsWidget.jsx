import React, { useContext } from "react";
import { Newspaper } from "lucide-react";
import NewsList from "../components/NewsList.jsx";
import { PortfolioContext } from "../components/PortfolioContext.jsx";
import { Widget } from "../components/ui/index.jsx";
import { useSettings } from "../settings.jsx";

export default function NewsWidget({ editing, onHide }) {
    const { settings } = useSettings();
    const { chartSymbols } = useContext(PortfolioContext);
    const symbol = settings.focusSymbol || chartSymbols[0] || "SPY";
    return (
        <Widget title={`News · ${symbol}`} icon={Newspaper} editing={editing} onHide={onHide} padded={false}>
            <NewsList symbol={symbol} images={false} />
        </Widget>
    );
}
