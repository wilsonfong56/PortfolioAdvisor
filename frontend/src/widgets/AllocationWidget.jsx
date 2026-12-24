import React, { useMemo, useState } from "react";
import { PieChart } from "lucide-react";
import { Empty, Segmented, Widget } from "../components/ui/index.jsx";
import { usePortfolioRows } from "../lib/portfolio.js";
import { money } from "../lib/format.js";
import { useSettings } from "../settings.jsx";

// Categorical slots 1-5 of the validated palette (dataviz skill), stepped per theme.
// Green and red are left out so slices never read as gains or losses. Anything past
// five slices folds into "Other". Colors follow the slice's name, not its rank.
const SLOTS = {
    dark: ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b"],
    light: ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac"],
};
const OTHER = { dark: "#5f6778", light: "#a3aab8" };

const GROUPINGS = {
    holding: (row) => row.chartSymbol || row.symbol,
    type: (row) => row.assetType,
    account: (row) => (row.source === "manual" ? "Manual" : [row.source, row.accountName].filter(Boolean).join(" ")),
};

function arcPath(cx, cy, outer, inner, start, end) {
    const point = (radius, angle) => [cx + radius * Math.sin(angle), cy - radius * Math.cos(angle)];
    const large = end - start > Math.PI ? 1 : 0;
    const [x1, y1] = point(outer, start);
    const [x2, y2] = point(outer, end);
    const [x3, y3] = point(inner, end);
    const [x4, y4] = point(inner, start);
    return `M${x1},${y1} A${outer},${outer} 0 ${large} 1 ${x2},${y2} L${x3},${y3} A${inner},${inner} 0 ${large} 0 ${x4},${y4} Z`;
}

export default function AllocationWidget({ editing, onHide }) {
    const { settings, update } = useSettings();
    const { rows, totals } = usePortfolioRows();
    const [hovered, setHovered] = useState(null);
    const by = settings.allocationBy;
    const theme = settings.theme === "light" ? "light" : "dark";

    const slices = useMemo(() => {
        const sums = new Map();
        for (const row of rows) {
            if (!(row.marketValue > 0)) continue;
            const name = GROUPINGS[by](row);
            sums.set(name, (sums.get(name) || 0) + row.marketValue);
        }
        const sorted = [...sums.entries()].sort((a, b) => b[1] - a[1]);
        const top = sorted.slice(0, 5);
        const rest = sorted.slice(5).reduce((sum, [, value]) => sum + value, 0);
        // Assign colors by name (alphabetical among the shown slices) so re-sorting never repaints.
        const names = top.map(([name]) => name).sort();
        const list = top.map(([name, value]) => ({ name, value, color: SLOTS[theme][names.indexOf(name)] }));
        if (rest > 0) list.push({ name: `Other (${sorted.length - 5})`, value: rest, color: OTHER[theme] });
        return list;
    }, [rows, by, theme]);

    const total = slices.reduce((sum, slice) => sum + slice.value, 0);
    let angle = 0;
    const gap = slices.length > 1 ? 0.025 : 0;
    const arcs = slices.map((slice) => {
        const sweep = (slice.value / total) * Math.PI * 2;
        const arc = { ...slice, start: angle + gap / 2, end: angle + sweep - gap / 2 };
        angle += sweep;
        return arc;
    });
    const focus = hovered != null ? arcs[hovered] : null;

    const actions = (
        <Segmented
            size="sm"
            value={by}
            onChange={(allocationBy) => update({ allocationBy })}
            options={[
                { value: "holding", label: "Ticker" },
                { value: "type", label: "Type" },
                { value: "account", label: "Account" },
            ]}
        />
    );

    return (
        <Widget title="Allocation" icon={PieChart} editing={editing} onHide={onHide} actions={actions}>
            {total === 0 ? (
                <Empty icon={PieChart} title="Nothing priced yet" />
            ) : (
                <div className="flex h-full items-center gap-4">
                    <svg viewBox="0 0 120 120" className="h-full max-h-44 w-auto shrink-0" role="img" aria-label="Portfolio allocation">
                        {arcs.map((arc, index) => (
                            <path
                                key={arc.name}
                                d={arcPath(60, 60, hovered === index ? 58 : 56, 38, arc.start, Math.max(arc.end, arc.start + 0.001))}
                                fill={arc.color}
                                opacity={hovered == null || hovered === index ? 1 : 0.45}
                                onMouseEnter={() => setHovered(index)}
                                onMouseLeave={() => setHovered(null)}
                                className="cursor-default transition-opacity"
                            />
                        ))}
                        <text x="60" y="56" textAnchor="middle" className="fill-[rgb(var(--muted))] text-[7px]">
                            {focus ? focus.name : "Total"}
                        </text>
                        <text x="60" y="68" textAnchor="middle" className="num fill-[rgb(var(--fg))] text-[10px] font-semibold">
                            {focus ? `${((focus.value / total) * 100).toFixed(1)}%` : money(totals.value, { hidden: settings.hideBalances, compact: true })}
                        </text>
                    </svg>
                    <ul className="min-w-0 flex-1 space-y-1">
                        {arcs.map((arc, index) => (
                            <li
                                key={arc.name}
                                onMouseEnter={() => setHovered(index)}
                                onMouseLeave={() => setHovered(null)}
                                className={`flex items-center gap-2 rounded px-1 py-0.5 text-xs ${hovered === index ? "bg-raised" : ""}`}
                            >
                                <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: arc.color }} />
                                <span className="min-w-0 flex-1 truncate text-fg/90">{arc.name}</span>
                                <span className="num text-muted">{money(arc.value, { hidden: settings.hideBalances, compact: true })}</span>
                                <span className="num w-12 text-right font-medium text-fg">{((arc.value / total) * 100).toFixed(1)}%</span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </Widget>
    );
}
