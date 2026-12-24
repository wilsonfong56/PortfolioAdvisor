import React from "react";
import { BadgeDollarSign, Bot, ChevronRight, LineChart, Link2 } from "lucide-react";
import { Link } from "react-router-dom";

const FEATURES = [
    {
        icon: Link2,
        title: "Sync your brokerage",
        text: "Connect Robinhood, Fidelity, Schwab, Vanguard and more through SnapTrade, read-only. Or add holdings by hand.",
    },
    {
        icon: Bot,
        title: "An assistant that looks things up",
        text: "Ask about your holdings and the AI agent calls tools for live quotes, recent news and fundamentals before it answers.",
    },
    {
        icon: LineChart,
        title: "Market context",
        text: "Charts and technicals for each holding, industry peers, sector heat maps and put/call sentiment in one place.",
    },
];

const LandingPage = () => (
    <div className="min-h-screen bg-gray-50">
        <header className="max-w-7xl mx-auto px-4 sm:px-6 flex justify-between items-center py-4">
            <div className="flex items-center space-x-2">
                <BadgeDollarSign className="h-8 w-8 text-indigo-600" />
                <span className="text-2xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
                    MarketMentor
                </span>
            </div>
            <Link to="/app" className="bg-indigo-600 text-white px-5 py-2 rounded-full hover:bg-indigo-700">
                Open the app
            </Link>
        </header>

        <section className="pt-16 pb-16 bg-gradient-to-br from-indigo-50 to-white">
            <div className="max-w-4xl mx-auto px-4 text-center">
                <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">Your portfolio, with an AI analyst beside it</h1>
                <p className="text-xl text-gray-600 mb-8">
                    Track your stocks, sync them from your brokerage, and ask questions answered with live market data.
                </p>
                <Link to="/app" className="inline-flex items-center px-6 py-3 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">
                    Try it, no sign-up needed <ChevronRight className="ml-2 h-5 w-5" />
                </Link>
            </div>
        </section>

        <section className="py-16">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid md:grid-cols-3 gap-8">
                {FEATURES.map(({ icon: Icon, title, text }) => (
                    <div key={title} className="bg-white rounded-xl p-6 shadow-sm">
                        <div className="bg-indigo-100 rounded-lg w-12 h-12 flex items-center justify-center mb-4">
                            <Icon className="h-6 w-6 text-indigo-600" />
                        </div>
                        <h3 className="text-xl font-semibold mb-3">{title}</h3>
                        <p className="text-gray-600">{text}</p>
                    </div>
                ))}
            </div>
            <p className="text-center text-xs text-gray-400 mt-12">For information only; not financial advice.</p>
        </section>
    </div>
);

export default LandingPage;
