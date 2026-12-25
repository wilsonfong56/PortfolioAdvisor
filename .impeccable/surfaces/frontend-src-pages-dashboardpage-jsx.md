---
version: 1
slug: "frontend-src-pages-dashboardpage-jsx"
primary_target: "frontend/src/pages/DashboardPage.jsx"
related_targets: ["frontend/src/components/Shell.jsx"]
---

# Dashboard (app shell + Dashboard page)

Scope: app shell (sidebar, top bar) and the Dashboard page; Research and Markets inherit the shell and tokens. Mode: operate. Audience and job: see PRODUCT.md (everyday investors; "how am I doing?").
Constraints: keep drag/resize widgets, light/dark toggle with accent and gain-colour settings, the full holdings table.

## Direction contract

THESIS: The dashboard answers "how am I doing, and why" in one glance: the total, then the holdings that moved it in dollars. It refuses the dark trading-terminal default and every themed costume.

OWN-WORLD: Private-bank calm. A deep navy rail (#14213D) holds navigation; a cool grey ground with white cards carries the work; slate ink type in Source Sans 3 with tabular figures; one ink-navy accent for primary actions; a brass hairline marks the current page. Gains in a muted bank green and brick red. Dark theme is the same world at night: navy-black ground, the rail one step darker.

STORY: The visitor sees the total and the change since yesterday's close, reads which holdings caused it, then scans or sorts the holdings table, switches accounts in or out, or opens the assistant.

FIRST VIEWPORT: Navy rail left. Top row: a summary card (value at display size, change since yesterday's close, then total gain, cash, positions, and the account picker) beside the "What moved your total today" card (dollar contribution per holding as bars either side of a centre line, scaled to the largest move). Holdings table below, full width of the left column; allocation and accounts to the right. Primary action: Ask the assistant, top right.

FORM: grounded candidate "contribution" from the safer re-roll (round 2, user picked from the familiar lineup). seed:852b4fd52e0de3b8

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
