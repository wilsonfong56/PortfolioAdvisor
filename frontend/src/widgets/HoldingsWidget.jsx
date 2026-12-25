import React, { useContext, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowDown, ArrowUp, Columns3, Layers, MoreHorizontal, Plus, Table2, Wallet } from "lucide-react";
import { PortfolioContext } from "../components/PortfolioContext.jsx";
import { Button, Empty, IconButton, MenuItem, MenuLabel, Modal, Popover, Segmented, Switch, Widget, inputClass } from "../components/ui/index.jsx";
import { usePortfolioRows } from "../lib/portfolio.js";
import { money, percent, quantity, tone } from "../lib/format.js";
import { HOLDING_COLUMNS, useSettings } from "../settings.jsx";

const SYMBOL_PATTERN = /^[A-Z][A-Z0-9.-]{0,9}$/;

// A gain cell: the chosen unit ($ or %) on top, the other one small underneath.
function Gain({ amount, pct, unit, hidden }) {
    const dollars = money(amount, { hidden, signed: true });
    const percents = percent(pct);
    return (
        <div className={tone(amount)}>
            <div>{unit === "percent" ? percents : dollars}</div>
            <div className="text-2xs opacity-80">{unit === "percent" ? dollars : percents}</div>
        </div>
    );
}

// One entry per optional column: how to sort it and how to draw its cell.
// The Today and Total gain columns show and sort by the unit picked in the header.
function columnSpecs(hidden, unit) {
    return {
        source: {
            sort: (row) => row.account || row.source,
            cell: (row) => (
                <div className="min-w-0">
                    <div className="truncate text-fg/90">{row.source === "manual" ? "Manual" : row.source}</div>
                    {row.accountName && <div className="truncate text-2xs text-faint">{row.accountName}</div>}
                </div>
            ),
            align: "left",
        },
        quantity: {
            sort: (row) => row.shares,
            cell: (row) => (row.shares == null ? "—" : row.kind === "option" ? `${quantity(row.shares)} ct` : quantity(row.shares)),
        },
        avgCost: {
            sort: (row) => row.average_cost,
            cell: (row) => <PerUnit value={row.average_cost} multiplier={row.multiplier} hidden={false} />,
        },
        price: {
            sort: (row) => row.price,
            cell: (row) => <PerUnit value={row.price} multiplier={row.multiplier} hidden={false} />,
        },
        marketValue: { sort: (row) => row.marketValue, cell: (row) => <span className="font-medium text-fg">{money(row.marketValue, { hidden })}</span> },
        dayChange: {
            sort: (row) => (unit === "percent" ? row.dayPercent : row.dayChange),
            cell: (row) => <Gain amount={row.dayChange} pct={row.dayPercent} unit={unit} hidden={hidden} />,
        },
        totalGain: {
            sort: (row) => (unit === "percent" ? row.totalPercent : row.totalGain),
            cell: (row) => <Gain amount={row.totalGain} pct={row.totalPercent} unit={unit} hidden={hidden} />,
        },
        weight: {
            sort: (row) => row.weight,
            cell: (row) =>
                row.weight == null ? (
                    "—"
                ) : (
                    <div className="flex items-center justify-end gap-2">
                        <div className="h-1 w-10 overflow-hidden rounded-full bg-raised">
                            <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(row.weight, 100)}%` }} />
                        </div>
                        <span className="w-11 text-right">{row.weight.toFixed(1)}%</span>
                    </div>
                ),
        },
    };
}

// Options are quoted per share; show the per-contract amount underneath.
function PerUnit({ value, multiplier }) {
    return (
        <div>
            <div>{money(value)}</div>
            {multiplier > 1 && value != null && <div className="text-2xs text-faint">{money(value * multiplier)}/ct</div>}
        </div>
    );
}

const GROUPS = {
    none: { label: "No grouping", key: () => "" },
    account: { label: "Account", key: (row) => (row.source === "manual" ? "Manual" : [row.source, row.accountName].filter(Boolean).join(" · ")) },
    type: { label: "Asset type", key: (row) => row.assetType },
};

function AddHoldingModal({ onClose }) {
    const { addManualHolding } = useContext(PortfolioContext);
    const [form, setForm] = useState({ symbol: "", shares: "", price: "" });
    const [error, setError] = useState(null);
    const submit = (event) => {
        event.preventDefault();
        const symbol = form.symbol.trim().toUpperCase();
        const shares = parseFloat(form.shares);
        const price = parseFloat(form.price);
        if (!SYMBOL_PATTERN.test(symbol)) return setError("Enter a ticker symbol like AAPL.");
        if (!(shares > 0) || !(price > 0)) return setError("Shares and price must be positive numbers.");
        addManualHolding(symbol, shares, price);
        onClose();
    };
    return (
        <Modal title="Add a holding" onClose={onClose}>
            <form onSubmit={submit} className="space-y-3">
                <label className="block text-xs text-muted">
                    Ticker
                    <input autoFocus className={`${inputClass} mt-1 font-mono uppercase`} value={form.symbol} onChange={(e) => setForm({ ...form, symbol: e.target.value })} placeholder="AAPL" />
                </label>
                <div className="grid grid-cols-2 gap-3">
                    <label className="block text-xs text-muted">
                        Shares
                        <input className={`${inputClass} mt-1`} inputMode="decimal" value={form.shares} onChange={(e) => setForm({ ...form, shares: e.target.value })} placeholder="10" />
                    </label>
                    <label className="block text-xs text-muted">
                        Price paid per share
                        <input className={`${inputClass} mt-1`} inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="190.00" />
                    </label>
                </div>
                {error && <p className="text-xs text-down">{error}</p>}
                <p className="text-2xs text-faint">Manual holdings are saved in this browser. Adding a ticker you already hold averages the cost.</p>
                <div className="flex justify-end gap-2 pt-1">
                    <Button type="button" variant="ghost" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button type="submit" variant="primary">
                        Add holding
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

function SellModal({ holding, onClose }) {
    const { sellManualHolding } = useContext(PortfolioContext);
    const [shares, setShares] = useState("");
    const amount = parseFloat(shares);
    const valid = amount > 0 && amount <= holding.shares + 1e-9;
    return (
        <Modal title={`Sell ${holding.symbol}`} onClose={onClose}>
            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    if (!valid) return;
                    sellManualHolding(holding.symbol, amount);
                    onClose();
                }}
                className="space-y-3"
            >
                <label className="block text-xs text-muted">
                    Shares to sell (you hold {quantity(holding.shares)})
                    <input autoFocus className={`${inputClass} mt-1`} inputMode="decimal" value={shares} onChange={(e) => setShares(e.target.value)} />
                </label>
                <p className="text-2xs text-faint">This only changes the record in this browser; no trade is placed.</p>
                <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={() => setShares(String(holding.shares))}>
                        All
                    </Button>
                    <Button type="submit" variant="primary" disabled={!valid}>
                        Record sale
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

function SyncNotice() {
    const { syncNotice, dismissSyncNotice, removeManualHoldings } = useContext(PortfolioContext);
    if (!syncNotice) return null;
    const { removedDemo, removedDuplicates, notInBrokerage } = syncNotice;
    if (!removedDemo.length && !removedDuplicates.length && !notInBrokerage.length) return null;
    return (
        <div className="mx-3 mt-3 space-y-1 rounded-lg border border-accent/30 bg-accent/10 p-2.5 text-xs text-fg/90">
            {removedDemo.length > 0 && <p>Removed the demo holdings ({removedDemo.join(", ")}) now that a brokerage is connected.</p>}
            {removedDuplicates.length > 0 && (
                <p>
                    Removed manual {removedDuplicates.join(", ")}: your brokerage reports {removedDuplicates.length === 1 ? "it" : "them"}, so it would have been counted twice.
                </p>
            )}
            {notInBrokerage.length > 0 && (
                <p>
                    Your brokerage doesn't report manual {notInBrokerage.join(", ")}. Keep {notInBrokerage.length === 1 ? "it" : "them"} if held elsewhere, or{" "}
                    <button className="font-medium text-accent underline" onClick={() => removeManualHoldings(notInBrokerage)}>
                        remove {notInBrokerage.length === 1 ? "it" : "them"}
                    </button>
                    .
                </p>
            )}
            <button className="text-muted underline" onClick={dismissSyncNotice}>
                Dismiss
            </button>
        </div>
    );
}

export default function HoldingsWidget({ editing, onHide }) {
    const { settings, update } = useSettings();
    const { broker, loadDemoHoldings, removeManualHoldings, connectBrokerage, connecting, connectError } = useContext(PortfolioContext);
    const { rows } = usePortfolioRows();
    const navigate = useNavigate();
    const [adding, setAdding] = useState(false);
    const [selling, setSelling] = useState(null);
    const unit = settings.gainUnit === "percent" ? "percent" : "dollar";
    const specs = columnSpecs(settings.hideBalances, unit);
    const columns = HOLDING_COLUMNS.filter((column) => settings.columns[column.id]);
    const cellPadding = settings.density === "compact" ? "py-1.5" : "py-3";

    const groups = useMemo(() => {
        const { key, direction } = settings.sort;
        const pick = key === "symbol" ? (row) => row.label.title : specs[key]?.sort || (() => 0);
        const sorted = [...rows].sort((a, b) => {
            const left = pick(a);
            const right = pick(b);
            if (left == null && right == null) return 0;
            if (left == null) return 1;
            if (right == null) return -1;
            const order = typeof left === "string" ? left.localeCompare(right) : left - right;
            return direction === "asc" ? order : -order;
        });
        const groupKey = (GROUPS[settings.groupBy] || GROUPS.none).key;
        const map = new Map();
        for (const row of sorted) {
            const name = groupKey(row);
            if (!map.has(name)) map.set(name, []);
            map.get(name).push(row);
        }
        return [...map.entries()].map(([name, members]) => ({
            name,
            rows: members,
            value: members.reduce((sum, row) => sum + (row.marketValue || 0), 0),
            day: members.reduce((sum, row) => sum + (row.dayChange || 0), 0),
            gain: members.reduce((sum, row) => sum + (row.totalGain || 0), 0),
        }));
        // specs depends on hideBalances (no effect on order) and the gain unit
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rows, settings.sort, settings.groupBy, unit]);

    const sortBy = (key) =>
        update((previous) => ({
            sort: { key, direction: previous.sort.key === key && previous.sort.direction === "desc" ? "asc" : "desc" },
        }));

    const header = (id, label, align = "right") => {
        const active = settings.sort.key === id;
        const Arrow = settings.sort.direction === "asc" ? ArrowUp : ArrowDown;
        return (
            <th key={id} className={`whitespace-nowrap px-3 py-2 font-medium ${align === "left" ? "text-left" : "text-right"}`}>
                <button onClick={() => sortBy(id)} className={`inline-flex items-center gap-1 hover:text-fg ${active ? "text-fg" : ""}`}>
                    {label}
                    {active && <Arrow size={11} />}
                </button>
            </th>
        );
    };

    const actions = (
        <>
            <span title="Show today's change and total gain in dollars or percent, and sort by it" className="mr-1">
                <Segmented
                    value={unit}
                    onChange={(gainUnit) => update({ gainUnit })}
                    options={[
                        { value: "dollar", label: "$" },
                        { value: "percent", label: "%" },
                    ]}
                />
            </span>
            <Popover
                width="w-48"
                trigger={({ toggle, open }) => (
                    <IconButton label="Group rows" onClick={toggle} active={open || settings.groupBy !== "none"}>
                        <Layers size={14} />
                    </IconButton>
                )}
            >
                {({ close }) => (
                    <>
                        <MenuLabel>Group by</MenuLabel>
                        {Object.entries(GROUPS).map(([key, group]) => (
                            <MenuItem
                                key={key}
                                onClick={() => {
                                    update({ groupBy: key });
                                    close();
                                }}
                            >
                                <span className={`h-1.5 w-1.5 rounded-full ${settings.groupBy === key ? "bg-accent" : "bg-transparent"}`} />
                                {group.label}
                            </MenuItem>
                        ))}
                    </>
                )}
            </Popover>
            <Popover
                width="w-52"
                trigger={({ toggle, open }) => (
                    <IconButton label="Choose columns" onClick={toggle} active={open}>
                        <Columns3 size={14} />
                    </IconButton>
                )}
            >
                <MenuLabel>Columns</MenuLabel>
                {HOLDING_COLUMNS.map((column) => (
                    <div key={column.id} className="flex items-center justify-between px-2.5 py-1.5 text-sm">
                        {column.label}
                        <Switch
                            checked={settings.columns[column.id]}
                            onChange={(on) => update((previous) => ({ columns: { ...previous.columns, [column.id]: on } }))}
                            label={`Show ${column.label} column`}
                        />
                    </div>
                ))}
            </Popover>
            <Button size="sm" variant="ghost" onClick={() => setAdding(true)}>
                <Plus size={13} /> Add
            </Button>
        </>
    );

    return (
        <Widget title="Holdings" icon={Table2} editing={editing} onHide={onHide} actions={actions} padded={false}>
            <SyncNotice />
            {rows.length === 0 ? (
                <Empty icon={Wallet} title="No holdings yet">
                    <div className="mt-2 flex flex-wrap justify-center gap-2">
                        {broker.available && (
                            <Button size="sm" variant="primary" onClick={connectBrokerage} disabled={connecting}>
                                {connecting ? "Opening SnapTrade…" : "Connect a brokerage"}
                            </Button>
                        )}
                        <Button size="sm" onClick={() => setAdding(true)}>
                            Add manually
                        </Button>
                        <Button size="sm" variant="ghost" onClick={loadDemoHoldings}>
                            Try a demo portfolio
                        </Button>
                    </div>
                </Empty>
            ) : (
                <table className="num w-full text-[13px]">
                    <thead className="sticky top-0 z-10 bg-surface text-xs font-medium text-muted shadow-[0_1px_0_rgb(var(--line))]">
                        <tr>
                            {header("symbol", "Holding", "left")}
                            {columns.map((column) => header(column.id, column.label, specs[column.id].align))}
                            <th className="w-8" />
                        </tr>
                    </thead>
                    <tbody>
                        {groups.map((group) => (
                            <React.Fragment key={group.name || "all"}>
                                {group.name && (
                                    <tr className="bg-raised/60">
                                        <td colSpan={columns.length + 2} className="px-3 py-1.5">
                                            <div className="flex items-center justify-between text-2xs">
                                                <span className="font-semibold text-muted">
                                                    {group.name} <span className="font-normal text-faint">· {group.rows.length}</span>
                                                </span>
                                                <span className="flex gap-4">
                                                    <span className="text-fg">{money(group.value, { hidden: settings.hideBalances })}</span>
                                                    <span className={tone(group.day)}>
                                                        {unit === "percent" && group.value - group.day
                                                            ? percent((group.day / (group.value - group.day)) * 100)
                                                            : money(group.day, { hidden: settings.hideBalances, signed: true })}{" "}
                                                        today
                                                    </span>
                                                </span>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                                {group.rows.map((row) => (
                                    <tr
                                        key={row.id}
                                        onClick={() => row.chartSymbol && update({ focusSymbol: row.chartSymbol })}
                                        className={`cursor-pointer border-b border-line/60 last:border-0 hover:bg-raised/60 ${
                                            row.chartSymbol && settings.focusSymbol === row.chartSymbol ? "bg-accent/5" : ""
                                        }`}
                                    >
                                        <td className={`px-3 ${cellPadding}`}>
                                            <button
                                                onClick={(event) => {
                                                    event.stopPropagation();
                                                    if (row.chartSymbol) navigate(`/research/${row.chartSymbol}`);
                                                }}
                                                className="text-left"
                                            >
                                                <div className="whitespace-nowrap text-[14px] font-semibold text-fg hover:text-accent">{row.label.title}</div>
                                                {row.label.subtitle && <div className="whitespace-nowrap text-2xs text-faint">{row.label.subtitle}</div>}
                                            </button>
                                        </td>
                                        {columns.map((column) => (
                                            <td
                                                key={column.id}
                                                className={`whitespace-nowrap px-3 ${cellPadding} ${specs[column.id].align === "left" ? "max-w-[10rem] text-left" : "text-right"} text-fg/80`}
                                            >
                                                {specs[column.id].cell(row)}
                                            </td>
                                        ))}
                                        <td className="pr-2 text-right" onClick={(event) => event.stopPropagation()}>
                                            {row.source === "manual" && (
                                                <Popover
                                                    width="w-36"
                                                    trigger={({ toggle }) => (
                                                        <IconButton label={`Actions for ${row.symbol}`} onClick={toggle} className="h-6 w-6">
                                                            <MoreHorizontal size={14} />
                                                        </IconButton>
                                                    )}
                                                >
                                                    {({ close }) => (
                                                        <>
                                                            <MenuItem
                                                                onClick={() => {
                                                                    setSelling(row);
                                                                    close();
                                                                }}
                                                            >
                                                                Record a sale
                                                            </MenuItem>
                                                            <MenuItem danger onClick={() => removeManualHoldings([row.symbol])}>
                                                                Remove
                                                            </MenuItem>
                                                        </>
                                                    )}
                                                </Popover>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </React.Fragment>
                        ))}
                    </tbody>
                </table>
            )}
            {adding && <AddHoldingModal onClose={() => setAdding(false)} />}
            {selling && <SellModal holding={selling} onClose={() => setSelling(null)} />}
        </Widget>
    );
}
