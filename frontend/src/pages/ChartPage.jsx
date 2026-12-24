import React, { useContext, useEffect, useState } from "react";
import NewsWidget from "../components/NewsWidget.jsx";
import { PortfolioContext } from "../components/PortfolioContext.jsx";
import TaChart from "../components/tradingview/TaChart.jsx";
import { getNews } from "../api.js";

const ChartPage = () => {
    const { holdings } = useContext(PortfolioContext);
    const symbols = [...new Set(holdings.map((holding) => holding.symbol))];
    const [symbol, setSymbol] = useState(null);
    const [news, setNews] = useState([]);
    const [error, setError] = useState(null);
    const active = symbol || symbols[0] || "SPY";

    useEffect(() => {
        setError(null);
        getNews(active)
            .then((result) => setNews(result.news))
            .catch((err) => {
                setNews([]);
                setError(err.message);
            });
    }, [active]);

    return (
        <div className="px-6 py-6 space-y-4">
            <div className="flex flex-wrap gap-2">
                {[...symbols, ...(symbols.includes("SPY") ? [] : ["SPY"])].map((ticker) => (
                    <button
                        key={ticker}
                        onClick={() => setSymbol(ticker)}
                        className={`px-3 py-1 rounded-full text-sm border ${ticker === active ? "bg-indigo-600 text-white border-indigo-600" : "border-gray-300 hover:bg-gray-100"}`}
                    >
                        {ticker}
                    </button>
                ))}
            </div>
            <div className="flex flex-col lg:flex-row gap-6">
                <div className="lg:flex-[2] h-[640px]">
                    <TaChart key={active} ticker={active} />
                </div>
                <div className="lg:flex-[1] h-[640px]">
                    <NewsWidget symbol={active} newsItems={news} error={error} />
                </div>
            </div>
        </div>
    );
};

export default ChartPage;
