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
    const body = await response.json().catch(() => null);
    // A login page or other non-JSON answer means something in front of the API
    // (such as Vercel's sign-in for a private deployment) turned the request away.
    if (body === null) throw new Error(blockedMessage(response));
    if (response.status === 401 && body.auth === "required") {
        window.dispatchEvent(new Event(SIGNED_OUT_EVENT));
    }
    if (!response.ok) throw new Error(errorText(body.error, response.status));
    return body;
}

// The API sends `error` as a string, but a proxy or host in front of it may send
// an object like {code, message}; never let that show up as "[object Object]".
function errorText(error, status) {
    if (typeof error === "string" && error) return error;
    if (error && typeof error === "object" && typeof error.message === "string") return error.message;
    return `Request failed (${status})`;
}

function blockedMessage(response) {
    if (response.redirected || [401, 403].includes(response.status)) {
        return "Sign-in needed: reload the page to sign in again.";
    }
    return `Unexpected answer from the server (${response.status}). Reload the page and try again.`;
}

// Fired when the API answers "sign in first"; AuthGate shows the sign-in page.
export const SIGNED_OUT_EVENT = "marketmentor:signed-out";

export const getAuthStatus = () => request("/api/auth/status");
export const signIn = (password) =>
    request("/api/auth/login", { method: "POST", body: JSON.stringify({ password }) });
export const signOut = () => request("/api/auth/logout", { method: "POST" });

export const getHealth = () => request("/api/health");
export const getQuotes = (symbols) => request(`/api/quotes?symbols=${encodeURIComponent(symbols.join(","))}`);
export const getNews = (symbol) => request(`/api/news?symbol=${encodeURIComponent(symbol)}`);
export const searchSymbols = (query) => request(`/api/search?q=${encodeURIComponent(query)}`);
export const getCompany = (symbol) => request(`/api/company?symbol=${encodeURIComponent(symbol)}`);
export const getSentiment = () => request("/api/sentiment");
export const getSetupChart = (symbol) => request(`/api/setups/chart?symbol=${encodeURIComponent(symbol)}`);
export const getSetupCases = (symbol) => request(`/api/setups/explain?symbol=${encodeURIComponent(symbol)}`);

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
        const body = await response.json().catch(() => null);
        if (response.status === 401 && body?.auth === "required") window.dispatchEvent(new Event(SIGNED_OUT_EVENT));
        throw new Error(body === null ? blockedMessage(response) : errorText(body.error, response.status));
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
