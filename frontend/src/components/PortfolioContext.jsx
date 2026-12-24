import React, { createContext, useCallback, useEffect, useMemo, useState } from "react";
import { getBrokerHoldings, getBrokerStatus, getQuotes } from "../api.js";

// Holdings come from two places:
//  - manual: typed in by the visitor, kept in this browser's localStorage
//  - broker: read-only positions synced from a brokerage through SnapTrade
// `holdings` is both lists together; every page reads that one list.

const STORAGE_KEY = "marketmentor.manualHoldings";
const QUOTE_REFRESH_MS = 60_000;

export const DEMO_HOLDINGS = [
    { symbol: "AAPL", shares: 15, average_cost: 190.0 },
    { symbol: "NVDA", shares: 40, average_cost: 95.5 },
    { symbol: "MSFT", shares: 8, average_cost: 410.25 },
    { symbol: "JPM", shares: 12, average_cost: 205.0 },
];

export const PortfolioContext = createContext(null);

function loadManualHoldings() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
        return Array.isArray(saved) ? saved : [];
    } catch {
        return [];
    }
}

export const PortfolioProvider = ({ children }) => {
    const [manualHoldings, setManualHoldings] = useState(loadManualHoldings);
    const [brokerPositions, setBrokerPositions] = useState([]);
    const [broker, setBroker] = useState({ available: false, registered: false, loading: true, error: null });
    const [quotes, setQuotes] = useState({});

    useEffect(() => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(manualHoldings));
    }, [manualHoldings]);

    const refreshBroker = useCallback(async () => {
        setBroker((previous) => ({ ...previous, loading: true, error: null }));
        try {
            const status = await getBrokerStatus();
            let positions = [];
            if (status.available && status.registered) {
                positions = (await getBrokerHoldings()).positions;
            }
            setBrokerPositions(positions);
            setBroker({ ...status, loading: false, error: null });
        } catch (error) {
            setBroker((previous) => ({ ...previous, loading: false, error: error.message }));
        }
    }, []);

    useEffect(() => {
        refreshBroker();
    }, [refreshBroker]);

    const holdings = useMemo(
        () => [
            ...brokerPositions.map((position) => ({ ...position, source: position.institution || "Brokerage" })),
            ...manualHoldings.map((holding) => ({ ...holding, source: "manual" })),
        ],
        [brokerPositions, manualHoldings],
    );

    // Only stock-like positions get quotes; option symbols aren't plain tickers.
    const quotedSymbols = useMemo(
        () => [...new Set(holdings.filter((h) => !h.kind || ["stock", "etf", "adr"].includes(h.kind)).map((h) => h.symbol))],
        [holdings],
    );

    useEffect(() => {
        if (quotedSymbols.length === 0) return undefined;
        let cancelled = false;
        const load = () =>
            getQuotes(quotedSymbols)
                .then((result) => !cancelled && setQuotes(result.quotes))
                .catch(() => {});
        load();
        const timer = setInterval(load, QUOTE_REFRESH_MS);
        return () => {
            cancelled = true;
            clearInterval(timer);
        };
    }, [quotedSymbols]);

    const addManualHolding = (symbol, shares, price) => {
        setManualHoldings((previous) => {
            const existing = previous.find((holding) => holding.symbol === symbol);
            if (!existing) return [...previous, { symbol, shares, average_cost: price }];
            const totalShares = existing.shares + shares;
            const averageCost = (existing.shares * existing.average_cost + shares * price) / totalShares;
            return previous.map((holding) =>
                holding.symbol === symbol ? { symbol, shares: totalShares, average_cost: averageCost } : holding,
            );
        });
    };

    const sellManualHolding = (symbol, shares) => {
        setManualHoldings((previous) =>
            previous
                .map((holding) => (holding.symbol === symbol ? { ...holding, shares: holding.shares - shares } : holding))
                .filter((holding) => holding.shares > 1e-9),
        );
    };

    const value = {
        holdings,
        manualHoldings,
        brokerPositions,
        broker,
        quotes,
        refreshBroker,
        addManualHolding,
        sellManualHolding,
        loadDemoHoldings: () => setManualHoldings(DEMO_HOLDINGS),
        clearManualHoldings: () => setManualHoldings([]),
    };
    return <PortfolioContext.Provider value={value}>{children}</PortfolioContext.Provider>;
};
