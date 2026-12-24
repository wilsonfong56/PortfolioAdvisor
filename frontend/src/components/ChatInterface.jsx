import React, { useContext, useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { streamChat } from "../api.js";
import { PortfolioContext } from "./PortfolioContext.jsx";

const GREETING = "Hi! I'm your portfolio assistant. I look up live quotes, news and fundamentals to answer questions about your holdings.";
const SUGGESTIONS = ["How is my portfolio doing today?", "Which holding has the richest valuation?", "Any news I should know about?"];

const TOOL_LABELS = {
    get_portfolio_summary: "Pricing your portfolio",
    get_quotes: "Checking quotes",
    get_company_news: "Reading news",
    get_fundamentals: "Pulling fundamentals",
    get_peers: "Finding peers",
};

// Render the little markdown the assistant uses (**bold** and "- " bullets) as
// React elements; nothing is injected as HTML.
function renderInline(text) {
    return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
        part.startsWith("**") && part.endsWith("**") && part.length > 4 ? <strong key={index}>{part.slice(2, -2)}</strong> : part,
    );
}

function MessageText({ text }) {
    const blocks = [];
    for (const line of text.split("\n")) {
        const bullet = line.match(/^\s*[-*•]\s+(.*)/);
        const last = blocks[blocks.length - 1];
        if (bullet) {
            if (last?.type === "list") last.items.push(bullet[1]);
            else blocks.push({ type: "list", items: [bullet[1]] });
        } else if (line.trim()) {
            blocks.push({ type: "line", text: line.replace(/^#+\s*/, "") });
        }
    }
    return blocks.map((block, index) =>
        block.type === "list" ? (
            <ul key={index} className="list-disc pl-5 my-1 space-y-0.5">
                {block.items.map((item, itemIndex) => (
                    <li key={itemIndex}>{renderInline(item)}</li>
                ))}
            </ul>
        ) : (
            <p key={index} className="my-1">
                {renderInline(block.text)}
            </p>
        ),
    );
}

function describeTool(event) {
    const subject = event.arguments.symbols?.join(", ") || event.arguments.symbol || "";
    return `${TOOL_LABELS[event.name] || event.name}${subject ? ` for ${subject}` : ""}`;
}

const ChatInterface = () => {
    const { holdings } = useContext(PortfolioContext);
    // Each message: {role: "user" | "assistant", content, tools: [labels of lookups it made]}
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const endRef = useRef(null);

    useEffect(() => {
        endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, [messages]);

    const updateLastAssistant = (update) =>
        setMessages((previous) => {
            const next = [...previous];
            next[next.length - 1] = update(next[next.length - 1]);
            return next;
        });

    const send = async (text) => {
        const question = text.trim();
        if (!question || loading) return;
        const history = [...messages, { role: "user", content: question }];
        setMessages([...history, { role: "assistant", content: "", tools: [] }]);
        setInput("");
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
                    if (event.type === "text") updateLastAssistant((m) => ({ ...m, content: m.content + event.delta }));
                    if (event.type === "tool") updateLastAssistant((m) => ({ ...m, tools: [...m.tools, describeTool(event)] }));
                    if (event.type === "error") updateLastAssistant((m) => ({ ...m, content: m.content || event.message, error: true }));
                },
            );
        } catch (error) {
            updateLastAssistant((m) => ({ ...m, content: error.message, error: true }));
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="bg-white rounded-lg shadow-md h-[720px] flex flex-col">
            <div className="p-4 border-b border-gray-200">
                <h2 className="text-xl font-semibold">Portfolio Assistant</h2>
                <p className="text-xs text-gray-500">An AI agent that calls market-data tools. Not financial advice.</p>
            </div>

            <div className="flex-1 p-4 overflow-y-auto space-y-4">
                <div className="flex justify-start">
                    <div className="max-w-[85%] p-3 rounded-lg bg-gray-100 text-gray-800 text-sm">{GREETING}</div>
                </div>
                {messages.length === 0 && (
                    <div className="flex flex-wrap gap-2">
                        {SUGGESTIONS.map((suggestion) => (
                            <button
                                key={suggestion}
                                onClick={() => send(suggestion)}
                                className="text-xs px-3 py-1.5 rounded-full border border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                            >
                                {suggestion}
                            </button>
                        ))}
                    </div>
                )}
                {messages.map((message, index) => (
                    <div key={index} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                        <div
                            className={`max-w-[85%] p-3 rounded-lg text-sm ${
                                message.role === "user"
                                    ? "bg-indigo-600 text-white"
                                    : message.error
                                      ? "bg-red-50 text-red-700"
                                      : "bg-gray-100 text-gray-800"
                            }`}
                        >
                            {message.tools?.length > 0 && (
                                <div className="mb-2 space-y-1">
                                    {message.tools.map((tool, toolIndex) => (
                                        <div key={toolIndex} className="flex items-center gap-1 text-xs text-gray-500">
                                            <Search size={12} /> {tool}
                                        </div>
                                    ))}
                                </div>
                            )}
                            {message.content ? (
                                message.role === "user" ? message.content : <MessageText text={message.content} />
                            ) : loading && index === messages.length - 1 ? (
                                "Thinking..."
                            ) : null}
                        </div>
                    </div>
                ))}
                <div ref={endRef} />
            </div>

            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    send(input);
                }}
                className="p-4 border-t border-gray-200 flex space-x-2"
            >
                <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    maxLength={2000}
                    placeholder="Ask about your portfolio..."
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button type="submit" disabled={loading} className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:opacity-60">
                    Send
                </button>
            </form>
        </div>
    );
};

export default ChatInterface;
