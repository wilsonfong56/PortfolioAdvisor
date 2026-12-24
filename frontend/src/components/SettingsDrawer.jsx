import React from "react";
import { Check, LogOut } from "lucide-react";
import { useAuth } from "./AuthGate.jsx";
import { ACCENTS, GAIN_COLORS, HOLDING_COLUMNS, useSettings } from "../settings.jsx";
import { Button, Drawer, Segmented, Switch } from "./ui/index.jsx";

function Row({ label, hint, children }) {
    return (
        <div className="flex items-center justify-between gap-4 py-2.5">
            <div>
                <div className="text-sm text-fg">{label}</div>
                {hint && <div className="text-2xs text-muted">{hint}</div>}
            </div>
            {children}
        </div>
    );
}

function Section({ title, children }) {
    return (
        <section className="border-b border-line px-4 py-3 last:border-0">
            <h3 className="mb-1 text-2xs font-semibold uppercase tracking-wider text-faint">{title}</h3>
            {children}
        </section>
    );
}

export default function SettingsDrawer({ open, onClose }) {
    const { settings, update, reset } = useSettings();
    const auth = useAuth();
    return (
        <Drawer open={open} onClose={onClose} title="Settings" subtitle="Saved in this browser." width="w-[360px]">
            <Section title="Appearance">
                <Row label="Theme">
                    <Segmented
                        value={settings.theme}
                        onChange={(theme) => update({ theme })}
                        options={[
                            { value: "dark", label: "Dark" },
                            { value: "light", label: "Light" },
                        ]}
                    />
                </Row>
                <Row label="Accent color">
                    <div className="flex gap-1.5">
                        {Object.entries(ACCENTS).map(([key, accent]) => (
                            <button
                                key={key}
                                title={accent.label}
                                aria-label={`${accent.label} accent`}
                                onClick={() => update({ accent: key })}
                                className="flex h-6 w-6 items-center justify-center rounded-full ring-offset-2 ring-offset-surface"
                                style={{ background: `rgb(${accent.rgb})`, boxShadow: settings.accent === key ? `0 0 0 2px rgb(${accent.rgb})` : "none" }}
                            >
                                {settings.accent === key && <Check size={13} className="text-white" />}
                            </button>
                        ))}
                    </div>
                </Row>
                <Row label="Gains and losses" hint="Blue / orange is easier to tell apart with red-green colorblindness.">
                    <Segmented
                        value={settings.gainColors}
                        onChange={(gainColors) => update({ gainColors })}
                        options={Object.entries(GAIN_COLORS).map(([value, option]) => ({ value, label: option.label }))}
                        size="sm"
                    />
                </Row>
                <Row label="Density">
                    <Segmented
                        value={settings.density}
                        onChange={(density) => update({ density })}
                        options={[
                            { value: "compact", label: "Compact" },
                            { value: "comfortable", label: "Comfortable" },
                        ]}
                    />
                </Row>
            </Section>
            <Section title="Privacy">
                <Row label="Hide balances" hint="Masks dollar amounts; percentages stay visible.">
                    <Switch checked={settings.hideBalances} onChange={(hideBalances) => update({ hideBalances })} label="Hide balances" />
                </Row>
            </Section>
            <Section title="Holdings table">
                {HOLDING_COLUMNS.map((column) => (
                    <Row key={column.id} label={column.label}>
                        <Switch
                            checked={settings.columns[column.id]}
                            onChange={(on) => update((previous) => ({ columns: { ...previous.columns, [column.id]: on } }))}
                            label={`Show ${column.label} column`}
                        />
                    </Row>
                ))}
            </Section>
            <Section title="Reset">
                <div className="flex flex-wrap gap-2 py-2">
                    <Button size="sm" onClick={() => reset(["dashboardLayout", "hiddenWidgets"])}>
                        Reset dashboard layout
                    </Button>
                    <Button size="sm" onClick={() => reset(["theme", "accent", "gainColors", "density", "columns", "sort", "groupBy"])}>
                        Reset appearance
                    </Button>
                </div>
            </Section>
            {auth.required && (
                <Section title="Access">
                    <Row label="Sign out" hint="You'll need the password to get back in.">
                        <Button size="sm" className="shrink-0 whitespace-nowrap" onClick={() => { onClose(); auth.signOut(); }}>
                            <LogOut size={13} /> Sign out
                        </Button>
                    </Row>
                </Section>
            )}
        </Drawer>
    );
}
