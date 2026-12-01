// Building blocks of the Settings page (docs/DESIGN_SYSTEM.md, "Settings and
// Profile"): the side menu, a section, and one setting per row with its
// label on the left and its control on the right, like Jira and monday.

import { useEffect, useRef } from "react"
import { SETTINGS_GROUPS, sectionsInGroup } from "./settingsSections"

const FOCUS_RING = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ink/50"

/** The side menu on wide screens; a scrolling row of the same links on phones. */
export function SettingsNav({ value, onChange }) {
    const navRef = useRef(null)
    // On phones the row scrolls: keep the open section in view (a link can open the last one)
    useEffect(() => {
        navRef.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest", inline: "nearest" })
    }, [value])

    return (
        <nav ref={navRef} aria-label="Settings" className="lg:sticky lg:top-6">
            <div className="flex lg:flex-col gap-1 lg:gap-5 overflow-x-auto -mx-4 px-4 lg:mx-0 lg:px-0 pb-1 lg:pb-0">
                {SETTINGS_GROUPS.map((group) => (
                    <div key={group.id} className="flex lg:flex-col gap-1 lg:gap-0.5 shrink-0">
                        <p className="hidden lg:block px-2.5 pb-1.5 text-caption font-semibold uppercase tracking-wider text-faint">{group.label}</p>
                        {sectionsInGroup(group.id).map((section) => {
                            const isCurrent = section.id === value
                            return (
                                <button
                                    key={section.id}
                                    type="button"
                                    aria-current={isCurrent ? "page" : undefined}
                                    onClick={() => onChange(section.id)}
                                    className={`h-8 px-2.5 shrink-0 flex items-center gap-2.5 rounded-lg text-ui font-medium whitespace-nowrap transition-colors cursor-pointer ${FOCUS_RING} ${isCurrent
                                        ? "bg-accent/10 text-accent-ink"
                                        : "text-soft hover:text-white hover:bg-line/60"}`}
                                >
                                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{section.icon}</span>
                                    {section.label}
                                </button>
                            )
                        })}
                    </div>
                ))}
            </div>
        </nav>
    )
}

/** One section: its heading, a one-line description, then its groups of rows. */
export function SettingsSection({ title, description = null, children }) {
    return (
        <section aria-labelledby="settings-section-title" className="space-y-6 motion-safe:animate-fade-in">
            <div>
                <h2 id="settings-section-title" className="text-heading font-semibold text-white tracking-tight">{title}</h2>
                {description && <p className="text-ui text-muted mt-1">{description}</p>}
            </div>
            {children}
        </section>
    )
}

/**
 * A titled group of rows in one bordered panel, divided by hairlines.
 * tone "danger" gives it a red edge (leaving, deleting).
 */
export function SettingsGroup({ title = null, tone = "default", children }) {
    const border = tone === "danger" ? "border-danger/30" : "border-line"
    return (
        <div className="space-y-2">
            {title && <h3 className={`text-small font-semibold ${tone === "danger" ? "text-danger" : "text-soft"}`}>{title}</h3>}
            <div className={`rounded-xl border ${border} bg-panel divide-y divide-line`}>{children}</div>
        </div>
    )
}

/**
 * One setting: label and description on the left, its control on the right
 * (under it on phones). `htmlFor` ties the label to a field in the control.
 * `isStacked` puts a wide control (a form, a logo picker) under the label.
 */
export function SettingRow({ label, description = null, htmlFor = undefined, isStacked = false, children }) {
    const Label = htmlFor ? "label" : "p"
    return (
        <div className={`px-4 sm:px-5 py-4 flex gap-3 ${isStacked ? "flex-col" : "flex-col sm:flex-row sm:items-center sm:justify-between sm:gap-6"}`}>
            <div className="min-w-0 sm:max-w-md">
                <Label htmlFor={htmlFor} className="block text-body font-medium text-white">{label}</Label>
                {description && <p className="text-small text-muted mt-0.5">{description}</p>}
            </div>
            <div className={isStacked ? "" : "shrink-0"}>{children}</div>
        </div>
    )
}

/** An on/off switch; `label` names it for screen readers (the row shows it). */
export function Switch({ isOn, onChange, label, disabled = false }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={Boolean(isOn)}
            aria-label={label}
            disabled={disabled}
            onClick={() => onChange(!isOn)}
            className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS_RING} ${isOn ? "bg-accent" : "bg-line-strong"}`}
        >
            <span
                aria-hidden="true"
                className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-[#ffffff] shadow-sm transition-transform ${isOn ? "translate-x-4" : "translate-x-0"}`}
            />
        </button>
    )
}

/** A quiet "Coming soon" tag for features that aren't built yet. */
export function ComingSoonTag() {
    return <span className="inline-flex items-center h-6 px-2 rounded-md border border-line text-caption font-medium text-muted">Coming soon</span>
}

/** Text field styling shared by the Settings forms. */
export const SETTINGS_INPUT_CLASS = "w-full h-9 bg-field border border-line rounded-lg px-3 text-body text-white placeholder:text-faint focus:outline-none focus:border-accent-ink transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
