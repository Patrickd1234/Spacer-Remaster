import { useState } from "react"
import Select from "../components/Select"
import { TASK_TYPES } from "./taskTypes"

const SELECT = "bg-field border border-line rounded-lg px-2.5 py-1.5 text-xs text-soft focus:outline-none focus:border-accent-ink cursor-pointer"

// Shown above the list when tasks are ticked. Each menu applies to every
// ticked task at once. onUpdate(fields) and onAddLabel(labelId) resolve to an
// error message or null.
export default function BulkEditBar({ count, people, labels, onUpdate, onAddLabel, onClear }) {
    const [busy, setBusy] = useState(false)
    const [message, setMessage] = useState("")

    const run = async (action, done) => {
        setBusy(true)
        setMessage("")
        const error = await action()
        setBusy(false)
        setMessage(error || done)
    }
    const pick = (field) => (e) => {
        const value = e.target.value
        if (!value) return
        run(() => onUpdate({ [field]: value === "none" ? null : value }), `Updated ${count} task${count === 1 ? "" : "s"}.`)
    }

    return (
        <div className="flex items-center gap-2 flex-wrap px-3 py-2 rounded-xl border border-accent-ink/40 bg-[var(--primary-color)]/5" role="region" aria-label="Change selected tasks">
            <span className="text-xs font-semibold text-white mr-1">{count} selected</span>
            <Select aria-label="Set status" value="" onChange={pick("status")} disabled={busy} className={SELECT}>
                <option value="" disabled>Set status…</option>
                <option value="todo">To do</option>
                <option value="in_progress">In progress</option>
                <option value="done">Done</option>
            </Select>
            <Select aria-label="Set priority" value="" onChange={pick("priority")} disabled={busy} className={SELECT}>
                <option value="" disabled>Set priority…</option>
                <option value="low">Low</option>
                <option value="medium">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
            </Select>
            <Select aria-label="Set type" value="" onChange={pick("type")} disabled={busy} className={SELECT}>
                <option value="" disabled>Set type…</option>
                {TASK_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Select>
            <Select aria-label="Assign to" value="" onChange={pick("assignee_id")} disabled={busy} className={SELECT}>
                <option value="" disabled>Assign to…</option>
                <option value="none">Nobody</option>
                {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
            {labels.length > 0 && (
                <Select
                    aria-label="Add a label"
                    value=""
                    disabled={busy}
                    onChange={(e) => e.target.value && run(() => onAddLabel(e.target.value), `Labelled ${count} task${count === 1 ? "" : "s"}.`)}
                    className={SELECT}
                >
                    <option value="" disabled>Add label…</option>
                    {labels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </Select>
            )}
            <button type="button" onClick={onClear} className="ml-auto text-xs text-muted hover:text-white cursor-pointer">Clear selection</button>
            {message && <p role="status" className="basis-full text-[11px] text-soft">{message}</p>}
        </div>
    )
}
