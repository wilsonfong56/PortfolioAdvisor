import React from "react";
import { useNavigate } from "react-router-dom";
import { Empty, Widget } from "../components/ui/index.jsx";
import { usePortfolioRows } from "../lib/portfolio.js";
import { money } from "../lib/format.js";
import { useSettings } from "../settings.jsx";

const MAX_ROWS = 6;

// Which holdings moved the total today, in dollars: gains to the right of the centre
// line, losses to the left, every bar on one scale (the largest move fills its half).
export default function ContributionWidget({ editing, onHide }) {
    const { settings } = useSettings();
    const navigate = useNavigate();
    const { rows, totals } = usePortfolioRows();
    const hidden = settings.hideBalances;

    const moved = rows.filter((row) => row.kind !== "cash" && row.dayChange != null);
    const biggest = [...moved].sort((a, b) => Math.abs(b.dayChange) - Math.abs(a.dayChange));
    const shown = biggest.slice(0, MAX_ROWS);
    const rest = biggest.slice(MAX_ROWS);
    const items = shown.map((row) => ({ id: row.id, name: row.label.title, value: row.dayChange, symbol: row.chartSymbol }));
    if (rest.length) {
        items.push({ id: "others", name: `${rest.length} other${rest.length > 1 ? "s" : ""}`, value: rest.reduce((sum, row) => sum + row.dayChange, 0) });
    }
    items.sort((a, b) => b.value - a.value);
    const scale = Math.max(...items.map((item) => Math.abs(item.value)), 0.01);
    const rose = moved.filter((row) => row.dayChange > 0).length;
    const fell = moved.filter((row) => row.dayChange < 0).length;

    return (
        <Widget
            title="What moved your total today"
            editing={editing}
            onHide={onHide}
            actions={<span className={`num text-sm font-semibold ${totals.day < 0 ? "text-down" : totals.day > 0 ? "text-up" : "text-muted"}`}>{money(totals.day, { hidden, signed: true })}</span>}
        >
            {items.length === 0 ? (
                <Empty title="Nothing has moved yet">Price changes show here once today's quotes arrive.</Empty>
            ) : (
                <div className="flex h-full flex-col">
                    <ul className="space-y-1">
                        {items.map((item) => {
                            const up = item.value >= 0;
                            const width = `${(Math.abs(item.value) / scale) * 50}%`;
                            const Row = item.symbol ? "button" : "div";
                            return (
                                <li key={item.id}>
                                    <Row
                                        {...(item.symbol ? { onClick: () => navigate(`/research/${item.symbol}`), title: `Open ${item.symbol}` } : {})}
                                        className={`grid w-full grid-cols-[minmax(0,8rem)_1fr_5.5rem] items-center gap-3 rounded-md px-1.5 py-1 text-sm ${item.symbol ? "hover:bg-raised" : ""}`}
                                    >
                                        <span className="truncate text-left font-semibold text-fg">{item.name}</span>
                                        <span className="relative h-3.5">
                                            <span className="absolute inset-y-[-3px] left-1/2 w-px bg-line" />
                                            <span
                                                className={`absolute inset-y-0 rounded-sm ${up ? "left-1/2 bg-up" : "right-1/2 bg-down"}`}
                                                style={{ width }}
                                            />
                                        </span>
                                        <span className={`num text-right font-semibold ${up ? "text-up" : "text-down"}`}>{money(item.value, { hidden, signed: true })}</span>
                                    </Row>
                                </li>
                            );
                        })}
                    </ul>
                    <p className="mt-auto pt-2 text-xs text-muted">
                        {rose} {rose === 1 ? "holding" : "holdings"} rose, {fell} fell. Cash doesn't move.
                    </p>
                </div>
            )}
        </Widget>
    );
}
