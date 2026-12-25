import React from "react";
import { useNavigate } from "react-router-dom";
import { Activity } from "lucide-react";
import { Empty, Widget } from "../components/ui/index.jsx";
import { usePortfolioRows } from "../lib/portfolio.js";
import { money, percent } from "../lib/format.js";
import { useSettings } from "../settings.jsx";

// Today's % change per holding as bars either side of zero, biggest moves first.
export default function MoversWidget({ editing, onHide }) {
    const { settings } = useSettings();
    const navigate = useNavigate();
    const { rows } = usePortfolioRows();
    const movers = rows
        .filter((row) => row.dayPercent != null)
        .sort((a, b) => Math.abs(b.dayPercent) - Math.abs(a.dayPercent))
        .slice(0, 8)
        .sort((a, b) => b.dayPercent - a.dayPercent);
    const scale = Math.max(...movers.map((row) => Math.abs(row.dayPercent)), 1);

    return (
        <Widget title="Today's movers" icon={Activity} editing={editing} onHide={onHide}>
            {movers.length === 0 ? (
                <Empty icon={Activity} title="No price changes yet" />
            ) : (
                <ul className="space-y-1">
                    {movers.map((row) => {
                        const width = `${(Math.abs(row.dayPercent) / scale) * 50}%`;
                        const up = row.dayPercent >= 0;
                        return (
                            <li key={row.id}>
                                <button
                                    onClick={() => row.chartSymbol && navigate(`/research/${row.chartSymbol}`)}
                                    title={`${row.label.title}: ${percent(row.dayPercent)} (${money(row.dayChange, { hidden: settings.hideBalances, signed: true })})`}
                                    className="grid w-full grid-cols-[6.5rem_1fr_3.5rem] items-center gap-2 rounded px-1 py-0.5 text-xs hover:bg-raised"
                                >
                                    <span className="truncate text-left font-semibold text-fg">{row.label.title}</span>
                                    <span className="relative h-3">
                                        <span className="absolute inset-y-0 left-1/2 w-px bg-line" />
                                        <span
                                            className={`absolute inset-y-0 ${up ? "left-1/2 rounded-r bg-up" : "right-1/2 rounded-l bg-down"}`}
                                            style={{ width }}
                                        />
                                    </span>
                                    <span className="num text-right text-fg">{percent(row.dayPercent)}</span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </Widget>
    );
}
