import { useContext, useMemo } from "react";
import { PortfolioContext } from "../components/PortfolioContext.jsx";

const ASSET_TYPES = { stock: "Stocks", etf: "ETFs", adr: "Stocks", option: "Options", crypto: "Crypto", cash: "Cash" };

// "Robinhood Individual" under a Robinhood source reads as just "Individual".
function shortAccountName(account, source) {
    if (!account || account === source) return null;
    return account.startsWith(`${source} `) ? account.slice(source.length + 1) : account;
}

// Prices every holding and totals the portfolio, so every widget shows the same numbers.
// Options are quoted per share; one contract is `multiplier` shares (usually 100).
export function usePortfolioRows() {
    const { holdings, quotes } = useContext(PortfolioContext);
    return useMemo(() => {
        const rows = holdings.map((holding) => {
            // Uninvested cash: counts toward the total, but has no price, daily move or gain.
            if (holding.kind === "cash") {
                return {
                    ...holding,
                    id: `${holding.source}|${holding.account_id || ""}|cash`,
                    accountName: shortAccountName(holding.account, holding.source),
                    chartSymbol: null,
                    assetType: "Cash",
                    shares: null,
                    average_cost: null,
                    price: null,
                    marketValue: holding.shares,
                    costValue: null,
                    dayChange: null,
                    dayPercent: null,
                    totalGain: null,
                    totalPercent: null,
                };
            }
            const quote = quotes[holding.kind === "option" ? holding.occ_symbol : holding.symbol];
            const price = quote?.price ?? holding.broker_price ?? null;
            const units = holding.shares * (holding.multiplier || 1);
            const marketValue = price != null ? price * units : null;
            const costValue = holding.average_cost != null ? holding.average_cost * units : null;
            const totalGain = marketValue != null && costValue != null ? marketValue - costValue : null;
            return {
                ...holding,
                id: `${holding.source}|${holding.account_id || ""}|${holding.symbol}`,
                accountName: shortAccountName(holding.account, holding.source),
                chartSymbol: holding.kind === "option" ? holding.underlying : holding.symbol,
                assetType: ASSET_TYPES[holding.kind] || (holding.kind ? "Other" : "Stocks"),
                price,
                marketValue,
                costValue,
                dayChange: quote?.change != null ? quote.change * units : null,
                dayPercent: quote?.change_percent ?? null,
                totalGain,
                totalPercent: totalGain != null && costValue ? (totalGain / costValue) * 100 : null,
            };
        });
        const value = rows.reduce((sum, row) => sum + (row.marketValue || 0), 0);
        for (const row of rows) row.weight = value && row.marketValue != null ? (row.marketValue / value) * 100 : null;
        const day = rows.reduce((sum, row) => sum + (row.dayChange || 0), 0);
        const cost = rows.reduce((sum, row) => sum + (row.totalGain != null ? row.costValue : 0), 0);
        const gain = rows.reduce((sum, row) => sum + (row.totalGain || 0), 0);
        return {
            rows,
            totals: {
                value,
                day,
                dayPercent: value - day ? (day / (value - day)) * 100 : null,
                gain,
                gainPercent: cost ? (gain / cost) * 100 : null,
                positions: rows.filter((row) => row.kind !== "cash").length,
                cash: rows.reduce((sum, row) => sum + (row.kind === "cash" ? row.marketValue || 0 : 0), 0),
            },
        };
    }, [holdings, quotes]);
}
