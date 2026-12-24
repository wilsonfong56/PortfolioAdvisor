import React, { useEffect, useState } from "react";
import { getSentiment } from "../api.js";
import { Empty } from "./ui/index.jsx";

// CNN's Fear & Greed index (0-100) as a half-circle gauge. The scale is diverging:
// the loss color for fear, neutral gray in the middle, the gain color for greed,
// and every zone is also named in text.
const ZONES = [
    { from: 0, to: 25, label: "Extreme fear", fill: "rgb(var(--down))", opacity: 1 },
    { from: 25, to: 45, label: "Fear", fill: "rgb(var(--down))", opacity: 0.5 },
    { from: 45, to: 55, label: "Neutral", fill: "rgb(var(--faint))", opacity: 0.7 },
    { from: 55, to: 75, label: "Greed", fill: "rgb(var(--up))", opacity: 0.5 },
    { from: 75, to: 100, label: "Extreme greed", fill: "rgb(var(--up))", opacity: 1 },
];
const zoneFor = (score) => ZONES.find((zone) => score < zone.to) || ZONES[ZONES.length - 1];

const polar = (value, radius) => {
    const angle = Math.PI * (1 - value / 100);
    return [100 + radius * Math.cos(angle), 100 - radius * Math.sin(angle)];
};

function band(from, to) {
    const gap = 0.6;
    const [x1, y1] = polar(from + gap, 90);
    const [x2, y2] = polar(to - gap, 90);
    const [x3, y3] = polar(to - gap, 70);
    const [x4, y4] = polar(from + gap, 70);
    return `M${x1},${y1} A90,90 0 0 1 ${x2},${y2} L${x3},${y3} A70,70 0 0 0 ${x4},${y4} Z`;
}

export default function FearGreedGauge() {
    const [state, setState] = useState({ data: null, error: null });
    useEffect(() => {
        getSentiment()
            .then((data) => setState({ data, error: null }))
            .catch((error) => setState({ data: null, error: error.message }));
    }, []);

    if (state.error) return <Empty title="Unavailable">{state.error}</Empty>;
    if (!state.data) return <div className="m-3 h-32 animate-pulse rounded bg-raised" />;
    const { score } = state.data;
    const [needleX, needleY] = polar(score, 62);
    const history = [
        ["Prev. close", state.data.previous_close],
        ["1 week ago", state.data.week_ago],
        ["1 month ago", state.data.month_ago],
        ["1 year ago", state.data.year_ago],
    ];

    return (
        <div className="flex h-full flex-wrap items-center justify-center gap-x-5 gap-y-2 p-1">
            <svg viewBox="0 0 200 112" className="w-40 shrink-0" role="img" aria-label={`Fear and Greed index ${score.toFixed(0)}, ${zoneFor(score).label}`}>
                {ZONES.map((zone) => (
                    <path key={zone.label} d={band(zone.from, zone.to)} fill={zone.fill} opacity={zone.opacity}>
                        <title>{`${zone.label}: ${zone.from}-${zone.to}`}</title>
                    </path>
                ))}
                <line x1="100" y1="100" x2={needleX} y2={needleY} stroke="rgb(var(--fg))" strokeWidth="2.5" strokeLinecap="round" />
                <circle cx="100" cy="100" r="4" fill="rgb(var(--fg))" />
                <text x="100" y="82" textAnchor="middle" className="num fill-[rgb(var(--fg))] text-[22px] font-semibold">
                    {score.toFixed(0)}
                </text>
                <text x="4" y="111" className="fill-[rgb(var(--faint))] text-[8px]">0</text>
                <text x="196" y="111" textAnchor="end" className="fill-[rgb(var(--faint))] text-[8px]">100</text>
            </svg>
            <div className="min-w-0">
                <div className="text-lg font-semibold capitalize text-fg">{zoneFor(score).label}</div>
                <dl className="mt-1 space-y-0.5 text-xs">
                    {history.map(([label, value]) =>
                        value == null ? null : (
                            <div key={label} className="flex justify-between gap-3 whitespace-nowrap">
                                <dt className="text-muted">{label}</dt>
                                <dd className="num text-fg">
                                    {value.toFixed(0)} <span className="text-faint">{zoneFor(value).label}</span>
                                </dd>
                            </div>
                        ),
                    )}
                </dl>
                <p className="mt-2 text-2xs text-faint">Source: CNN Business Fear & Greed Index</p>
            </div>
        </div>
    );
}
