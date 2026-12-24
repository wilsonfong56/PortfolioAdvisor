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
            "url": item.get("url"),
            "image": item.get("image"),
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
    symbols = clean_symbols(request.args.get("symbols", "").split(","))

    def quote_or_none(symbol):
        try:
            return get_quote(symbol)
        except requests.RequestException:
            return None

    with ThreadPoolExecutor(max_workers=8) as pool:
        results = dict(zip(symbols, pool.map(quote_or_none, symbols)))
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


@market_routes.post("/recommendations")
def recommendations():
    """Group each holding with its industry peers, one group per industry."""
    symbols = clean_symbols((request.get_json(silent=True) or {}).get("symbols"))
    groups = {}
    for symbol in symbols:
        try:
            profile = get_profile(symbol) or {}
            peers = get_peers(symbol)
        except requests.RequestException:
            continue
        industry = profile.get("industry") or "Other"
        group = groups.setdefault(industry, [])
        for ticker in [symbol, *peers]:
            if ticker not in group:
                group.append(ticker)
    return jsonify(recommendations=[{"title": title, "symbols": members} for title, members in groups.items()])
