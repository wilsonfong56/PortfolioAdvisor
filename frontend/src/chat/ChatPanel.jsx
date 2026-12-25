import React, { useEffect, useRef, useState } from "react";
import { ArrowUp, Search, Sparkles } from "lucide-react";
import { useChat } from "./ChatContext.jsx";

const SUGGESTIONS = ["How is my portfolio doing today?", "Which holding has the richest valuation?", "Any news I should know about?", "Which options expire soonest?"];

// Render the little markdown the assistant uses (**bold** and "- " bullets) as
// React elements; nothing is injected as HTML.
function renderInline(text) {
    return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
        part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
            <strong key={index} className="font-semibold text-fg">
                {part.slice(2, -2)}
            </strong>
        ) : (
            part
        ),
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
            <ul key={index} className="my-1 list-disc space-y-0.5 pl-4 marker:text-faint">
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

export default function ChatPanel() {
    const { messages, loading, send } = useChat();
    const [input, setInput] = useState("");
    const endRef = useRef(null);

    useEffect(() => {
        // Scroll only the message list: scrollIntoView would also scroll the page
        // (the dashboard opened scrolled down to the assistant widget).
        const list = endRef.current?.parentElement;
        if (list) list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
    }, [messages]);

    const submit = (text) => {
        send(text);
        setInput("");
    };

    return (
        <div className="flex h-full flex-col">
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
                {messages.length === 0 && (
                    <div className="space-y-3">
                        <div className="flex items-start gap-2 text-sm text-muted">
                            <Sparkles size={16} className="mt-0.5 shrink-0 text-accent" />
                            <p>Ask about your holdings. I look up live quotes, news and fundamentals before answering. Not financial advice.</p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            {SUGGESTIONS.map((suggestion) => (
                                <button
                                    key={suggestion}
                                    onClick={() => submit(suggestion)}
                                    className="rounded-full border border-line px-2.5 py-1 text-xs text-muted hover:border-accent/50 hover:text-fg"
                                >
                                    {suggestion}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
                {messages.map((message, index) =>
                    message.role === "user" ? (
                        <div key={index} className="flex justify-end">
                            <div className="max-w-[85%] rounded-lg rounded-br-sm bg-accent px-3 py-2 text-sm text-on-accent">{message.content}</div>
                        </div>
                    ) : (
                        <div key={index} className={`text-sm leading-relaxed ${message.error ? "text-down" : "text-fg/90"}`}>
                            {message.tools?.map((tool, toolIndex) => (
                                <div key={toolIndex} className="mb-1 flex items-center gap-1.5 text-2xs text-faint">
                                    <Search size={11} /> {tool}
                                </div>
                            ))}
                            {message.content ? (
                                <MessageText text={message.content} />
                            ) : loading && index === messages.length - 1 ? (
                                <span className="inline-flex gap-1 py-1">
                                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted [animation-delay:-0.3s]" />
                                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted [animation-delay:-0.15s]" />
                                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted" />
                                </span>
                            ) : null}
                        </div>
                    ),
                )}
                <div ref={endRef} />
            </div>
            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    submit(input);
                }}
                className="border-t border-line p-2"
            >
                <div className="flex items-center gap-2 rounded-lg border border-line bg-bg pl-3 pr-1 focus-within:border-accent">
                    <input
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        maxLength={2000}
                        placeholder="Ask about your portfolio…"
                        className="h-9 flex-1 bg-transparent text-sm text-fg placeholder:text-faint focus:outline-none"
                    />
                    <button
                        type="submit"
                        disabled={loading || !input.trim()}
                        aria-label="Send"
                        className="flex h-7 w-7 items-center justify-center rounded-md bg-accent text-on-accent disabled:opacity-40"
                    >
                        <ArrowUp size={15} />
                    </button>
                </div>
            </form>
        </div>
    );
}
