import React, { useContext, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { getRecommendations } from "../api.js";
import { PortfolioContext } from "../components/PortfolioContext.jsx";
import GroupedWL from "../components/tradingview/GroupedWL.jsx";

const RecommendationPage = () => {
    const { holdings } = useContext(PortfolioContext);
    const symbols = useMemo(
        () => [...new Set(holdings.filter((h) => !h.kind || ["stock", "etf", "adr"].includes(h.kind)).map((h) => h.symbol))],
        [holdings],
    );
    const [groups, setGroups] = useState(null);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (symbols.length === 0) return;
        setGroups(null);
        getRecommendations(symbols)
            .then((result) =>
                setGroups(result.recommendations.map((group) => ({ title: group.title, symbols: group.symbols.map((s) => ({ s, d: s })) }))),
            )
            .catch((err) => setError(err.message));
    }, [symbols]);

    if (symbols.length === 0) {
        return (
            <p className="text-center text-gray-500 pt-16">
                Add holdings on the <Link to="/app" className="text-indigo-600 underline">Portfolio</Link> page to see their industry peers.
            </p>
        );
    }
    return (
        <div className="max-w-3xl mx-auto px-4 py-6">
            <h1 className="text-2xl font-bold mb-1">Industry peers</h1>
            <p className="text-sm text-gray-500 mb-4">Each tab is one industry in your portfolio: your holdings first, then their competitors.</p>
            {error && <p className="text-red-600">{error}</p>}
            {!error && !groups && <p className="text-gray-500">Finding peers...</p>}
            {groups && <GroupedWL tabs={groups} height="600px" />}
        </div>
    );
};

export default RecommendationPage;
