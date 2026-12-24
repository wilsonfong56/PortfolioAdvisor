"""Portfolio assistant: an LLM agent that calls market-data tools.

Any OpenAI-compatible chat API works. Groq is the default; set LLM_BASE_URL,
LLM_API_KEY and LLM_MODEL to use another provider (OpenRouter, Cerebras, ...).

The old version embedded scraped homepages into a vector store and pasted the
closest chunks into the prompt. This version gives the model tools instead, so
it looks up the live quote, news or fundamentals it needs for the question.

The answer streams to the browser as server-sent events:
  {"type": "tool", "name": ..., "arguments": ...}   a tool the model called
  {"type": "text", "delta": ...}                    a piece of the answer
  {"type": "done"} / {"type": "error", "message": ...}
"""
import json
import os

import requests
from flask import Blueprint, Response, jsonify, request, stream_with_context

from .market import clean_symbols, get_company_news, get_key_metrics, get_peers, get_profile, get_quote

DEFAULT_BASE_URL = "https://api.groq.com/openai/v1"
DEFAULT_MODEL = "openai/gpt-oss-120b"
MAX_TOOL_ROUNDS = 5
MAX_HISTORY_MESSAGES = 20
MAX_MESSAGE_CHARS = 2000
MAX_HOLDINGS = 60

chat_routes = Blueprint("chat_routes", __name__)


def llm_api_key():
    return os.getenv("LLM_API_KEY") or os.getenv("GROQ_API_KEY")


def chat_configured():
    return bool(llm_api_key())


def symbol_parameter(description):
    return {"type": "object", "properties": {"symbol": {"type": "string", "description": description}}, "required": ["symbol"]}


TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "get_quotes",
            "description": "Latest price, today's change and day range for one or more US stock tickers.",
            "parameters": {
                "type": "object",
                "properties": {"symbols": {"type": "array", "items": {"type": "string"}, "description": "Tickers, e.g. [\"AAPL\", \"NVDA\"]"}},
                "required": ["symbols"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_company_news",
            "description": "Headlines and summaries from the past 7 days for one ticker.",
            "parameters": symbol_parameter("Ticker, e.g. AAPL"),
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_fundamentals",
            "description": "Company name, industry, market cap, P/E, forward P/E, revenue and EPS growth, margins, beta and 52-week range for one ticker.",
            "parameters": symbol_parameter("Ticker, e.g. AAPL"),
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_peers",
            "description": "Competitors in the same industry as one ticker.",
            "parameters": symbol_parameter("Ticker, e.g. AAPL"),
        },
    },
]


def run_tool(name, arguments):
    """Execute one tool call and return a JSON-serialisable result for the model."""
    try:
        if name == "get_quotes":
            return {symbol: get_quote(symbol) for symbol in clean_symbols(arguments.get("symbols"))[:10]}
        symbols = clean_symbols([arguments.get("symbol", "")])
        if not symbols:
            return {"error": "Unknown ticker symbol"}
        symbol = symbols[0]
        if name == "get_company_news":
            return [{key: item[key] for key in ("headline", "summary", "source", "published")} for item in get_company_news(symbol)]
        if name == "get_fundamentals":
            return {**(get_profile(symbol) or {}), **get_key_metrics(symbol)}
        if name == "get_peers":
            return {"symbol": symbol, "peers": get_peers(symbol)}
        return {"error": f"Unknown tool {name}"}
    except requests.RequestException:
        return {"error": "The market data provider didn't answer; say the data is unavailable."}


def describe_holdings(holdings):
    lines = []
    for holding in holdings[:MAX_HOLDINGS]:
        symbol = str(holding.get("symbol", ""))[:12]
        shares = holding.get("shares")
        cost = holding.get("average_cost")
        source = holding.get("source", "manual")
        lines.append(f"- {symbol}: {shares} shares, average cost {cost if cost is not None else 'unknown'} ({source})")
    return "\n".join(lines) or "(the user hasn't added any holdings yet)"


def system_prompt(holdings):
    return f"""You are MarketMentor, a portfolio assistant inside a stock-tracking app.
Answer questions about the user's holdings and the stocks they ask about.
Use the tools for any price, news or fundamental figure; never make one up or quote one from memory.
Say which numbers came from a tool. Keep answers short: a few sentences or a short list, plain text, no tables.
You are not a licensed adviser; give analysis and trade-offs, not instructions to buy or sell.

The user's holdings (shares and average cost per share):
{describe_holdings(holdings)}"""


def clean_history(messages):
    history = []
    for message in (messages or [])[-MAX_HISTORY_MESSAGES:]:
        role = message.get("role")
        content = str(message.get("content", ""))[:MAX_MESSAGE_CHARS]
        if role in ("user", "assistant") and content.strip():
            history.append({"role": role, "content": content})
    return history


def sse(event):
    return f"data: {json.dumps(event)}\n\n"


def agent_events(messages):
    """Run the tool loop, yielding SSE strings as tools run and text streams in."""
    from openai import OpenAI

    client = OpenAI(api_key=llm_api_key(), base_url=os.getenv("LLM_BASE_URL", DEFAULT_BASE_URL))
    model = os.getenv("LLM_MODEL") or os.getenv("GROQ_MODEL") or DEFAULT_MODEL
    for _round in range(MAX_TOOL_ROUNDS):
        stream = client.chat.completions.create(
            model=model, messages=messages, tools=TOOLS, tool_choice="auto", stream=True, temperature=0.3
        )
        text = ""
        tool_calls = {}  # index -> {"id", "name", "arguments"}; streamed in pieces
        for chunk in stream:
            if not chunk.choices:
                continue
            delta = chunk.choices[0].delta
            if delta.content:
                text += delta.content
                yield sse({"type": "text", "delta": delta.content})
            for piece in delta.tool_calls or []:
                call = tool_calls.setdefault(piece.index, {"id": "", "name": "", "arguments": ""})
                call["id"] = piece.id or call["id"]
                if piece.function:
                    call["name"] += piece.function.name or ""
                    call["arguments"] += piece.function.arguments or ""
        if not tool_calls:
            return
        messages.append(
            {
                "role": "assistant",
                "content": text or None,
                "tool_calls": [
                    {"id": call["id"], "type": "function", "function": {"name": call["name"], "arguments": call["arguments"] or "{}"}}
                    for call in tool_calls.values()
                ],
            }
        )
        for call in tool_calls.values():
            try:
                arguments = json.loads(call["arguments"] or "{}")
            except json.JSONDecodeError:
                arguments = {}
            yield sse({"type": "tool", "name": call["name"], "arguments": arguments})
            result = run_tool(call["name"], arguments)
            messages.append({"role": "tool", "tool_call_id": call["id"], "content": json.dumps(result, default=str)[:12000]})
    yield sse({"type": "text", "delta": "\n\n(I stopped after several lookups; try a narrower question.)"})


@chat_routes.post("/chat")
def chat():
    if not chat_configured():
        return jsonify(error="The assistant isn't set up on this server."), 503
    body = request.get_json(silent=True) or {}
    history = clean_history(body.get("messages"))
    if not history or history[-1]["role"] != "user":
        return jsonify(error="Send at least one user message."), 400
    messages = [{"role": "system", "content": system_prompt(body.get("holdings") or [])}, *history]

    def generate():
        try:
            yield from agent_events(messages)
            yield sse({"type": "done"})
        except Exception as error:  # surface provider errors (rate limits, outages) in the chat
            yield sse({"type": "error", "message": f"The assistant hit an error: {type(error).__name__}. Try again in a minute."})

    return Response(
        stream_with_context(generate()),
        mimetype="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
