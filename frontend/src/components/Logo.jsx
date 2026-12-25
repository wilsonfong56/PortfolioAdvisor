import React from "react";

// The MarketMentor mark: the favicon's green rising line on a dark rounded square.
export default function LogoMark({ size = 28 }) {
    return (
        <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" className="shrink-0">
            <rect width="64" height="64" rx="14" fill="#11141B" />
            <path d="M12 44L24 32L33 38L52 18" fill="none" stroke="#22C55E" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}
