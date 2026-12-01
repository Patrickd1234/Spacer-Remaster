import { useState } from "react"
import Select from "../components/Select"
import { BUG_SEVERITIES, TASK_TYPES, severityOf, taskTypeOf } from "./taskTypes"

// A bug's severity as a small badge (board cards, the panel when read-only)
export function SeverityBadge({ severity }) {
    const s = severityOf(severity)
    if (!s) return null
    return (
        <span className={`inline-flex items-center px-1.5 py-[1px] rounded border text-micro font-semibold uppercase ${s.tone}`} title={`Severity: ${s.label} (${s.hint})`}>
            {s.label}
        </span>
    )
}

// The task panel's severity choice, for bugs
export function SeverityPicker({ severity, canEdit, onChange }) {
    if (!canEdit) return severity ? <SeverityBadge severity={severity} /> : null
    return (
        <Select
            aria-label="Bug severity"
            value={severity || ""}
            onChange={(e) => onChange(e.target.value || null)}
            className="px-md py-1.5 rounded border border-line/50 bg-surface1 text-xs font-semibold uppercase tracking-wider text-white cursor-pointer"
        >
            <option value="">Severity…</option>
            {BUG_SEVERITIES.map((s) => <option key={s.value} value={s.value}>{s.label} · {s.hint}</option>)}
        </Select>
    )
}

// The type's icon in its colour, e.g. on a board card. Screen readers hear the type's name.
export function TaskTypeIcon({ type, className = "text-[16px]" }) {
    const t = taskTypeOf(type)
    return (
        <span className={`material-symbols-outlined ${t.tone} ${className}`} title={t.label} aria-label={t.label} role="img">
            {t.icon}
        </span>
    )
}

// The task panel's type pill, a dropdown for people who can edit the task.
// Matches the priority pill beside it.
export function TaskTypePicker({ type, canEdit, onChange }) {
    const [open, setOpen] = useState(false)
    const current = taskTypeOf(type)
    const pill = "px-md py-1.5 rounded border border-line/50 bg-surface1 text-xs font-semibold uppercase tracking-wider flex items-center gap-xs"

    if (!canEdit) {
        return (
            <span className={`${pill} text-muted`}>
                <TaskTypeIcon type={current.value} className="text-body" />
                {current.label}
            </span>
        )
    }

    return (
        <div className="relative">
            <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-label={`Type: ${current.label}. Change type`}
                className={`${pill} text-white cursor-pointer hover:opacity-80 transition-opacity`}
                onClick={() => setOpen(!open)}
            >
                <TaskTypeIcon type={current.value} className="text-body" />
                {current.label}
            </button>
            {open && (
                <>
                    <div className="fixed inset-0 z-40" onClick={() => setOpen(false)}></div>
                    <div role="listbox" aria-label="Task type" className="font-body-md absolute left-0 top-full mt-1 w-36 bg-surface1 border border-line rounded-lg shadow-xl z-[70] overflow-hidden flex flex-col">
                        {TASK_TYPES.map((t) => (
                            <button
                                key={t.value}
                                type="button"
                                role="option"
                                aria-selected={t.value === current.value}
                                className={`text-left px-4 py-2 hover:bg-line transition-colors text-xs font-semibold uppercase cursor-pointer flex items-center gap-2 ${t.value === current.value ? "text-primary" : "text-white"}`}
                                onClick={() => {
                                    setOpen(false)
                                    if (t.value !== current.value) onChange(t.value)
                                }}
                            >
                                <TaskTypeIcon type={t.value} className="text-[16px]" />
                                {t.label}
                            </button>
                        ))}
                    </div>
                </>
            )}
        </div>
    )
}
