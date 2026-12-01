import { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { Button } from "../../components/ui"
import { EARLIEST_DATE, LATEST_DATE, isUsableDate, DATE_RANGE_MESSAGE } from "../../dateLimits"
import { fetchRecord } from "../templatesData"
import { withRecordRoute } from "../recordRoute"
import { inputClass } from "../templateClasses"
import Select from "../../components/Select"

const NOTE_MAX = 1000
const pad = (n) => String(n).padStart(2, "0")
// A stored instant as the local value a datetime-local input shows
const toLocalInput = (instant) => {
    if (!instant) return ""
    const d = new Date(instant)
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/**
 * In the task panel of a follow-up (a task linked to a record, such as a
 * customer): who it's for, an in-app reminder for the assignee (email
 * reminders are a later feature), and a note on how it ended. `config` is the
 * definition's followUps: an activity also has its own fields (type, channel),
 * kept in tasks.template_fields. `onSave` is the panel's own save, resolving
 * to an error message or null.
 */
export default function FollowUpTaskSection({ task, config = null, canEdit, onSave }) {
    const [, setSearchParams] = useSearchParams()
    const [record, setRecord] = useState(null)
    const [remindAt, setRemindAt] = useState(toLocalInput(task.remind_at))
    const [note, setNote] = useState(task.completion_note ?? "")
    const [message, setMessage] = useState(null)
    const [isSaving, setIsSaving] = useState(false)

    useEffect(() => {
        let active = true
        fetchRecord(task.record_id).then(({ data }) => { if (active) setRecord(data) })
        return () => { active = false }
    }, [task.record_id])

    const save = async (changes) => {
        setIsSaving(true)
        const error = await onSave(changes)
        setIsSaving(false)
        setMessage(error || null)
    }
    const saveReminder = (value) => {
        setRemindAt(value)
        if (value && !isUsableDate(value)) { setMessage(DATE_RANGE_MESSAGE); return }
        save({ remind_at: value ? new Date(value).toISOString() : null })
    }
    const openRecord = () => setSearchParams((prev) => {
        const next = withRecordRoute(prev, { kind: "profile", id: task.record_id })
        next.delete("task_id")
        return next
    })
    const savedNote = task.completion_note ?? ""
    const ownFields = config ? config.fields ?? [] : []
    const ownValues = task.template_fields ?? {}
    const saveOwnField = (key, value) => {
        const next = { ...ownValues, [key]: value || undefined }
        save({ template_fields: JSON.parse(JSON.stringify(next)) })
    }

    return (
        <section aria-label={config?.label ?? "Follow-up"} className="mt-5 pt-4 border-t border-line space-y-4">
            <div>
                <p className="text-caption text-muted mb-1">For</p>
                <button type="button" className="inline-flex items-start gap-1.5 text-ui text-white text-left hover:underline underline-offset-2 cursor-pointer" onClick={openRecord}>
                    <span className="material-symbols-outlined text-[16px] text-muted mt-0.5" aria-hidden="true">link</span>
                    {record ? `${record.title} (${record.record_key})` : "Open the record"}
                </button>
            </div>
            {ownFields.map((field) => (
                <div key={field.key}>
                    <label htmlFor={`work-item-${field.key}`} className="block text-caption text-muted mb-1">{field.label}</label>
                    <Select id={`work-item-${field.key}`} disabled={!canEdit || isSaving} className={inputClass(false)} value={ownValues[field.key] ?? ""} onChange={(e) => saveOwnField(field.key, e.target.value)}>
                        {!field.required && <option value="">None</option>}
                        {field.required && !ownValues[field.key] && <option value="">{`Pick a ${field.label.toLowerCase()}`}</option>}
                        {field.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </Select>
                </div>
            ))}
            <div>
                <label htmlFor="follow-up-remind-at" className="block text-caption text-muted mb-1">Reminder (in the bell)</label>
                <input
                    id="follow-up-remind-at"
                    type="datetime-local"
                    min={`${EARLIEST_DATE}T00:00`}
                    max={`${LATEST_DATE}T23:59`}
                    className={`${inputClass(false)} [color-scheme:dark]`}
                    value={remindAt}
                    disabled={!canEdit || isSaving}
                    onChange={(e) => saveReminder(e.target.value)}
                />
                <p className="text-caption text-faint mt-1">Shows to the assignee when the time comes. Email reminders come later.</p>
            </div>
            <div>
                <label htmlFor="follow-up-note" className="block text-caption text-muted mb-1">Completion note</label>
                <textarea
                    id="follow-up-note"
                    rows={3}
                    maxLength={NOTE_MAX}
                    className={`${inputClass(false)} resize-y`}
                    placeholder="How did it go?"
                    value={note}
                    disabled={!canEdit || isSaving}
                    onChange={(e) => setNote(e.target.value)}
                />
                {canEdit && note !== savedNote && (
                    <div className="flex justify-end gap-2 mt-2">
                        <Button size="sm" variant="ghost" onClick={() => setNote(savedNote)}>Cancel</Button>
                        <Button size="sm" variant="primary" isLoading={isSaving} onClick={() => save({ completion_note: note.trim() || null })}>Save note</Button>
                    </div>
                )}
            </div>
            {message && <p role="alert" className="text-caption text-danger">{message}</p>}
        </section>
    )
}
