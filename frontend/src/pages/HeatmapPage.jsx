import TradingViewStockHeatmap from "../components/tradingview/StockHeatmap.jsx";
import TradingViewCryptoHeatmap from "../components/tradingview/CryptoHeatmap.jsx";

const HeatmapPage = () => {

    return (
        <>
            <div className="flex flex-col lg:flex-row py-6 px-4 gap-6 max-w-9xl w-full">
                <div className="lg:flex-[1] h-[600px]">
                    <h3 className="text-2xl font-bold text-center text-indigo-600 bg-clip-text">
                        S&P500 Daily Heat Map
                    </h3>
                    <TradingViewStockHeatmap/>
                </div>
                <div className="lg:flex-[1] h-[600px]">
                    <h3 className="text-2xl font-bold text-center text-indigo-600 bg-clip-text">
                        Crypto Daily Heat Map
                    </h3>
                    <TradingViewCryptoHeatmap/>
                </div>
            </div>
        </>
    )
}

export default HeatmapPage;