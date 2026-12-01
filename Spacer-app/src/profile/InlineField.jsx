import { useEffect, useRef, useState } from "react"
import { IconButton } from "../components/ui"
import Select from "../components/Select"

const FIELD_CLASS = "w-full bg-field border border-accent-ink/60 rounded-lg px-2.5 text-body text-white placeholder:text-faint focus:outline-none focus:border-accent-ink"

const HINTS = {
    textarea: "Ctrl + Enter to save, Esc to cancel",
    select: "Pick one to save, Esc to cancel",
    text: "Enter to save, Esc to cancel",
}

/**
 * A profile field you edit where it is, like Jira: it reads as text; a click
 * (or Enter on it) turns it into a field with Save and Cancel. Enter saves
 * (Ctrl/⌘ Enter in a long field; picking an option in a list), Escape
 * cancels. onSave(text) resolves to an error message, which keeps the field
 * open, or null once saved.
 * kind: "text" | "email" | "textarea" | "select" (with `options`).
 */
export default function InlineField({ id, label, value, placeholder, onSave, kind = "text", options = [], maxLength = undefined, canEdit = true, note = null }) {
    const [draft, setDraft] = useState(null) // null while not editing
    const [error, setError] = useState("")
    const [isSaving, setIsSaving] = useState(false)
    const viewRef = useRef(null)
    const isEditing = draft !== null

    // The field takes focus as it opens (the list's button, for a list)
    useEffect(() => {
        if (isEditing) document.getElementById(id)?.focus()
    }, [isEditing, id])

    const startEditing = () => {
        setError("")
        setDraft(value || "")
    }
    const stopEditing = () => {
        setDraft(null)
        setError("")
        // Back to the text, so keyboard users don't lose their place
        requestAnimationFrame(() => viewRef.current?.focus())
    }
    const save = async (next = draft) => {
        if (isSaving) return
        if (next.trim() === String(value || "").trim()) return stopEditing()
        setIsSaving(true)
        const failure = await onSave(next)
        setIsSaving(false)
        if (failure) setError(failure)
        else stopEditing()
    }
    const handleKeyDown = (e) => {
        // An open list (Select) already used this Escape to close itself
        if (e.defaultPrevented) return
        if (e.key === "Escape") {
            e.preventDefault()
            stopEditing()
        } else if (e.key === "Enter" && kind !== "select" && (kind !== "textarea" || e.ctrlKey || e.metaKey)) {
            e.preventDefault()
            save()
        }
    }

    const errorId = `${id}-error`
    const shown = kind === "select" ? options.find((o) => o.value === value)?.label || value : value
    const inputProps = {
        id,
        value: draft ?? "",
        placeholder,
        maxLength,
        disabled: isSaving,
        onChange: (e) => setDraft(e.target.value),
        "aria-invalid": Boolean(error) || undefined,
        "aria-describedby": error ? errorId : undefined,
    }

    return (
        <div className="group/field">
            {isEditing
                ? <label htmlFor={id} className="block text-small font-medium text-muted mb-1">{label}</label>
                : <p className="text-small font-medium text-muted mb-0.5">{label}</p>}

            {!isEditing && (
                <button
                    ref={viewRef}
                    type="button"
                    onClick={startEditing}
                    disabled={!canEdit}
                    aria-label={`${label}: ${shown || "not set"}. Edit`}
                    className={`-mx-2 w-[calc(100%+1rem)] min-h-9 px-2 py-1.5 rounded-lg flex items-start justify-between gap-2 text-left text-body transition-colors cursor-pointer disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ink/50 ${canEdit ? "hover:bg-line/50" : ""}`}
                >
                    <span className={`min-w-0 break-words ${kind === "textarea" ? "whitespace-pre-line" : ""} ${shown ? "text-white" : "text-faint"}`}>
                        {shown || placeholder}
                    </span>
                    {canEdit && (
                        <span className="material-symbols-outlined text-[16px] text-muted opacity-0 group-hover/field:opacity-100 group-focus-within/field:opacity-100 transition-opacity mt-0.5" aria-hidden="true">edit</span>
                    )}
                </button>
            )}

            {isEditing && (
                <div className="space-y-1.5" onKeyDown={handleKeyDown}>
                    {kind === "textarea" && <textarea rows={4} className={`${FIELD_CLASS} py-2 resize-y`} {...inputProps} />}
                    {kind === "select" && (
                        // Picking an option saves it at once, like a dropdown in Jira
                        <Select id={id} value={draft} disabled={isSaving} className={`${FIELD_CLASS} h-9`} onChange={(e) => { setDraft(e.target.value); save(e.target.value) }}>
                            {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </Select>
                    )}
                    {(kind === "text" || kind === "email") && <input type={kind} className={`${FIELD_CLASS} h-9`} {...inputProps} />}

                    <div className="flex items-start justify-between gap-2">
                        {error
                            ? <p id={errorId} role="alert" className="text-small text-danger pt-1">{error}</p>
                            : <p className="text-caption text-faint pt-1.5">{HINTS[kind] || HINTS.text}</p>}
                        <div className="flex gap-1 shrink-0">
                            {kind !== "select" && <IconButton icon="check" label="Save" variant="primary" size="sm" onClick={() => save()} disabled={isSaving} />}
                            <IconButton icon="close" label="Cancel" variant="secondary" size="sm" onClick={stopEditing} disabled={isSaving} />
                        </div>
                    </div>
                </div>
            )}

            {note && !isEditing && <div className="mt-1">{note}</div>}
        </div>
    )
}
