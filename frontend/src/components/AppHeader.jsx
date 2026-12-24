import React, { useState } from "react";
import { BadgeDollarSign, Menu, X } from "lucide-react";
import { Link, NavLink } from "react-router-dom";

const LINKS = [
    { to: "/app", label: "Portfolio" },
    { to: "/charts", label: "Holdings Summary" },
    { to: "/chart", label: "TA Center" },
    { to: "/recommendations", label: "Peers" },
    { to: "/maps", label: "Heat Maps" },
    { to: "/sentiment", label: "Market Sentiment" },
];

const linkClass = ({ isActive }) =>
    `px-3 py-2 rounded-md text-sm font-medium transition-colors ${
        isActive ? "bg-indigo-50 text-indigo-700" : "text-gray-600 hover:text-indigo-600"
    }`;

function AppHeader() {
    const [menuOpen, setMenuOpen] = useState(false);
    return (
        <header className="fixed top-0 w-full bg-white/90 backdrop-blur-md border-b border-gray-200 z-50">
            <div className="max-w-7xl mx-auto px-4 flex items-center justify-between h-16">
                <Link to="/" className="flex items-center space-x-2">
                    <BadgeDollarSign className="h-8 w-8 text-indigo-600" />
                    <span className="text-xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
                        MarketMentor
                    </span>
                </Link>
                <nav className="hidden lg:flex items-center space-x-1">
                    {LINKS.map((link) => (
                        <NavLink key={link.to} to={link.to} className={linkClass}>
                            {link.label}
                        </NavLink>
                    ))}
                </nav>
                <button className="lg:hidden p-2 text-gray-600" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu">
                    {menuOpen ? <X size={20} /> : <Menu size={20} />}
                </button>
            </div>
            {menuOpen && (
                <nav className="lg:hidden border-t border-gray-200 bg-white px-4 py-2 flex flex-col">
                    {LINKS.map((link) => (
                        <NavLink key={link.to} to={link.to} className={linkClass} onClick={() => setMenuOpen(false)}>
                            {link.label}
                        </NavLink>
                    ))}
                </nav>
            )}
        </header>
    );
}

export default AppHeader;
