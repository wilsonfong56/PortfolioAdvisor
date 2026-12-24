import React, { createContext, useCallback, useContext, useState } from "react";
import { streamChat } from "../api.js";
import { PortfolioContext } from "../components/PortfolioContext.jsx";

// One conversation shared by the dashboard widget and the slide-out panel.

const TOOL_LABELS = {
    get_portfolio_summary: "Pricing your portfolio",
    get_quotes: "Checking quotes",
    get_company_news: "Reading news",
    get_fundamentals: "Pulling fundamentals",
    get_peers: "Finding peers",
};

function describeTool(event) {
    const subject = event.arguments.symbols?.join(", ") || event.arguments.symbol || "";
    return `${TOOL_LABELS[event.name] || event.name}${subject ? ` for ${subject}` : ""}`;
}

const ChatContext = createContext(null);

export function ChatProvider({ children }) {
    const { holdings } = useContext(PortfolioContext);
    // Each message: {role: "user" | "assistant", content, tools: [labels of lookups it made], error}
    const [messages, setMessages] = useState([]);
    const [loading, setLoading] = useState(false);

    const updateLast = (update) =>
        setMessages((previous) => {
            const next = [...previous];
            next[next.length - 1] = update(next[next.length - 1]);
            return next;
        });

    const send = useCallback(
        async (text) => {
            const question = text.trim();
            if (!question || loading) return;
            const history = [...messages, { role: "user", content: question }];
            setMessages([...history, { role: "assistant", content: "", tools: [] }]);
            setLoading(true);
            try {
                await streamChat(
                    {
                        messages: history.map(({ role, content }) => ({ role, content })),
                        holdings: holdings.map(({ symbol, shares, average_cost, source, kind, occ_symbol, multiplier, broker_price, label }) => ({
                            symbol,
                            shares,
                            average_cost,
                            source,
                            kind,
                            occ_symbol,
                            multiplier,
                            broker_price,
                            label: label?.subtitle ? `${label.title} (${label.subtitle})` : label?.title,
                        })),
                    },
                    (event) => {
                        if (event.type === "text") updateLast((m) => ({ ...m, content: m.content + event.delta }));
                        if (event.type === "tool") updateLast((m) => ({ ...m, tools: [...m.tools, describeTool(event)] }));
                        if (event.type === "error") updateLast((m) => ({ ...m, content: m.content || event.message, error: true }));
                    },
                );
            } catch (error) {
                updateLast((m) => ({ ...m, content: error.message, error: true }));
            } finally {
                setLoading(false);
            }
        },
        [messages, loading, holdings],
    );

    return <ChatContext.Provider value={{ messages, loading, send, clear: () => setMessages([]) }}>{children}</ChatContext.Provider>;
}

export const useChat = () => useContext(ChatContext);
