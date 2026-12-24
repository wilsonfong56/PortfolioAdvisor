// Every call goes to the same-origin Flask API under /api; no API keys live in the browser.

async function request(path, options = {}) {
    let response;
    try {
        response = await fetch(path, {
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            ...options,
        });
    } catch {
        // fetch only throws when no answer came back at all (offline, server down).
        throw new Error("Couldn't reach the MarketMentor server. Check your connection and try again.");
    }
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || `Request failed (${response.status})`);
    return body;
}

export const getHealth = () => request("/api/health");
export const getQuotes = (symbols) => request(`/api/quotes?symbols=${encodeURIComponent(symbols.join(","))}`);
export const getNews = (symbol) => request(`/api/news?symbol=${encodeURIComponent(symbol)}`);
export const searchSymbols = (query) => request(`/api/search?q=${encodeURIComponent(query)}`);
export const getCompany = (symbol) => request(`/api/company?symbol=${encodeURIComponent(symbol)}`);
export const getSentiment = () => request("/api/sentiment");

export const getBrokerStatus = () => request("/api/broker/status");
export const startBrokerConnection = () => request("/api/broker/connect", { method: "POST" });
export const getBrokerHoldings = () => request("/api/broker/holdings");
export const disconnectBroker = () => request("/api/broker/disconnect", { method: "POST" });
export const removeBrokerConnection = (connectionId) =>
    request(`/api/broker/connections/${encodeURIComponent(connectionId)}/remove`, { method: "POST" });

/**
 * Ask the assistant. The server streams server-sent events; onEvent receives each
 * parsed event ({type: "tool" | "text" | "done" | "error", ...}) as it arrives.
 */
export async function streamChat({ messages, holdings }, onEvent) {
    const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages, holdings }),
    });
    if (!response.ok || !response.body) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || `Chat failed (${response.status})`);
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop();
        for (const event of events) {
            const line = event.split("\n").find((part) => part.startsWith("data: "));
            if (line) onEvent(JSON.parse(line.slice(6)));
        }
    }
}
