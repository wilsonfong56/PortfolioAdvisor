import React, { useContext } from "react";
import { Link } from "react-router-dom";
import { PortfolioContext } from "../components/PortfolioContext.jsx";
import CompanyProfile from "../components/tradingview/CompanyProfile.jsx";
import SimpleChart from "../components/tradingview/SimpleChart.jsx";
import StockTrend from "../components/tradingview/StockTrend.jsx";

const ChartsPage = () => {
    const { holdings } = useContext(PortfolioContext);
    const symbols = [...new Set(holdings.filter((h) => !h.kind || ["stock", "etf", "adr"].includes(h.kind)).map((h) => h.symbol))];

    if (symbols.length === 0) {
        return (
            <p className="text-center text-gray-500 pt-16">
                Add holdings on the <Link to="/app" className="text-indigo-600 underline">Portfolio</Link> page to see them summarised here.
            </p>
        );
    }
    return (
        <div className="px-6 py-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
            {symbols.map((symbol) => (
                <div key={symbol} className="h-[800px] bg-white rounded-lg shadow-md p-2">
                    <div className="h-[350px]">
                        <SimpleChart ticker={symbol} />
                    </div>
                    <div className="flex gap-4 h-[calc(100%-350px)]">
                        <div className="w-1/2">
                            <CompanyProfile ticker={symbol} />
                        </div>
                        <div className="w-1/2">
                            <StockTrend ticker={symbol} />
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
};

export default ChartsPage;
