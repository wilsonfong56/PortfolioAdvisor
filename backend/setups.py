"""The Setups page: per stock, a chart with levels drawn on it and a bull and a bear
case for the short, medium and long term.

Every number is computed here from daily bars (Yahoo's chart API). The model only
turns those facts into plain sentences, and any sentence that quotes a number not
in the facts is thrown out in favour of a fixed sentence written by code.

Routes (under /api):
  GET /setups/chart?symbol=X    bars, averages, drawn levels and per-horizon facts
  GET /setups/explain?symbol=X  bull/bear text for short, medium and long term
"""
import json
import os
import re
import time
from datetime import date, datetime, timezone

import requests
from flask import Blueprint, jsonify, request

from .chat import DEFAULT_BASE_URL, DEFAULT_MODEL, chat_configured, llm_api_key

setups_routes = Blueprint("setups_routes", __name__)

YAHOO_CHART_URL = "https://query1.finance.yahoo.com/v8/finance/chart/"
CORTEX_DATA_URL = "https://wilsonfong56.github.io/cortex-lite/data/"
SYMBOL_PATTERN = re.compile(r"^[A-Z][A-Z0-9.\-]{0,9}$")
CHART_BARS = 260  # about a year of daily bars on the chart
CACHE_SECONDS = 15 * 60

_cache = {}

SETUP_NAMES = {
    "deep_base_flag": "Deep Base Flag",
    "ema_flip": "EMA Flip",
    "wedge_pop": "Wedge Pop",
    "base_breakout": "Base Breakout",
    "green_line_breakout": "Green Line Breakout",
    "high_tight_flag": "High Tight Flag",
    "episodic_pivot": "Episodic Pivot",
    "five_day_gainers": "5-Day Gainer",
    "volume_accumulation": "Volume Accumulation",
}


def cached(key, seconds, fetch):
    hit = _cache.get(key)
    if hit and time.time() - hit[0] < seconds:
        return hit[1]
    value = fetch()
    _cache[key] = (time.time(), value)
    return value


def clean_symbol(raw):
    symbol = str(raw or "").strip().upper()
    return symbol if SYMBOL_PATTERN.match(symbol) else None


# ---------------------------------------------------------------- data


def fetch_bars(symbol):
    """About two years of daily bars: [{date, open, high, low, close, volume}]."""
    response = requests.get(
        f"{YAHOO_CHART_URL}{symbol}",
        # Yahoo answers 429 to full browser user agents; the short one works.
        params={"range": "2y", "interval": "1d"},
        headers={"User-Agent": "Mozilla/5.0"},
        timeout=10,
    )
    response.raise_for_status()
    result = (response.json().get("chart", {}).get("result") or [None])[0]
    if not result or (result.get("meta", {}).get("symbol") or "").upper() != symbol:
        raise ValueError(f"No chart data for {symbol}")
    if result["meta"].get("dataGranularity") != "1d":
        raise ValueError(f"Yahoo sent {result['meta'].get('dataGranularity')} bars for {symbol}")
    quote = result["indicators"]["quote"][0]
    bars = []
    for index, stamp in enumerate(result.get("timestamp") or []):
        values = [quote[key][index] for key in ("open", "high", "low", "close")]
        if any(value is None for value in values):
            continue  # Yahoo leaves today's row empty for a while after the close
        bars.append(
            {
                "date": datetime.fromtimestamp(stamp, timezone.utc).date().isoformat(),
                "open": values[0],
                "high": values[1],
                "low": values[2],
                "close": values[3],
                "volume": quote["volume"][index] or 0,
            }
        )
    if len(bars) < 30:
        raise ValueError(f"Not enough history for {symbol}")
    return bars


def cortex_setups(symbol):
    """Today's Cortex Lite setups for this stock, with their levels."""

    def load():
        hits = {}
        for universe in ("spy", "qqq"):
            try:
                data = requests.get(f"{CORTEX_DATA_URL}screener_{universe}.json", timeout=8).json()
            except (requests.RequestException, ValueError):
                continue
            for key, block in (data.get("data") or {}).items():
                if key not in SETUP_NAMES:
                    continue
                for row in block.get("results") or []:
                    if row.get("signal", "triggered") != "triggered":
                        continue
                    hits.setdefault(row["ticker"], {})[key] = row
        return hits

    rows = cached(("cortex",), 30 * 60, load).get(symbol, {})
    setups = []
    for key, row in rows.items():
        levels = {name: row[name] for name in ("level", "flag_high", "flag_low", "base_low") if isinstance(row.get(name), (int, float))}
        setups.append({"key": key, "name": SETUP_NAMES[key], "bullish": row.get("type") != "bearish", "levels": levels})
    return setups


# ---------------------------------------------------------------- math


def ema(values, span):
    k = 2 / (span + 1)
    out, current = [], None
    for value in values:
        current = value if current is None else value * k + current * (1 - k)
        out.append(current)
    return out


def sma(values, span):
    out, running = [], 0.0
    for index, value in enumerate(values):
        running += value
        if index >= span:
            running -= values[index - span]
        out.append(running / span if index >= span - 1 else None)
    return out


def pct(a, b):
    return (a / b - 1) * 100 if a is not None and b else None


def swing_levels(bars, lookback, price, width=3):
    """Nearest swing low under the price and swing high over it in the last `lookback` bars."""
    window = bars[-lookback:]
    lows, highs = [], []
    for index in range(width, len(window) - width):
        neighbours = window[index - width : index + width + 1]
        if window[index]["low"] == min(bar["low"] for bar in neighbours):
            lows.append(window[index]["low"])
        if window[index]["high"] == max(bar["high"] for bar in neighbours):
            highs.append(window[index]["high"])
    support = max((low for low in lows if low < price), default=None)
    resistance = min((high for high in highs if high > price), default=None)
    return support, resistance


def lean(score):
    return "bullish" if score >= 2 else "bearish" if score <= -2 else "mixed"


def r2(value):
    return None if value is None else round(value, 2)


def r1(value):
    return None if value is None else round(value, 1)


def analyse(symbol):
    bars = fetch_bars(symbol)
    closes = [bar["close"] for bar in bars]
    price = closes[-1]
    ema8, ema21 = ema(closes, 8), ema(closes, 21)
    sma50, sma200 = sma(closes, 50), sma(closes, 200)
    year = bars[-252:]
    high52, low52 = max(bar["high"] for bar in year), min(bar["low"] for bar in year)

    def ago(series, n):
        return series[-1 - n] if len(series) > n and series[-1 - n] is not None else None

    def ret(n):
        return pct(price, closes[-1 - n]) if len(closes) > n else None

    support, resistance = swing_levels(bars, 60, price, width=2)
    range_bars = bars[-60:]
    range_high, range_low = max(bar["high"] for bar in range_bars), min(bar["low"] for bar in range_bars)

    short = {
        "price": r2(price),
        "ema8": r2(ema8[-1]),
        "ema21": r2(ema21[-1]),
        "pct_from_ema8": r1(pct(price, ema8[-1])),
        "price_vs_8day_average": "above" if price >= ema8[-1] else "below",
        "price_vs_21day_average": "above" if price >= ema21[-1] else "below",
        "ema8_above_ema21": ema8[-1] > ema21[-1],
        "return_5d_pct": r1(ret(5)),
        "support": r2(support),
        "resistance": r2(resistance),
    }
    short_score = (1 if price > ema8[-1] else -1) + (1 if price > ema21[-1] else -1) + (1 if ema8[-1] > ema21[-1] else -1)

    medium = {
        "price": r2(price),
        "sma50": r2(sma50[-1]),
        "pct_from_sma50": r1(pct(price, sma50[-1])),
        "price_vs_50day_average": None if sma50[-1] is None else "above" if price >= sma50[-1] else "below",
        "sma50_rising": None if ago(sma50, 20) is None or sma50[-1] is None else sma50[-1] > ago(sma50, 20),
        "return_3m_pct": r1(ret(63)),
        "return_6m_pct": r1(ret(126)),
        "range_3m_high": r2(range_high),
        "range_3m_low": r2(range_low),
    }
    medium_score = 0
    if sma50[-1] is not None:
        medium_score += 1 if price > sma50[-1] else -1
    if medium["sma50_rising"] is not None:
        medium_score += 1 if medium["sma50_rising"] else -1
    if medium["return_3m_pct"] is not None:
        medium_score += 1 if medium["return_3m_pct"] > 0 else -1

    long_ = {
        "price": r2(price),
        "sma200": r2(sma200[-1]),
        "pct_from_sma200": r1(pct(price, sma200[-1])),
        "price_vs_200day_average": None if sma200[-1] is None else "above" if price >= sma200[-1] else "below",
        "sma200_rising": None if ago(sma200, 20) is None or sma200[-1] is None else sma200[-1] > ago(sma200, 20),
        "high_52w": r2(high52),
        "low_52w": r2(low52),
        "pct_off_52w_high": r1(pct(price, high52)),
        "return_1y_pct": r1(ret(252)),
    }
    long_score = 0
    if sma200[-1] is not None:
        long_score += 1 if price > sma200[-1] else -1
    if long_["sma200_rising"] is not None:
        long_score += 1 if long_["sma200_rising"] else -1
    if long_["pct_off_52w_high"] is not None:
        long_score += 1 if long_["pct_off_52w_high"] > -15 else -1

    setups = cortex_setups(symbol)
    levels = []  # horizontal lines drawn on the chart
    if support is not None:
        levels.append({"price": r2(support), "label": "Support", "kind": "support"})
    if resistance is not None:
        levels.append({"price": r2(resistance), "label": "Resistance", "kind": "resistance"})
    levels.append({"price": r2(high52), "label": "52-week high", "kind": "high"})
    for setup in setups:
        for name, value in setup["levels"].items():
            label = {"level": "trigger", "flag_high": "flag high", "flag_low": "flag low", "base_low": "base low"}[name]
            levels.append({"price": r2(value), "label": f"{setup['name']} {label}", "kind": "setup"})

    shown = bars[-CHART_BARS:]
    offset = len(bars) - len(shown)

    def series(values):
        return [{"time": bar["date"], "value": r2(values[offset + i])} for i, bar in enumerate(shown) if values[offset + i] is not None]

    return {
        "symbol": symbol,
        "as_of": bars[-1]["date"],
        "price": r2(price),
        "change_pct": r1(pct(price, closes[-2])) if len(closes) > 1 else None,
        "bars": [{"time": bar["date"], "open": r2(bar["open"]), "high": r2(bar["high"]), "low": r2(bar["low"]), "close": r2(bar["close"])} for bar in shown],
        "lines": {"ema8": series(ema8), "ema21": series(ema21), "sma50": series(sma50), "sma200": series(sma200)},
        "levels": levels,
        "setups": [{"key": s["key"], "name": s["name"], "bullish": s["bullish"]} for s in setups],
        "horizons": {
            "short": {"lean": lean(short_score), "facts": short},
            "medium": {"lean": lean(medium_score), "facts": medium},
            "long": {"lean": lean(long_score), "facts": long_},
        },
    }


def chart_data(symbol):
    return cached(("chart", symbol), CACHE_SECONDS, lambda: analyse(symbol))


# ---------------------------------------------------------------- text


def money(value):
    return f"${value:,.2f}"


def template_cases(data):
    """Fixed sentences from the facts: the fallback when the model can't be used."""
    s, m, l = (data["horizons"][h]["facts"] for h in ("short", "medium", "long"))
    out = {}
    out["short"] = {
        "bull": f"Holding {'above' if s['pct_from_ema8'] >= 0 else 'below'} its 8-day average ({money(s['ema8'])})"
        + (f"; support from a recent low at {money(s['support'])}." if s["support"] else "."),
        "bear": (f"Has to clear the recent high at {money(s['resistance'])}" if s["resistance"] else "Sits at its recent highs, with nothing overhead to measure from")
        + f"; a close under the 21-day average ({money(s['ema21'])}) would weaken the short-term trend.",
    }
    if m["sma50"] is not None:
        out["medium"] = {
            "bull": f"{'Above' if m['pct_from_sma50'] >= 0 else 'Below'} its 50-day average ({money(m['sma50'])}), "
            + (f"{m['return_3m_pct']:+.1f}% over 3 months." if m["return_3m_pct"] is not None else "with under 3 months of history."),
            "bear": f"The 3-month range runs {money(m['range_3m_low'])} to {money(m['range_3m_high'])}; losing the 50-day average would put the low in play.",
        }
    else:
        out["medium"] = {"bull": "Not enough history for a 50-day average yet.", "bear": "Not enough history for a 50-day average yet."}
    if l["sma200"] is not None:
        out["long"] = {
            "bull": f"{'Above' if l['pct_from_sma200'] >= 0 else 'Below'} its 200-day average ({money(l['sma200'])}) and {abs(l['pct_off_52w_high']):.1f}% off its 52-week high of {money(l['high_52w'])}.",
            "bear": f"The 52-week low is {money(l['low_52w'])}; a break of the 200-day average would turn the yearly trend down.",
        }
    else:
        out["long"] = {"bull": "Not enough history for a 200-day average yet.", "bear": "Not enough history for a 200-day average yet."}
    return out


NUMBER = re.compile(r"\d[\d,]*(?:\.\d+)?")


def allowed_numbers(facts):
    """Every number the model may quote, in the forms it might write them."""
    allowed = set()
    for horizon in facts.values():
        for value in horizon.values():
            if isinstance(value, (bool, str)) or value is None:
                continue
            for form in (f"{abs(value):,.2f}", f"{abs(value):.2f}", f"{abs(value):,.1f}", f"{abs(value):.1f}", f"{abs(value):,.0f}", f"{abs(value):.0f}"):
                allowed.add(form.replace(",", ""))
    for word in ("8", "21", "50", "200", "52", "3", "6", "1", "5"):  # averages and periods named in labels
        allowed.add(word)
    return allowed


SIDE_CLAIM = re.compile(r"\b(above|below|under|over)\s+(?:its\s+|the\s+)?(?:rising\s+|falling\s+|flat\s+)?(8|21|50|200)[-\u2011 ]day", re.I)


def sides_check(text, facts):
    """Reject "above the 50-day average" when the price is below it, and the reverse.
    Conditional wording ("a close below the 21-day") is a risk, not a claim, so skip it."""
    merged = {k: v for horizon in facts.values() for k, v in horizon.items()}
    for match in SIDE_CLAIM.finditer(text):
        before = text[: match.start()].lower()
        if re.search(r"(close|break|drop|fall|slip|move|loss|losing|lose|dip|back|return|reclaim)\w*\s*$", before):
            continue
        said = "above" if match.group(1).lower() in ("above", "over") else "below"
        actual = merged.get(f"price_vs_{match.group(2)}day_average")
        if actual and said != actual:
            return False
    return True


LEVEL_CLAIM = re.compile(
    r"(8|21|50|200)[-\u2011 ]day average[^$\d;]{0,25}?\$?(\d[\d,]*\.\d+|\d{2,}[\d,]*)(?!\s*%)"
    r"|(52[-\u2011 ]week (?:high|low))[^$\d;]{0,25}?\$?(\d[\d,]*\.\d+|\d{2,}[\d,]*)(?!\s*%)",
    re.I,
)
LEVEL_KEYS = {"8": "ema8", "21": "ema21", "50": "sma50", "200": "sma200", "52-week high": "high_52w", "52-week low": "low_52w"}


def levels_check(text, facts):
    """A dollar figure written next to a named level must be that level's value
    (the model likes to quote the stock's price as "the 8-day average at $X")."""
    merged = {k: v for horizon in facts.values() for k, v in horizon.items()}
    if re.search(r"\$\d[\d.,]*%", text):
        return False
    for match in LEVEL_CLAIM.finditer(text):
        name = match.group(1) or "52-week " + match.group(3).lower().split()[-1]
        written = float((match.group(2) or match.group(4)).replace(",", ""))
        actual = merged.get(LEVEL_KEYS[name])
        if actual is not None and abs(written - actual) > 0.011:
            return False
    return True


def numbers_check(text, allowed):
    return all(match.replace(",", "") in allowed for match in NUMBER.findall(text))


PROMPT = """You write a short bull case and bear case for one stock, for an everyday investor
who is not a trader. Use ONLY the facts given.

Rules:
- Every number you write must appear in the facts exactly. Do no arithmetic.
- Say "8-day average", "21-day average", "50-day average", "200-day average". Never write EMA, SMA, RS or other abbreviations.
- Bull = the strongest reason in the facts the price could keep rising over that horizon, tied to a price level.
- Bear = the main risk over that horizon: the level whose loss would hurt, or the resistance overhead. Name the level.
- If the facts are clearly one-sided, the weaker side may say so honestly (e.g. "Hard to argue bearish while it holds above its 50-day average at $X").
- No advice, no price targets, no predictions. One sentence each, at most 25 words.
- Horizons: short = days to weeks (8/21-day averages, support, resistance), medium = months (50-day average, 3-month range), long = a year or more (200-day average, 52-week high and low).
- If setups_today is not empty, mention the setup by name in the short-term case it supports.

Answer with JSON only:
{"short":{"bull":"...","bear":"..."},"medium":{"bull":"...","bear":"..."},"long":{"bull":"...","bear":"..."}}"""


def model_cases(data):
    from openai import OpenAI

    facts = {h: data["horizons"][h]["facts"] for h in ("short", "medium", "long")}
    facts_text = json.dumps({"symbol": data["symbol"], "setups_today": [s["name"] + (" (bullish)" if s["bullish"] else " (bearish)") for s in data["setups"]], **facts})
    client = OpenAI(api_key=llm_api_key(), base_url=os.getenv("LLM_BASE_URL", DEFAULT_BASE_URL), timeout=30)
    reply = client.chat.completions.create(
        model=os.getenv("LLM_MODEL") or os.getenv("GROQ_MODEL") or DEFAULT_MODEL,
        messages=[{"role": "system", "content": PROMPT}, {"role": "user", "content": facts_text}],
        max_tokens=2000,
        # Groq's strict JSON mode rejected gpt-oss replies ("Failed to validate JSON"),
        # so take the reply as text and pull the JSON object out of it.
        extra_body={"reasoning_effort": "low"},
    )
    text = reply.choices[0].message.content or ""
    start, end = text.find("{"), text.rfind("}")
    return json.loads(text[start : end + 1]) if start >= 0 < end else {}


def explain(symbol):
    data = chart_data(symbol)
    fallback = template_cases(data)
    source = "rules"
    cases = fallback
    if chat_configured():
        try:
            written = model_cases(data)
            facts = {h: data["horizons"][h]["facts"] for h in ("short", "medium", "long")}
            allowed = allowed_numbers(facts)
            cases = {}
            kept = 0
            for horizon in ("short", "medium", "long"):
                cases[horizon] = {}
                for side in ("bull", "bear"):
                    text = str(((written.get(horizon) or {}).get(side)) or "").strip()
                    jargon = re.search(r"\b(EMA|SMA|RS|RSI)\b", text)
                    if text and len(text) < 300 and not jargon and numbers_check(text, allowed) and sides_check(text, facts) and levels_check(text, facts):
                        cases[horizon][side] = text
                        kept += 1
                    else:
                        cases[horizon][side] = fallback[horizon][side]
            source = "ai" if kept == 6 else "mixed" if kept else "rules"
        except Exception:  # model down, out of quota, or bad JSON: the rules text stands
            cases, source = fallback, "rules"
    return {"symbol": symbol, "as_of": data["as_of"], "source": source, "cases": cases}


@setups_routes.get("/setups/chart")
def chart():
    symbol = clean_symbol(request.args.get("symbol"))
    if not symbol:
        return jsonify(error="Give a ticker like AAPL."), 400
    try:
        return jsonify(chart_data(symbol))
    except (requests.RequestException, ValueError, KeyError) as error:
        return jsonify(error=f"Couldn't load {symbol}'s chart: {error}"), 502


@setups_routes.get("/setups/explain")
def explain_route():
    symbol = clean_symbol(request.args.get("symbol"))
    if not symbol:
        return jsonify(error="Give a ticker like AAPL."), 400
    try:
        # One model call per stock per day (Groq's free tier allows 100 a day). A
        # rules-only answer isn't kept, so the next visit tries the model again.
        key = ("explain", symbol, date.today().isoformat())
        hit = _cache.get(key)
        if hit:
            return jsonify(hit[1])
        result = explain(symbol)
        if result["source"] != "rules" or not chat_configured():
            _cache[key] = (time.time(), result)
        return jsonify(result)
    except (requests.RequestException, ValueError, KeyError) as error:
        return jsonify(error=f"Couldn't analyse {symbol}: {error}"), 502
