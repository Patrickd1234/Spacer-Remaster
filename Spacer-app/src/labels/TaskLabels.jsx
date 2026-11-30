import { useState } from "react"
import { LABEL_NAME_MAX, labelChipClass, labelNameError, labelNameKey, labelsByIds, nextLabelColor } from "./labelRules"

// One label as a small coloured chip. onRemove adds an × button.
export function LabelChip({ label, onRemove }) {
    return (
        <span className={`inline-flex items-center gap-1 max-w-[160px] px-2 py-[1px] rounded-full border text-[10px] font-semibold ${labelChipClass(label.color)}`}>
            <span className="truncate">{label.name}</span>
            {onRemove && (
                <button type="button" onClick={onRemove} aria-label={`Remove label ${label.name}`} className="hover:opacity-70 cursor-pointer leading-none">
                    <span className="material-symbols-outlined text-[12px]">close</span>
                </button>
            )}
        </span>
    )
}

// A task's labels on a board card (read-only)
export function LabelChips({ labelIds, labels }) {
    const shown = labelsByIds(labelIds, labels)
    if (shown.length === 0) return null
    return (
        <div className="flex flex-wrap gap-1 mb-xs">
            {shown.map((l) => <LabelChip key={l.id} label={l} />)}
        </div>
    )
}

// The task panel's Labels section. People who can edit the task add and remove
// labels, and can create a new one by typing a name that doesn't exist yet.
// onToggle(label, isOn) and onCreate(name, color) resolve to an error message or null.
export function TaskLabelsSection({ labelIds, labels, canEdit, onToggle, onCreate }) {
    const [open, setOpen] = useState(false)
    const [query, setQuery] = useState("")
    const [error, setError] = useState("")
    const [busy, setBusy] = useState(false)
    const current = labelsByIds(labelIds, labels)
    const onTask = new Set(labelIds)

    const typed = query.trim()
    const matches = labels.filter((l) => labelNameKey(l.name).includes(labelNameKey(typed)))
    const canCreate = typed && !labelNameError(typed, labels)

    const run = async (action) => {
        setBusy(true)
        setError("")
        const message = await action()
        setBusy(false)
        if (message) setError(message)
        return !message
    }

    const toggle = (label) => run(() => onToggle(label, !onTask.has(label.id)))
    const create = async () => {
        if (await run(() => onCreate(typed, nextLabelColor(labels)))) setQuery("")
    }
    const close = () => { setOpen(false); setQuery(""); setError("") }

    return (
        <div>
            <h3 className="font-label-md text-muted uppercase tracking-wider mb-sm flex items-center gap-xs">
                <span className="material-symbols-outlined text-[16px]">sell</span>
                Labels
            </h3>
            <div className="relative flex flex-wrap items-center gap-1.5">
                {current.length === 0 && !canEdit && <p className="text-xs text-muted/70 italic">No labels.</p>}
                {current.map((l) => (
                    <LabelChip key={l.id} label={l} onRemove={canEdit && !busy ? () => toggle(l) : undefined} />
                ))}
                {canEdit && (
                    <button
                        type="button"
                        onClick={() => (open ? close() : setOpen(true))}
                        aria-expanded={open}
                        className="inline-flex items-center gap-1 px-2 py-[1px] rounded-full border border-dashed border-line text-[10px] font-semibold text-muted hover:text-white hover:border-accent-ink cursor-pointer"
                    >
                        <span className="material-symbols-outlined text-[12px]">add</span>
                        {current.length === 0 ? "Add a label" : "Add"}
                    </button>
                )}
                {open && (
                    <>
                        <div className="fixed inset-0 z-40" onClick={close}></div>
                        <div className="absolute left-0 top-full mt-1 w-64 bg-surface1 border border-line rounded-lg shadow-xl z-[70] p-2 space-y-2">
                            <input
                                autoFocus
                                value={query}
                                maxLength={LABEL_NAME_MAX}
                                onChange={(e) => { setQuery(e.target.value); setError("") }}
                                onKeyDown={(e) => {
                                    if (e.key === "Escape") close()
                                    if (e.key === "Enter" && canCreate && !busy) { e.preventDefault(); create() }
                                }}
                                placeholder="Find or create a label"
                                aria-label="Find or create a label"
                                className="w-full bg-panel border border-line rounded-md px-2 py-1.5 text-xs text-white focus:outline-none focus:border-accent-ink"
                            />
                            <div className="max-h-48 overflow-y-auto space-y-0.5">
                                {matches.map((l) => (
                                    <button
                                        key={l.id}
                                        type="button"
                                        disabled={busy}
                                        onClick={() => toggle(l)}
                                        aria-pressed={onTask.has(l.id)}
                                        className="w-full flex items-center justify-between gap-2 px-2 py-1 rounded hover:bg-line text-left cursor-pointer disabled:opacity-60"
                                    >
                                        <LabelChip label={l} />
                                        {onTask.has(l.id) && <span className="material-symbols-outlined text-[14px] text-accent-ink">check</span>}
                                    </button>
                                ))}
                                {matches.length === 0 && !canCreate && <p className="text-[11px] text-muted px-2 py-1">No labels yet. Type a name to create one.</p>}
                            </div>
                            {canCreate && (
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={create}
                                    className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded bg-line/60 hover:bg-line text-xs text-white cursor-pointer disabled:opacity-60"
                                >
                                    <span className="material-symbols-outlined text-[14px]">add</span>
                                    <span className="truncate">Create “{typed}”</span>
                                </button>
                            )}
                        </div>
                    </>
                )}
            </div>
            {error && <p role="alert" className="text-[11px] text-error mt-1">{error}</p>}
        </div>
    )
}
