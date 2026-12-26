import React, { createContext, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getBrokerHoldings, getBrokerStatus, getQuotes, removeBrokerConnection, startBrokerConnection } from "../api.js";

// Set just before the visitor leaves for SnapTrade: how many brokerages were linked then,
// so the dashboard can tell on return whether a new one was added.
const CONNECT_STARTED_KEY = "marketmentor.connectStartedWith";

// Holdings come from two places:
//  - manual: typed in by the visitor, kept in this browser's localStorage
//  - broker: read-only positions synced from one or more brokerages through SnapTrade
// `holdings` is both lists together; every page reads that one list.
//
// When a brokerage syncs, the brokerage is the source of truth: demo holdings are
// dropped, and a manual holding of a ticker the brokerage also reports is removed
// so it isn't counted twice. Manual holdings the brokerage doesn't report are kept
// (they may live at an unconnected brokerage) and listed so the visitor can decide.

const STORAGE_KEY = "marketmentor.manualHoldings";
// Brokerage accounts the visitor switched off; their positions are left out everywhere.
const HIDDEN_ACCOUNTS_KEY = "marketmentor.hiddenAccounts";
// The last brokerage sync and prices, kept in this browser so a refresh shows the
// portfolio at once while the fresh sync runs (SnapTrade takes a few seconds).
const BROKER_CACHE_KEY = "marketmentor.brokerCache";
const QUOTE_CACHE_KEY = "marketmentor.quoteCache";

function loadObject(key) {
    try {
        const value = JSON.parse(localStorage.getItem(key));
        return value && typeof value === "object" ? value : null;
    } catch {
        return null;
    }
}
const QUOTE_REFRESH_MS = 60_000;
// Holdings re-sync on this interval while the tab is visible, and when the visitor
// comes back to the tab after at least STALE_AFTER_MS, so a new trade shows up
// without a manual refresh.
const HOLDINGS_REFRESH_MS = 5 * 60_000;
const STALE_AFTER_MS = 60_000;
const STOCK_KINDS = ["stock", "etf", "adr"];

export const DEMO_HOLDINGS = [
    { symbol: "AAPL", shares: 15, average_cost: 190.0, demo: true },
    { symbol: "NVDA", shares: 40, average_cost: 95.5, demo: true },
    { symbol: "MSFT", shares: 8, average_cost: 410.25, demo: true },
    { symbol: "JPM", shares: 12, average_cost: 205.0, demo: true },
];

// Demo rows saved before the `demo` flag existed are recognised by their exact values.
const isDemoHolding = (holding) =>
    holding.demo ||
    DEMO_HOLDINGS.some(
        (demo) => demo.symbol === holding.symbol && demo.shares === holding.shares && demo.average_cost === holding.average_cost,
    );

export const PortfolioContext = createContext(null);

function loadList(key) {
    try {
        const saved = JSON.parse(localStorage.getItem(key));
        return Array.isArray(saved) ? saved : [];
    } catch {
        return [];
    }
}

export const isStockLike = (holding) => !holding.kind || STOCK_KINDS.includes(holding.kind);

// "PLTR $210 Call" plus "Feb 19, 2027" for options; the ticker for everything else.
export function describeHolding(holding) {
    if (holding.kind === "cash") return { title: "Cash", subtitle: "Uninvested" };
    if (holding.kind !== "option") return { title: holding.symbol, subtitle: null };
    const type = holding.option_type === "PUT" ? "Put" : "Call";
    const strike = Number.isInteger(holding.strike) ? holding.strike : holding.strike?.toFixed(2);
    let subtitle = null;
    if (holding.expiration) {
        const expiry = new Date(`${holding.expiration.slice(0, 10)}T00:00:00`);
        const days = Math.ceil((expiry - new Date()) / 86_400_000);
        subtitle = `Exp ${expiry.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })} · ${days}d left`;
    }
    return { title: `${holding.underlying} $${strike} ${type}`, subtitle };
}

export const PortfolioProvider = ({ children }) => {
    const [manualHoldings, setManualHoldings] = useState(() => loadList(STORAGE_KEY));
    const [hiddenAccounts, setHiddenAccounts] = useState(() => loadList(HIDDEN_ACCOUNTS_KEY));
    const [cached] = useState(() => loadObject(BROKER_CACHE_KEY));
    const [accounts, setAccounts] = useState(() => cached?.accounts || []);
    const [brokerPositions, setBrokerPositions] = useState(() => cached?.positions || []);
    const [connections, setConnections] = useState(() => cached?.connections || []);
    const [broker, setBroker] = useState(() => ({ available: Boolean(cached), registered: Boolean(cached), loading: true, error: null }));
    const [syncedAt, setSyncedAt] = useState(() => cached?.fetchedAt || null);
    const syncInFlight = useRef(null);
    const [syncNotice, setSyncNotice] = useState(null);
    const [quotes, setQuotes] = useState(() => loadObject(QUOTE_CACHE_KEY) || {});
    const manualRef = useRef(manualHoldings);
    manualRef.current = manualHoldings;

    useEffect(() => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(manualHoldings));
    }, [manualHoldings]);

    useEffect(() => {
        localStorage.setItem(HIDDEN_ACCOUNTS_KEY, JSON.stringify(hiddenAccounts));
    }, [hiddenAccounts]);

    const showAllAccounts = useCallback(() => setHiddenAccounts([]), []);
    const toggleAccount = useCallback((accountId) => {
        setHiddenAccounts((previous) =>
            previous.includes(accountId) ? previous.filter((id) => id !== accountId) : [...previous, accountId],
        );
    }, []);

    const reconcileWithBroker = useCallback((positions, { background = false } = {}) => {
        if (positions.length === 0) return;
        const brokerSymbols = new Set(positions.filter(isStockLike).map((position) => position.symbol));
        const current = manualRef.current;
        const demo = current.filter(isDemoHolding);
        const duplicates = current.filter((holding) => !isDemoHolding(holding) && brokerSymbols.has(holding.symbol));
        const kept = current.filter((holding) => !isDemoHolding(holding) && !brokerSymbols.has(holding.symbol));
        if (demo.length || duplicates.length) setManualHoldings(kept);
        // A background re-sync only speaks up when it actually removed something,
        // so a notice the visitor closed doesn't come back every few minutes.
        if (background && !demo.length && !duplicates.length) return;
        setSyncNotice({
            removedDemo: demo.map((holding) => holding.symbol),
            removedDuplicates: duplicates.map((holding) => holding.symbol),
            notInBrokerage: kept.map((holding) => holding.symbol),
        });
    }, []);

    // `background` is the automatic re-sync: it keeps the current numbers on screen
    // and doesn't show an error if one attempt fails (the next one will retry).
    // A second call while a sync is running gets that sync's result instead of
    // starting another (the connect-return flow waits on it for its banner).
    const refreshBroker = useCallback(({ background = false } = {}) => {
        if (syncInFlight.current) return syncInFlight.current;
        syncInFlight.current = runSync(background).finally(() => {
            syncInFlight.current = null;
        });
        return syncInFlight.current;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [reconcileWithBroker]);

    const runSync = async (background) => {
        setBroker((previous) => ({ ...previous, loading: true, error: background ? previous.error : null }));
        try {
            // Both requests at once: the holdings call answers empty for a visitor
            // with no brokerage, so it doesn't have to wait for the status.
            const [status, held] = await Promise.all([getBrokerStatus(), getBrokerHoldings().catch((error) => ({ error }))]);
            let result = { positions: [], connections: [], accounts: [] };
            if (status.available && status.registered) {
                if (held.error) throw held.error;
                result = held;
            }
            if ((result.connections || []).length) {
                localStorage.setItem(
                    BROKER_CACHE_KEY,
                    JSON.stringify({
                        positions: result.positions || [],
                        connections: result.connections,
                        accounts: result.accounts || [],
                        fetchedAt: result.fetched_at || null,
                    }),
                );
            } else {
                localStorage.removeItem(BROKER_CACHE_KEY);
            }
            setBrokerPositions(result.positions || []);
            setConnections(result.connections || []);
            setAccounts(result.accounts || []);
            setSyncedAt(result.fetched_at || new Date().toISOString());
            setBroker({ ...status, loading: false, error: null });
            reconcileWithBroker(result.positions || [], { background });
            return result;
        } catch (error) {
            setBroker((previous) => ({ ...previous, loading: false, error: background ? previous.error : error.message }));
            return null;
        }
    };

    // Opening SnapTrade takes a few seconds (the server registers the visitor first).
    // `connecting` lets every Connect button show that, and repeat clicks are ignored,
    // since each extra request would register another SnapTrade user.
    const [connecting, setConnecting] = useState(false);
    const [connectError, setConnectError] = useState(null);
    const connectInFlight = useRef(false);
    const connectBrokerage = useCallback(async () => {
        if (connectInFlight.current) return;
        connectInFlight.current = true;
        setConnecting(true);
        setConnectError(null);
        try {
            const { url } = await startBrokerConnection();
            sessionStorage.setItem(CONNECT_STARTED_KEY, String(connections.length));
            window.location.assign(url);
        } catch (error) {
            connectInFlight.current = false;
            setConnecting(false);
            setConnectError(error.message);
        }
    }, [connections.length]);

    // Called when SnapTrade sends the visitor back: reload holdings and say what happened.
    const [connectResult, setConnectResult] = useState(null);
    const finishConnect = useCallback(async () => {
        const startedWith = Number(sessionStorage.getItem(CONNECT_STARTED_KEY) ?? 0);
        sessionStorage.removeItem(CONNECT_STARTED_KEY);
        const result = await refreshBroker();
        if (!result) return;
        const linked = (result.connections || []).length > startedWith;
        setConnectResult(linked ? "linked" : "not-linked");
    }, [refreshBroker]);

    useEffect(() => {
        refreshBroker();
    }, [refreshBroker]);

    // Keep holdings current while the page is open (only when a brokerage is linked).
    const linked = broker.registered && connections.length > 0;
    const syncedAtRef = useRef(syncedAt);
    syncedAtRef.current = syncedAt;
    useEffect(() => {
        if (!linked) return undefined;
        const visible = () => document.visibilityState !== "hidden";
        const timer = setInterval(() => visible() && refreshBroker({ background: true }), HOLDINGS_REFRESH_MS);
        const onVisible = () => {
            const age = Date.now() - new Date(syncedAtRef.current || 0).getTime();
            if (visible() && age > STALE_AFTER_MS) refreshBroker({ background: true });
        };
        document.addEventListener("visibilitychange", onVisible);
        return () => {
            clearInterval(timer);
            document.removeEventListener("visibilitychange", onVisible);
        };
    }, [linked, refreshBroker]);

    // The oldest "as of" among the accounts that count: the total is only as fresh
    // as its stalest account.
    const positionsAsOf = useMemo(() => {
        const times = accounts
            .filter((account) => !hiddenAccounts.includes(account.id) && account.as_of)
            .map((account) => new Date(account.as_of).getTime())
            .filter((time) => !Number.isNaN(time));
        return times.length ? new Date(Math.min(...times)) : null;
    }, [accounts, hiddenAccounts]);

    const removeConnection = useCallback(
        async (connectionId) => {
            await removeBrokerConnection(connectionId);
            await refreshBroker();
        },
        [refreshBroker],
    );

    // Stocks first, then options (grouped by underlying), then everything else.
    const holdings = useMemo(() => {
        const rank = (holding) => (isStockLike(holding) ? 0 : holding.kind === "option" ? 1 : 2);
        const tracked = brokerPositions.filter((position) => !hiddenAccounts.includes(position.account_id));
        const combined = [
            ...tracked.map((position) => ({ ...position, source: position.institution || "Brokerage" })),
            ...manualHoldings.map((holding) => ({ ...holding, source: "manual" })),
        ].map((holding) => ({ multiplier: 1, ...holding, label: describeHolding(holding) }));
        return combined
            .map((holding, index) => ({ holding, index }))
            .sort(
                (a, b) =>
                    rank(a.holding) - rank(b.holding) ||
                    (a.holding.kind === "option" && b.holding.kind === "option"
                        ? a.holding.underlying.localeCompare(b.holding.underlying) || a.holding.expiration.localeCompare(b.holding.expiration)
                        : a.index - b.index),
            )
            .map(({ holding }) => holding);
    }, [brokerPositions, manualHoldings, hiddenAccounts]);

    // Stocks are quoted by ticker, options by their OCC contract symbol.
    const quotedSymbols = useMemo(
        () => [
            ...new Set(
                holdings
                    .map((holding) => (holding.kind === "option" ? holding.occ_symbol : isStockLike(holding) ? holding.symbol : null))
                    .filter(Boolean),
            ),
        ],
        [holdings],
    );

    // Tickers for the chart pages: stocks plus the underlying of each option.
    const chartSymbols = useMemo(
        () => [
            ...new Set(
                holdings
                    .map((holding) => (holding.kind === "option" ? holding.underlying : isStockLike(holding) ? holding.symbol : null))
                    .filter(Boolean),
            ),
        ],
        [holdings],
    );

    useEffect(() => {
        if (quotedSymbols.length === 0) return undefined;
        let cancelled = false;
        const load = () =>
            getQuotes(quotedSymbols)
                .then((result) => {
                    if (cancelled) return;
                    setQuotes(result.quotes);
                    localStorage.setItem(QUOTE_CACHE_KEY, JSON.stringify(result.quotes));
                })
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

    const removeManualHoldings = (symbols) => {
        setManualHoldings((previous) => previous.filter((holding) => !symbols.includes(holding.symbol)));
        setSyncNotice((previous) => previous && { ...previous, notInBrokerage: previous.notInBrokerage.filter((s) => !symbols.includes(s)) });
    };

    const value = {
        holdings,
        manualHoldings,
        brokerPositions,
        connections,
        accounts,
        hiddenAccounts,
        toggleAccount,
        showAllAccounts,
        broker,
        syncedAt,
        positionsAsOf,
        quotes,
        chartSymbols,
        syncNotice,
        dismissSyncNotice: () => setSyncNotice(null),
        refreshBroker,
        connectBrokerage,
        connecting,
        connectError,
        finishConnect,
        connectResult,
        dismissConnectResult: () => setConnectResult(null),
        removeConnection,
        addManualHolding,
        sellManualHolding,
        removeManualHoldings,
        loadDemoHoldings: () => setManualHoldings(DEMO_HOLDINGS),
        clearManualHoldings: () => setManualHoldings([]),
    };
    return <PortfolioContext.Provider value={value}>{children}</PortfolioContext.Provider>;
};
