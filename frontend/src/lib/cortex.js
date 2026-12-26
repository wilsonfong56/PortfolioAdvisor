// Cortex Lite (https://github.com/wilsonfong56/cortex-lite) publishes its daily
// screener results as static JSON on GitHub Pages, open to any site (CORS *).
// MarketMentor only downloads those files; nothing about the user is sent.
export const CORTEX_URL = "https://wilsonfong56.github.io/cortex-lite/";
const DATA_URL = `${CORTEX_URL}data/`;
const UNIVERSES = ["spy", "qqq"]; // S&P 500 and Nasdaq 100
const REFETCH_MS = 30 * 60_000; // the files change once a day, after the close

// Chart setups (with a direction) and the plainer lists Cortex keeps. Names and
// descriptions follow Cortex Lite's own site/shared.js.
export const SETUPS = {
    deep_base_flag: { name: "Deep Base Flag", what: "A deep decline, a base, a big reversal day, then a tight flag into the 8/21 EMAs." },
    ema_flip: { name: "EMA Flip", what: "The 8-day average just crossed the 21-day after a real trend the other way; first pullback to them." },
    wedge_pop: { name: "Wedge Pop", what: "Stretched far below the 20-day average, snapped back, coiled, and popped over the coil high." },
    base_breakout: { name: "Base Breakout", what: "Weekly close through the top of a long base." },
    green_line_breakout: { name: "Green Line Breakout", what: "Closed above its all-time-high line after a long consolidation." },
    high_tight_flag: { name: "High Tight Flag", what: "Doubled fast, then a shallow flag near the high." },
    episodic_pivot: { name: "Episodic Pivot", what: "A big gap on heavy volume that is holding its gains." },
    five_day_gainers: { name: "5-Day Gainer", what: "Up 25% or more in five sessions." },
    volume_accumulation: { name: "Volume Accumulation", what: "Months in a row of up-volume beating down-volume." },
};
export const LISTS = {
    intraday_momentum: "Above prior high",
    strength_1mo: "Top 7% this month",
    strength_3mo: "Top 7% over 3 months",
    strength_6mo: "Top 7% over 6 months",
    strength_1yr: "Top 7% over 1 year",
    strength_18mo: "Top 7% over 18 months",
    strength_2yr: "Top 7% over 2 years",
};

let cache = null; // { at, promise }

async function getJSON(name) {
    const response = await fetch(`${DATA_URL}${name}`);
    if (!response.ok) throw new Error(`Cortex ${name}: HTTP ${response.status}`);
    return response.json();
}

// { asOf: Date, covered: Set of tickers Cortex screens, byTicker: Map ticker ->
//   { setups: [{ key, name, what, bullish }], lists: [label] } }
async function load() {
    const files = await Promise.all(UNIVERSES.flatMap((u) => [getJSON(`screener_${u}.json`), getJSON(`table_${u}.json`)]));
    const covered = new Set();
    const byTicker = new Map();
    let asOf = null;
    const entry = (ticker) => {
        if (!byTicker.has(ticker)) byTicker.set(ticker, { setups: [], lists: [] });
        return byTicker.get(ticker);
    };
    for (let index = 0; index < files.length; index += 2) {
        const [screener, table] = [files[index], files[index + 1]];
        for (const row of table.rows || []) covered.add(row.ticker);
        const stamp = new Date(screener.timestamp);
        if (!Number.isNaN(stamp.getTime()) && (!asOf || stamp < asOf)) asOf = stamp;
        for (const [key, block] of Object.entries(screener.data || {})) {
            for (const result of block.results || []) {
                if (result.signal && result.signal !== "triggered") continue;
                const item = entry(result.ticker);
                if (SETUPS[key] && !item.setups.some((setup) => setup.key === key)) {
                    item.setups.push({ key, ...SETUPS[key], bullish: result.type !== "bearish" });
                } else if (LISTS[key] && !item.lists.includes(LISTS[key])) {
                    item.lists.push(LISTS[key]);
                }
            }
        }
    }
    const order = Object.values(LISTS);
    for (const item of byTicker.values()) item.lists.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    return { asOf, covered, byTicker };
}

export function loadCortex() {
    if (!cache || Date.now() - cache.at > REFETCH_MS) {
        const promise = load();
        cache = { at: Date.now(), promise };
        promise.catch(() => {
            cache = null; // try again next time instead of keeping the failure
        });
    }
    return cache.promise;
}
