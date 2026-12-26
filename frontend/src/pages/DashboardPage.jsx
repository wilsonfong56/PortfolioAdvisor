import React, { useContext, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Responsive, WidthProvider } from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import { Check, CheckCircle2, Info, LayoutGrid, Plus, RotateCcw, X } from "lucide-react";
import { PortfolioContext } from "../components/PortfolioContext.jsx";
import { Button, MenuItem, MenuLabel, Popover } from "../components/ui/index.jsx";
import { useSettings } from "../settings.jsx";
import AccountsWidget from "../widgets/AccountsWidget.jsx";
import AllocationWidget from "../widgets/AllocationWidget.jsx";
import AssistantWidget from "../widgets/AssistantWidget.jsx";
import ChartWidget from "../widgets/ChartWidget.jsx";
import ContributionWidget from "../widgets/ContributionWidget.jsx";
import HoldingsWidget from "../widgets/HoldingsWidget.jsx";
import IndicesWidget from "../widgets/IndicesWidget.jsx";
import MoversWidget from "../widgets/MoversWidget.jsx";
import NewsWidget from "../widgets/NewsWidget.jsx";
import SetupsWidget from "../widgets/SetupsWidget.jsx";
import SentimentWidget from "../widgets/SentimentWidget.jsx";
import SummaryWidget from "../widgets/SummaryWidget.jsx";
import WatchlistWidget from "../widgets/WatchlistWidget.jsx";

const Grid = WidthProvider(Responsive);

// Every widget the dashboard can show, with its default place on a 12-column grid
// (x, y, w, h in grid cells; one row is ROW_HEIGHT pixels).
const WIDGETS = {
    summary: { label: "Summary", component: SummaryWidget, place: { x: 0, y: 0, w: 7, h: 6 }, min: { minW: 4, minH: 5 } },
    contribution: { label: "What moved today", component: ContributionWidget, place: { x: 7, y: 0, w: 5, h: 6 }, min: { minW: 3, minH: 5 } },
    holdings: { label: "Holdings", component: HoldingsWidget, place: { x: 0, y: 6, w: 8, h: 13 }, min: { minW: 4, minH: 5 } },
    allocation: { label: "Allocation", component: AllocationWidget, place: { x: 8, y: 6, w: 4, h: 7 }, min: { minW: 3, minH: 5 } },
    accounts: { label: "Accounts", component: AccountsWidget, place: { x: 8, y: 13, w: 4, h: 6 }, min: { minW: 3, minH: 4 } },
    chart: { label: "Chart", component: ChartWidget, place: { x: 0, y: 19, w: 8, h: 12 }, min: { minW: 4, minH: 7 } },
    setups: { label: "Setups in your holdings", component: SetupsWidget, place: { x: 8, y: 19, w: 4, h: 12 }, min: { minW: 3, minH: 5 } },
    assistant: { label: "Assistant", component: AssistantWidget, place: { x: 8, y: 31, w: 4, h: 12 }, min: { minW: 3, minH: 7 } },
    watchlist: { label: "Watchlist", component: WatchlistWidget, place: { x: 0, y: 31, w: 3, h: 9 }, min: { minW: 2, minH: 4 } },
    news: { label: "News", component: NewsWidget, place: { x: 3, y: 31, w: 5, h: 9 }, min: { minW: 3, minH: 4 } },
    movers: { label: "Today's movers (%)", component: MoversWidget, place: { x: 8, y: 31, w: 4, h: 6 }, min: { minW: 3, minH: 4 } },
    sentiment: { label: "Fear & Greed", component: SentimentWidget, place: { x: 0, y: 40, w: 6, h: 6 }, min: { minW: 3, minH: 5 } },
    indices: { label: "Indices", component: IndicesWidget, place: { x: 6, y: 40, w: 6, h: 4 }, min: { minW: 3, minH: 3 } },
};
const COLS = { lg: 12, md: 10, sm: 6, xs: 1 };
const BREAKPOINTS = { lg: 1200, md: 960, sm: 640, xs: 0 };
const ROW_HEIGHT = 30;

// The default layout for each breakpoint: md squeezes the 12 columns into 10,
// sm and xs stack widgets full width in their default order.
function defaultLayouts(ids) {
    const lg = ids.map((id) => ({ i: id, ...WIDGETS[id].place, ...WIDGETS[id].min }));
    const md = lg.map((item) => ({ ...item, x: Math.round((item.x * 10) / 12), w: Math.max(Math.round((item.w * 10) / 12), 2), minW: Math.min(item.minW, 10) }));
    const stack = (cols) => {
        let y = 0;
        return [...lg]
            .sort((a, b) => a.y - b.y || a.x - b.x)
            .map((item) => {
                // On narrow screens the summary's four numbers wrap into two rows.
                const h = item.i === "summary" ? 8 : item.h;
                const placed = { ...item, x: 0, y, w: cols, h, minW: Math.min(item.minW, cols) };
                y += h;
                return placed;
            });
    };
    return { lg, md, sm: stack(6), xs: stack(1) };
}

export default function DashboardPage() {
    const { settings, update, reset } = useSettings();
    const { finishConnect, connectResult, dismissConnectResult } = useContext(PortfolioContext);
    const [searchParams, setSearchParams] = useSearchParams();
    const [editing, setEditing] = useState(false);
    const hidden = settings.hiddenWidgets || [];
    const visible = Object.keys(WIDGETS).filter((id) => !hidden.includes(id));

    // SnapTrade's Connection Portal returns here with ?broker=connected.
    useEffect(() => {
        if (searchParams.get("broker")) {
            finishConnect();
            setSearchParams({}, { replace: true });
        }
    }, [searchParams, setSearchParams, finishConnect]);

    // The saved layout, minus hidden widgets, plus defaults for any widget it lacks.
    const layouts = useMemo(() => {
        const defaults = defaultLayouts(visible);
        const saved = settings.dashboardLayout || {};
        const result = {};
        for (const breakpoint of Object.keys(COLS)) {
            const savedItems = (saved[breakpoint] || []).filter((item) => visible.includes(item.i));
            // With no saved layout, use the default places as they are; otherwise widgets
            // the saved layout lacks (newly added or re-shown) go to the bottom.
            const missing = defaults[breakpoint]
                .filter((item) => !savedItems.some((savedItem) => savedItem.i === item.i))
                .map((item) => (savedItems.length ? { ...item, y: Infinity } : item));
            result[breakpoint] = [...savedItems.map((item) => ({ ...item, ...WIDGETS[item.i].min, minW: Math.min(WIDGETS[item.i].min.minW, COLS[breakpoint]) })), ...missing];
        }
        return result;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [settings.dashboardLayout, visible.join(",")]);

    const hide = (id) => update({ hiddenWidgets: [...hidden, id] });
    const show = (id) => update({ hiddenWidgets: hidden.filter((item) => item !== id) });
    const hiddenList = Object.keys(WIDGETS).filter((id) => hidden.includes(id));

    return (
        <div className="px-5 pb-8 pt-4">
            <div className="mb-1 flex items-center justify-between gap-2 px-1">
                <div>
                    <h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
                    <p className="text-sm text-muted">
                        {editing ? "Drag widgets by their title bar, resize from the corner, hide what you don't use." : "Click a holding to chart it and see its news."}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    {editing && (
                        <>
                            <Popover
                                width="w-48"
                                trigger={({ toggle }) => (
                                    <Button size="sm" onClick={toggle} disabled={hiddenList.length === 0}>
                                        <Plus size={13} /> Add widget
                                    </Button>
                                )}
                            >
                                {({ close }) => (
                                    <>
                                        <MenuLabel>Hidden widgets</MenuLabel>
                                        {hiddenList.map((id) => (
                                            <MenuItem
                                                key={id}
                                                onClick={() => {
                                                    show(id);
                                                    close();
                                                }}
                                            >
                                                {WIDGETS[id].label}
                                            </MenuItem>
                                        ))}
                                    </>
                                )}
                            </Popover>
                            <Button size="sm" variant="ghost" onClick={() => reset(["dashboardLayout", "hiddenWidgets"])}>
                                <RotateCcw size={13} /> Reset
                            </Button>
                        </>
                    )}
                    <Button size="sm" variant={editing ? "primary" : "outline"} onClick={() => setEditing(!editing)}>
                        {editing ? <Check size={13} /> : <LayoutGrid size={13} />}
                        {editing ? "Done" : "Customize"}
                    </Button>
                </div>
            </div>
            {connectResult && (
                <div
                    role="status"
                    className={`mx-1 mt-2 flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${
                        connectResult === "linked" ? "border-up/30 bg-up/10" : "border-line bg-raised"
                    }`}
                >
                    {connectResult === "linked" ? (
                        <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-up" />
                    ) : (
                        <Info size={16} className="mt-0.5 shrink-0 text-muted" />
                    )}
                    <span className="flex-1 text-fg">
                        {connectResult === "linked"
                            ? "Brokerage linked. Your holdings are below."
                            : "No brokerage was linked. If you left SnapTrade before finishing, click Connect brokerage to try again."}
                    </span>
                    <button onClick={dismissConnectResult} aria-label="Dismiss" className="text-muted hover:text-fg">
                        <X size={14} />
                    </button>
                </div>
            )}
            <Grid
                className={editing ? "editing" : ""}
                layouts={layouts}
                breakpoints={BREAKPOINTS}
                cols={COLS}
                rowHeight={ROW_HEIGHT}
                margin={[16, 16]}
                containerPadding={[0, 8]}
                isDraggable={editing}
                isResizable={editing}
                draggableHandle=".widget-drag"
                resizeHandles={["se"]}
                onLayoutChange={(_current, all) => {
                    if (editing) update({ dashboardLayout: all, hiddenWidgets: hidden });
                }}
            >
                {visible.map((id) => {
                    const Component = WIDGETS[id].component;
                    return (
                        <div key={id}>
                            <Component editing={editing} onHide={() => hide(id)} />
                        </div>
                    );
                })}
            </Grid>
        </div>
    );
}
