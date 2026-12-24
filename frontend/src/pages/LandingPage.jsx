import React from "react";
import { ArrowRight, Bot, Globe2, LayoutGrid, LineChart, Link2, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";

const FEATURES = [
    { icon: Link2, title: "Sync your brokerage", text: "Robinhood, Fidelity, Schwab, Vanguard and more through SnapTrade, read-only. Options and multiple accounts included." },
    { icon: Bot, title: "An assistant that looks things up", text: "Ask about your holdings; it pulls live quotes, news and fundamentals before it answers, and does the math in code." },
    { icon: LayoutGrid, title: "Your layout, your way", text: "Drag, resize and hide dashboard widgets, pick table columns, grouping, theme, accent and gain colors." },
    { icon: LineChart, title: "Research any ticker", text: "Charts with indicators, key stats, technical rating, news, peers and financials on one page." },
    { icon: Globe2, title: "The whole market", text: "Index moves, sector heat maps, the Fear & Greed index, top movers and market headlines." },
    { icon: ShieldCheck, title: "No sign-up", text: "Nothing to create. Manual holdings and settings stay in your browser; brokerage access can be removed anytime." },
];

export default function LandingPage() {
    return (
        <div className="min-h-full bg-bg">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[480px] bg-[radial-gradient(ellipse_at_top,rgb(var(--accent)/0.18),transparent_65%)]" />
            <header className="relative mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
                <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent font-bold text-white">M</span>
                    <span className="text-lg font-semibold tracking-tight">MarketMentor</span>
                </div>
                <Link to="/app" className="rounded-md border border-line bg-surface px-4 py-1.5 text-sm font-medium hover:border-accent/50">
                    Open the app
                </Link>
            </header>

            <section className="relative mx-auto max-w-3xl px-5 pb-16 pt-14 text-center">
                <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs text-muted">
                    <span className="h-1.5 w-1.5 rounded-full bg-up" /> Live quotes · AI assistant · Brokerage sync
                </p>
                <h1 className="text-4xl font-semibold tracking-tight text-fg md:text-5xl">Your portfolio, with an analyst beside it</h1>
                <p className="mx-auto mt-5 max-w-xl text-lg text-muted">Track every account in one dashboard you can arrange yourself, and ask questions answered with live market data.</p>
                <div className="mt-8 flex justify-center gap-3">
                    <Link to="/app" className="inline-flex items-center gap-2 rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-white hover:bg-accent/90">
                        Open the dashboard <ArrowRight size={16} />
                    </Link>
                    <Link to="/markets" className="inline-flex items-center rounded-md border border-line px-5 py-2.5 text-sm font-medium text-fg hover:bg-surface">
                        See the markets
                    </Link>
                </div>
            </section>

            <section className="relative mx-auto grid max-w-6xl gap-3 px-5 pb-16 sm:grid-cols-2 lg:grid-cols-3">
                {FEATURES.map(({ icon: Icon, title, text }) => (
                    <div key={title} className="rounded-xl border border-line bg-surface p-5">
                        <Icon size={18} className="text-accent" />
                        <h3 className="mt-3 text-sm font-semibold text-fg">{title}</h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
                    </div>
                ))}
            </section>
            <p className="pb-10 text-center text-2xs text-faint">For information only; not financial advice.</p>
        </div>
    );
}
