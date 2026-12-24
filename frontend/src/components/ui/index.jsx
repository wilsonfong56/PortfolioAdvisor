import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { GripVertical, X, EyeOff } from "lucide-react";

// Small building blocks shared by every view, styled from the theme tokens.

const BUTTON_STYLES = {
    primary: "bg-accent text-white hover:bg-accent/90",
    outline: "border border-line text-fg hover:bg-raised",
    ghost: "text-muted hover:text-fg hover:bg-raised",
    danger: "border border-down/40 text-down hover:bg-down/10",
};

export function Button({ variant = "outline", size = "md", className = "", children, ...props }) {
    const sizing = size === "sm" ? "h-7 px-2.5 text-xs gap-1.5" : "h-8 px-3 text-sm gap-2";
    return (
        <button
            className={`inline-flex items-center justify-center rounded-md font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none ${sizing} ${BUTTON_STYLES[variant]} ${className}`}
            {...props}
        >
            {children}
        </button>
    );
}

export function IconButton({ label, className = "", children, active = false, ...props }) {
    return (
        <button
            title={label}
            aria-label={label}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors ${active ? "bg-accent/15 text-accent" : "text-muted hover:text-fg hover:bg-raised"} ${className}`}
            {...props}
        >
            {children}
        </button>
    );
}

export function Switch({ checked, onChange, label }) {
    return (
        <button
            role="switch"
            aria-checked={checked}
            aria-label={label}
            onClick={() => onChange(!checked)}
            className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${checked ? "bg-accent" : "bg-line"}`}
        >
            <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-4" : "translate-x-0.5"}`} />
        </button>
    );
}

export function Segmented({ value, onChange, options, size = "md" }) {
    return (
        <div className="inline-flex rounded-md bg-raised p-0.5">
            {options.map((option) => (
                <button
                    key={option.value}
                    onClick={() => onChange(option.value)}
                    className={`rounded px-2.5 font-medium transition-colors ${size === "sm" ? "h-6 text-2xs" : "h-7 text-xs"} ${
                        value === option.value ? "bg-surface text-fg shadow-sm" : "text-muted hover:text-fg"
                    }`}
                >
                    {option.label}
                </button>
            ))}
        </div>
    );
}

// A button that opens a floating panel; closes on outside click, Escape or scroll.
// The panel is portalled to <body> with fixed coordinates so the widget's own
// overflow and the dashboard grid's CSS transforms can't clip or shift it.
export function Popover({ trigger, children, align = "right", width = "w-56" }) {
    const [position, setPosition] = useState(null);
    const anchorRef = useRef(null);
    const panelRef = useRef(null);
    const open = position != null;
    const close = () => setPosition(null);
    const toggle = () => {
        if (open) return close();
        const rect = anchorRef.current.getBoundingClientRect();
        setPosition({ top: rect.bottom + 4, left: rect.left, right: window.innerWidth - rect.right });
    };
    useEffect(() => {
        if (!open) return undefined;
        const onClick = (event) => {
            if (!panelRef.current?.contains(event.target) && !anchorRef.current?.contains(event.target)) close();
        };
        const onKey = (event) => event.key === "Escape" && close();
        document.addEventListener("mousedown", onClick);
        document.addEventListener("keydown", onKey);
        window.addEventListener("resize", close);
        document.addEventListener("scroll", close, true);
        return () => {
            document.removeEventListener("mousedown", onClick);
            document.removeEventListener("keydown", onKey);
            window.removeEventListener("resize", close);
            document.removeEventListener("scroll", close, true);
        };
    }, [open]);
    return (
        <div className="relative" ref={anchorRef}>
            {trigger({ open, toggle })}
            {open &&
                createPortal(
                    <div
                        ref={panelRef}
                        style={{ top: position.top, ...(align === "right" ? { right: position.right } : { left: position.left }) }}
                        className={`fixed z-[60] ${width} max-h-[70vh] overflow-y-auto rounded-lg border border-line bg-surface p-1 shadow-xl shadow-black/30`}
                    >
                        {typeof children === "function" ? children({ close }) : children}
                    </div>,
                    document.body,
                )}
        </div>
    );
}

export function MenuItem({ children, onClick, danger = false }) {
    return (
        <button
            onClick={onClick}
            className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-sm ${danger ? "text-down hover:bg-down/10" : "text-fg hover:bg-raised"}`}
        >
            {children}
        </button>
    );
}

export function MenuLabel({ children }) {
    return <div className="px-2.5 pb-1 pt-2 text-2xs font-semibold uppercase tracking-wider text-faint">{children}</div>;
}

export function Modal({ title, onClose, children }) {
    useEffect(() => {
        const onKey = (event) => event.key === "Escape" && onClose();
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [onClose]);
    // Portalled to <body>: inside a dashboard widget, CSS transforms would pin a
    // fixed overlay to the widget instead of the window.
    return createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onMouseDown={onClose}>
            <div className="w-full max-w-sm rounded-xl border border-line bg-surface shadow-2xl" onMouseDown={(event) => event.stopPropagation()}>
                <div className="flex items-center justify-between border-b border-line px-4 py-3">
                    <h3 className="text-sm font-semibold">{title}</h3>
                    <IconButton label="Close" onClick={onClose}>
                        <X size={16} />
                    </IconButton>
                </div>
                <div className="p-4">{children}</div>
            </div>
        </div>,
        document.body,
    );
}

// Slides in from the right; used for the assistant and the settings.
export function Drawer({ open, title, subtitle, onClose, children, width = "w-[420px]" }) {
    useEffect(() => {
        if (!open) return undefined;
        const onKey = (event) => event.key === "Escape" && onClose();
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [open, onClose]);
    return (
        <>
            <div className={`fixed inset-0 z-40 bg-black/40 transition-opacity ${open ? "opacity-100" : "pointer-events-none opacity-0"}`} onClick={onClose} />
            <aside
                className={`fixed right-0 top-0 z-50 flex h-full max-w-full ${width} flex-col border-l border-line bg-surface shadow-2xl transition-transform duration-200 ${
                    open ? "translate-x-0" : "translate-x-full"
                }`}
                aria-hidden={!open}
            >
                <div className="flex items-start justify-between border-b border-line px-4 py-3">
                    <div>
                        <h2 className="text-sm font-semibold">{title}</h2>
                        {subtitle && <p className="text-2xs text-muted">{subtitle}</p>}
                    </div>
                    <IconButton label="Close" onClick={onClose}>
                        <X size={16} />
                    </IconButton>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
            </aside>
        </>
    );
}

// The frame around every dashboard widget. In edit mode the header becomes the drag
// handle and gets a hide button.
export function Widget({ title, icon: Icon, actions, editing = false, onHide, children, padded = true, className = "" }) {
    return (
        <section className={`flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface ${editing ? "ring-1 ring-accent/30" : ""} ${className}`}>
            <header className={`flex h-10 shrink-0 items-center justify-between gap-2 border-b border-line px-3 ${editing ? "widget-drag cursor-move select-none" : ""}`}>
                <div className="flex min-w-0 items-center gap-2">
                    {editing && <GripVertical size={14} className="shrink-0 text-faint" />}
                    {Icon && <Icon size={14} className="shrink-0 text-muted" />}
                    <h2 className="truncate text-xs font-semibold uppercase tracking-wider text-muted">{title}</h2>
                </div>
                <div className="flex items-center gap-1" onMouseDown={(event) => event.stopPropagation()}>
                    {!editing && actions}
                    {editing && onHide && (
                        <Button variant="ghost" size="sm" onClick={onHide}>
                            <EyeOff size={13} /> Hide
                        </Button>
                    )}
                </div>
            </header>
            <div className={`min-h-0 flex-1 overflow-auto ${padded ? "p-3" : ""}`}>{children}</div>
        </section>
    );
}

export function Empty({ icon: Icon, title, children }) {
    return (
        <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center">
            {Icon && <Icon size={20} className="text-faint" />}
            <p className="text-sm font-medium text-fg">{title}</p>
            {children && <div className="text-xs text-muted">{children}</div>}
        </div>
    );
}

export const inputClass =
    "h-8 w-full rounded-md border border-line bg-bg px-2.5 text-sm text-fg placeholder:text-faint focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent";
