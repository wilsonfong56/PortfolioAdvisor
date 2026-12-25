"""Market data from Finnhub: quotes, company news, profiles, peers and key metrics.

The Finnhub key stays on the server (the old frontend shipped it to the browser).
The free tier allows 60 calls a minute, so every lookup goes through a small
in-memory cache.
"""
import os
import re
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta

import requests
from flask import Blueprint, jsonify, request

FINNHUB_URL = "https://finnhub.io/api/v1"
SYMBOL_PATTERN = re.compile(r"^[A-Z][A-Z0-9.\-]{0,9}$")
# OCC option symbol without padding, e.g. PLTR270219C00210000 = PLTR 2027-02-19 $210 call
OPTION_PATTERN = re.compile(r"^[A-Z]{1,6}\d{6}[CP]\d{8}$")
YAHOO_CHART_URL = "https://query1.finance.yahoo.com/v8/finance/chart/"
MAX_SYMBOLS_PER_REQUEST = 40

market_routes = Blueprint("market_routes", __name__)

_cache = {}


def finnhub_configured():
    return bool(os.getenv("FINNHUB_API_KEY"))


def clean_symbols(raw_symbols):
    """Upper-case, de-duplicate and validate ticker symbols; drop anything else."""
    symbols = []
    for raw in raw_symbols or []:
        symbol = str(raw).strip().upper()
        if SYMBOL_PATTERN.match(symbol) and symbol not in symbols:
            symbols.append(symbol)
    return symbols[:MAX_SYMBOLS_PER_REQUEST]


def finnhub_get(path, params, cache_seconds):
    """GET a Finnhub endpoint, reusing a cached answer younger than cache_seconds."""
    cache_key = (path, tuple(sorted(params.items())))
    cached = _cache.get(cache_key)
    if cached and time.time() - cached[0] < cache_seconds:
        return cached[1]
    response = requests.get(
        f"{FINNHUB_URL}{path}",
        params={**params, "token": os.getenv("FINNHUB_API_KEY", "")},
        timeout=10,
    )
    response.raise_for_status()
    data = response.json()
    _cache[cache_key] = (time.time(), data)
    return data


def get_quote(symbol):
    data = finnhub_get("/quote", {"symbol": symbol}, cache_seconds=30)
    if not data or not data.get("c"):
        return None  # Finnhub answers 0s for symbols it doesn't know
    return {
        "symbol": symbol,
        "price": data["c"],
        "change": data["d"],
        "change_percent": data["dp"],
        "day_high": data["h"],
        "day_low": data["l"],
        "previous_close": data["pc"],
    }


def clean_option_symbols(raw_symbols):
    symbols = []
    for raw in raw_symbols or []:
        symbol = str(raw).replace(" ", "").strip().upper()
        if OPTION_PATTERN.match(symbol) and symbol not in symbols:
            symbols.append(symbol)
    return symbols[:MAX_SYMBOLS_PER_REQUEST]


def get_option_quote(occ_symbol):
    """Per-share premium and today's change for one option contract.

    Finnhub's free tier has no options, so this reads Yahoo's public chart API:
    with range=1d, chartPreviousClose is the previous session's close.
    """
    cache_key = ("option", occ_symbol)
    cached = _cache.get(cache_key)
    if cached and time.time() - cached[0] < 60:
        return cached[1]
    response = requests.get(
        f"{YAHOO_CHART_URL}{occ_symbol}",
        params={"range": "1d", "interval": "1d"},
        headers={"User-Agent": "Mozilla/5.0"},
        timeout=10,
    )
    response.raise_for_status()
    results = (response.json().get("chart") or {}).get("result") or []
    meta = results[0].get("meta", {}) if results else {}
    price, previous = meta.get("regularMarketPrice"), meta.get("chartPreviousClose")
    quote = None
    if price is not None:
        change = price - previous if previous else None
        quote = {
            "symbol": occ_symbol,
            "price": price,
            "change": change,
            "change_percent": change / previous * 100 if previous and change is not None else None,
            "previous_close": previous,
        }
    _cache[cache_key] = (time.time(), quote)
    return quote


def get_profile(symbol):
    data = finnhub_get("/stock/profile2", {"symbol": symbol}, cache_seconds=86400)
    if not data:
        return None
    return {
        "symbol": symbol,
        "name": data.get("name"),
        "industry": data.get("finnhubIndustry"),
        "exchange": data.get("exchange"),
        "market_cap_millions": data.get("marketCapitalization"),
    }


def get_peers(symbol):
    peers = finnhub_get("/stock/peers", {"symbol": symbol}, cache_seconds=86400) or []
    return [peer for peer in peers if peer != symbol and peer.isalpha()][:8]


def web_url(value):
    """Only plain web links reach the page (no javascript: or data: URLs)."""
    value = str(value or "")
    return value if value.startswith(("https://", "http://")) else None


def get_company_news(symbol, limit=6):
    today = date.today()
    items = finnhub_get(
        "/company-news",
        {"symbol": symbol, "from": (today - timedelta(days=7)).isoformat(), "to": today.isoformat()},
        cache_seconds=600,
    ) or []
    return [
        {
            "headline": item.get("headline"),
            "summary": item.get("summary"),
            "source": item.get("source"),
            "url": web_url(item.get("url")),
            "image": web_url(item.get("image")),
            "published": item.get("datetime"),
        }
        for item in items[:limit]
    ]


def get_key_metrics(symbol):
    """A handful of fundamentals: valuation, growth, margins and 52-week range."""
    metrics = finnhub_get("/stock/metric", {"symbol": symbol, "metric": "all"}, cache_seconds=3600)
    values = (metrics or {}).get("metric") or {}
    wanted = {
        "52_week_high": "52WeekHigh",
        "52_week_low": "52WeekLow",
        "pe_ttm": "peTTM",
        "forward_pe": "forwardPE",
        "revenue_growth_ttm_yoy_percent": "revenueGrowthTTMYoy",
        "eps_growth_ttm_yoy_percent": "epsGrowthTTMYoy",
        "gross_margin_ttm_percent": "grossMarginTTM",
        "net_margin_ttm_percent": "netProfitMarginTTM",
        "beta": "beta",
    }
    return {"symbol": symbol, **{label: values.get(key) for label, key in wanted.items()}}


@market_routes.get("/quotes")
def quotes():
    raw = request.args.get("symbols", "").split(",")
    # Option contracts (OCC symbols) are priced from Yahoo, everything else from Finnhub.
    lookups = [(symbol, get_option_quote) for symbol in clean_option_symbols(raw)]
    lookups += [(symbol, get_quote) for symbol in clean_symbols(raw)]

    def quote_or_none(lookup):
        symbol, fetch = lookup
        try:
            return fetch(symbol)
        except (requests.RequestException, ValueError):
            return None

    with ThreadPoolExecutor(max_workers=8) as pool:
        results = dict(zip([symbol for symbol, _ in lookups], pool.map(quote_or_none, lookups)))
    return jsonify(quotes=results)


@market_routes.get("/news")
def news():
    symbols = clean_symbols([request.args.get("symbol", "")])
    if not symbols:
        return jsonify(error="Pass a ticker symbol, e.g. ?symbol=AAPL"), 400
    try:
        return jsonify(symbol=symbols[0], news=get_company_news(symbols[0], limit=15))
    except requests.RequestException:
        return jsonify(error="News is unavailable right now"), 502


@market_routes.get("/search")
def search():
    """Ticker search for the search box: US-listed stocks and ETFs matching the text."""
    query = request.args.get("q", "").strip()[:40]
    if not query:
        return jsonify(results=[])
    try:
        data = finnhub_get("/search", {"q": query, "exchange": "US"}, cache_seconds=3600)
    except requests.RequestException:
        return jsonify(error="Search is unavailable right now."), 502
    results = []
    for item in data.get("result", []):
        symbol = item.get("symbol", "")
        if SYMBOL_PATTERN.match(symbol) and item.get("type") in ("Common Stock", "ETP", "ADR", "REIT"):
            results.append({"symbol": symbol, "name": item.get("description"), "type": item.get("type")})
        if len(results) == 8:
            break
    return jsonify(results=results)


TRADINGVIEW_SEARCH_URL = "https://symbol-search.tradingview.com/symbol_search/v3/"
US_EXCHANGES = ("NASDAQ", "NYSE", "AMEX", "NYSE ARCA", "CBOE")


def get_tradingview_listing(symbol):
    """The ticker's US listing on TradingView ({"symbol": "NASDAQ:PLTR", "name": ...}).

    TradingView's smaller embed widgets need the exchange prefix, and Finnhub's
    profile is missing for ETFs and names some dual-listed stocks by their home
    exchange (BlackBerry as Toronto), so ask TradingView's own symbol search.
    """
    key = f"tv:{symbol}"
    cached = _cache.get(key)
    if cached and time.time() - cached[0] < 86400:
        return cached[1]
    listing = None
    try:
        response = requests.get(
            TRADINGVIEW_SEARCH_URL,
            params={"text": symbol, "exchange": "", "lang": "en", "domain": "production"},
            headers={"Origin": "https://www.tradingview.com", "Referer": "https://www.tradingview.com/", "User-Agent": "Mozilla/5.0"},
            timeout=6,
        )
        response.raise_for_status()
        for item in response.json().get("symbols", []):
            plain = re.sub(r"</?em>", "", item.get("symbol", ""))
            if plain == symbol and item.get("exchange") in US_EXCHANGES:
                listing = {"symbol": f"{item['exchange']}:{symbol}", "name": re.sub(r"</?em>", "", item.get("description", ""))}
                break
    except (requests.RequestException, ValueError):
        return None  # not cached, so the next visit tries again
    _cache[key] = (time.time(), listing)
    return listing


@market_routes.get("/company")
def company():
    """Everything the Research view shows about one ticker, in one call."""
    symbols = clean_symbols([request.args.get("symbol", "")])
    if not symbols:
        return jsonify(error="Unknown ticker symbol"), 400
    symbol = symbols[0]
    try:
        with ThreadPoolExecutor(max_workers=4) as pool:
            quote, profile, metrics, peers = pool.map(
                lambda fetch: fetch(symbol), [get_quote, get_profile, get_key_metrics, get_peers]
            )
    except requests.RequestException:
        return jsonify(error="Market data is unavailable right now."), 502
    listing = get_tradingview_listing(symbol) or {}
    return jsonify(
        symbol=symbol,
        name=(profile or {}).get("name") or listing.get("name"),
        tradingview_symbol=listing.get("symbol"),
        quote=quote,
        profile=profile,
        metrics=metrics,
        peers=[p for p in peers if p != symbol],
    )


CNN_FEAR_GREED_URL = "https://production.dataviz.cnn.io/index/fearandgreed/graphdata"


@market_routes.get("/sentiment")
def sentiment():
    """CNN's Fear & Greed index (0-100) with last week's, month's and year's readings."""
    cached = _cache.get("fear_greed")
    if cached and time.time() - cached[0] < 900:
        return jsonify(cached[1])
    try:
        response = requests.get(
            CNN_FEAR_GREED_URL,
            headers={
                # CNN's feed refuses requests that don't look like they come from its own page.
                "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
                "Accept": "application/json",
                "Referer": "https://www.cnn.com/",
                "Origin": "https://www.cnn.com",
            },
            timeout=10,
        )
        response.raise_for_status()
        data = response.json()["fear_and_greed"]
    except (requests.RequestException, ValueError, KeyError):
        return jsonify(error="The Fear & Greed index is unavailable right now."), 502
    result = {
        "score": round(data["score"], 1),
        "rating": data["rating"],
        "updated": data.get("timestamp"),
        "previous_close": data.get("previous_close"),
        "week_ago": data.get("previous_1_week"),
        "month_ago": data.get("previous_1_month"),
        "year_ago": data.get("previous_1_year"),
    }
    _cache["fear_greed"] = (time.time(), result)
    return jsonify(result)
