import { useState } from "react"
import Select from "../../components/Select"
import { Button, InfoTip } from "../../components/ui"
import { EARLIEST_DATE, LATEST_DATE } from "../../dateLimits"
import { inputClass } from "../templateClasses"
import { ToneChip } from "./TemplateParts"
import ImageFieldInput from "./ImageFieldInput"
import { StepsInput } from "./StepsField"
import { quickAddValues, useRecordRefs } from "../bi/recordRefsContext"
import { defaultValues, toRecordRow } from "../templateEngine"
import { createRecord } from "../templatesData"

// Words typed and added with Enter or a comma; Backspace in the empty box removes the last
function TagsInput({ id, value, onChange, isDisabled, describedBy }) {
    const [draft, setDraft] = useState("")
    const add = () => {
        const tag = draft.trim()
        if (tag && !value.some((t) => t.toLowerCase() === tag.toLowerCase())) onChange([...value, tag])
        setDraft("")
    }
    return (
        <div>
            <input
                id={id}
                className={inputClass(false)}
                value={draft}
                maxLength={40}
                disabled={isDisabled}
                aria-describedby={describedBy}
                placeholder="Add a tag and press Enter"
                onChange={(e) => setDraft(e.target.value)}
                onBlur={add}
                onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add() }
                    else if (e.key === "Backspace" && !draft && value.length > 0) onChange(value.slice(0, -1))
                }}
            />
            {value.length > 0 && (
                <ul className="flex flex-wrap gap-1.5 mt-2" aria-label="Tags">
                    {value.map((tag) => (
                        <li key={tag}>
                            <ToneChip tone="purple">
                                {tag}
                                {!isDisabled && (
                                    <button type="button" aria-label={`Remove ${tag}`} className="ml-1 -mr-1 cursor-pointer opacity-80 hover:opacity-100" onClick={() => onChange(value.filter((t) => t !== tag))}>
                                        <span className="material-symbols-outlined text-[14px] align-middle" aria-hidden="true">close</span>
                                    </button>
                                )}
                            </ToneChip>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}

// Several options picked by toggling chips (a campaign's channels)
function MultiChoiceInput({ id, field, value, onChange, isDisabled, describedBy, hasError }) {
    const picked = new Set(value)
    const toggle = (option) => onChange(picked.has(option) ? value.filter((v) => v !== option) : [...value, option])
    return (
        <div id={id} role="group" aria-describedby={describedBy} aria-label={field.label} className={`flex flex-wrap gap-2 rounded-lg ${hasError ? "ring-1 ring-danger/70 p-1" : ""}`}>
            {field.options.map((option) => {
                const isOn = picked.has(option.value)
                return (
                    <button
                        key={option.value}
                        type="button"
                        aria-pressed={isOn}
                        disabled={isDisabled}
                        onClick={() => toggle(option.value)}
                        className={`h-8 px-3 rounded-lg border text-small font-medium transition-colors cursor-pointer disabled:opacity-60 ${isOn ? "border-accent-ink/60 bg-accent/10 text-white" : "border-line text-soft hover:text-white hover:bg-line/60"}`}
                    >
                        {isOn && <span className="material-symbols-outlined text-[14px] align-[-2px] mr-1" aria-hidden="true">check</span>}
                        {option.label}
                    </button>
                )
            })}
        </div>
    )
}

/**
 * Adds a record of the type a field points at, by name only, without leaving
 * the form (a new module while writing a test case), then picks it.
 */
function QuickAdd({ type, field, formValues, onAdded }) {
    const refs = useRecordRefs()
    const [name, setName] = useState(null) // null: closed
    const [message, setMessage] = useState(null)
    const [isSaving, setIsSaving] = useState(false)
    const noun = field.label.toLowerCase()
    const close = () => { setName(null); setMessage(null) }
    const add = async () => {
        const title = (name ?? "").trim()
        if (!title) { setMessage(`Enter the ${noun}'s name.`); return }
        // One that's already there is picked instead of added again
        const existing = refs.openOfType(type.key).find((r) => r.title.trim().toLowerCase() === title.toLowerCase())
        if (existing) { onAdded(existing); close(); return }
        setIsSaving(true)
        const row = toRecordRow(type, { ...defaultValues(type), ...quickAddValues(type, title, formValues) })
        const { data, error } = await createRecord(refs.projectId, type.key, row)
        setIsSaving(false)
        if (error) { setMessage(error); return }
        onAdded(data)
        refs.reload()
        close()
    }
    if (name === null) {
        return <Button size="sm" variant="ghost" icon="add" className="mt-1.5" onClick={() => setName("")}>{`New ${noun}`}</Button>
    }
    return (
        <div className="mt-2">
            <div className="flex gap-2">
                <label htmlFor={`${field.key}-new`} className="sr-only">{`New ${noun} name`}</label>
                <input id={`${field.key}-new`} autoFocus maxLength={type.fields.find((f) => f.key === type.titleField)?.maxLength ?? 200}
                    className={`${inputClass(Boolean(message))} flex-1`} placeholder={`New ${noun} name`} value={name}
                    onChange={(e) => { setName(e.target.value); setMessage(null) }}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add() } if (e.key === "Escape") { e.preventDefault(); close() } }} />
                <Button size="sm" variant="primary" isLoading={isSaving} onClick={add}>Add</Button>
                <Button size="sm" variant="ghost" onClick={close}>Cancel</Button>
            </div>
            {message && <p role="alert" className="text-caption text-danger mt-1">{message}</p>}
        </div>
    )
}

// A period, a business unit, a module: options from RecordRefsProvider,
// grouped when they say so; a module or category can be added right here
function RefSelect({ id, field, value, onChange, isDisabled, error, formValues }) {
    const refs = useRecordRefs()
    // Just added here: listed until the reload brings it in
    const [added, setAdded] = useState(null)
    const quickType = refs.projectId ? refs.quickAddType(field) : null
    const loaded = refs.optionsFor(field)
    const options = added && !loaded.some((o) => o.value === added.id) ? [...loaded, { value: added.id, label: added.title, group: null }] : loaded
    const groups = [...new Set(options.map((o) => o.group))]
    const render = (list) => list.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)
    const isMissing = value && !options.some((o) => o.value === value)
    const empty = !refs.isLoaded ? "Loading…" : options.length === 0 ? `No ${field.label.toLowerCase()} yet` : field.required ? `Select ${field.label.toLowerCase()}` : "None"
    const select = (
        <Select id={id} disabled={isDisabled} className={inputClass(error)} value={value} onChange={(e) => onChange(e.target.value)}>
            <option value="">{empty}</option>
            {/* An archived or other-frequency value stays listed while picked */}
            {isMissing && <option value={value}>{refs.labels.get(value) ?? "Not found"}</option>}
            {groups.length > 1 || groups[0] ? groups.map((g) => <optgroup key={g ?? "none"} label={g ?? ""}>{render(options.filter((o) => o.group === g))}</optgroup>) : render(options)}
        </Select>
    )
    if (!quickType || isDisabled) return select
    return (
        <>
            {select}
            <QuickAdd type={quickType} field={field} formValues={formValues} onAdded={(record) => { setAdded(record); onChange(record.id) }} />
        </>
    )
}

/** The input for one template field; `people` [{ id, name }] for person fields */
// projectId: where a picture field stores its upload (the workspace's covers folder);
// help: a help topic (help/helpTopics.js) shown as an ⓘ beside the label;
// lockedValues: choices this person may not pick (managers only), unless already set;
// formValues: the whole form's values (a module added here takes its Team Space)
export default function RecordFieldInput({ field, value, onChange, onBlur, error, people = [], isDisabled = false, projectId = null, help = null, lockedValues = null, savedValue = null, formValues = null }) {
    const id = `field-${field.key}`
    const errorId = `${id}-error`
    const describedBy = error ? errorId : undefined
    const common = { id, onBlur, disabled: isDisabled, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy }
    const onText = (e) => onChange(e.target.value)

    let input
    switch (field.type) {
        case "longtext":
            input = <textarea {...common} rows={field.maxLength > 1000 ? 4 : 3} maxLength={field.maxLength ?? 5000} className={`${inputClass(error)} resize-y`} value={value} onChange={onText} />
            break
        case "choice":
            input = (
                <Select id={id} disabled={isDisabled} className={inputClass(error)} value={value} onChange={onText}>
                    <option value="">{field.required ? `Select ${field.label.toLowerCase()}` : "None"}</option>
                    {field.options.map((o) => {
                        const isLocked = Boolean(lockedValues?.has(o.value)) && o.value !== savedValue
                        return <option key={o.value} value={o.value} disabled={isLocked}>{isLocked ? `${o.label} (managers only)` : o.label}</option>
                    })}
                </Select>
            )
            break
        case "user":
            input = (
                <Select id={id} disabled={isDisabled} className={inputClass(error)} value={value} onChange={onText}>
                    <option value="">{field.required ? "Select someone" : "No one"}</option>
                    {/* Someone no longer on the workspace stays listed while picked */}
                    {value && !people.some((p) => p.id === value) && <option value={value}>Someone outside the workspace</option>}
                    {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
            )
            break
        case "record":
        case "businessUnit":
            input = <RefSelect id={id} field={field} value={value} onChange={onChange} isDisabled={isDisabled} error={error} formValues={formValues} />
            break
        case "tags":
            input = <TagsInput id={id} value={value} onChange={onChange} isDisabled={isDisabled} describedBy={describedBy} />
            break
        case "image":
            input = <ImageFieldInput id={id} field={field} value={value} onChange={onChange} projectId={projectId} isDisabled={isDisabled} describedBy={describedBy} />
            break
        case "steps":
            input = <StepsInput id={id} field={field} value={Array.isArray(value) ? value : []} onChange={onChange} isDisabled={isDisabled} describedBy={describedBy} hasError={Boolean(error)} />
            break
        case "multichoice":
            input = <MultiChoiceInput id={id} field={field} value={value} onChange={onChange} isDisabled={isDisabled} describedBy={describedBy} hasError={Boolean(error)} />
            break
        case "boolean":
            input = <input {...common} type="checkbox" className="w-4 h-4 accent-[rgb(var(--c-accent))]" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />
            break
        case "date":
            input = <input {...common} type="date" min={EARLIEST_DATE} max={LATEST_DATE} className={`${inputClass(error)} [color-scheme:dark]`} value={value} onChange={onText} />
            break
        case "datetime":
            input = <input {...common} type="datetime-local" min={`${EARLIEST_DATE}T00:00`} max={`${LATEST_DATE}T23:59`} className={`${inputClass(error)} [color-scheme:dark]`} value={value} onChange={onText} />
            break
        case "number":
            input = <input {...common} type="number" min={field.min ?? 0} max={field.max} step="any" className={inputClass(error)} value={value} onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))} />
            break
        default: {
            const type = field.type === "email" ? "email" : field.type === "phone" ? "tel" : "text"
            input = <input {...common} type={type} maxLength={field.maxLength ?? 200} className={inputClass(error)} value={value} onChange={onText} autoComplete="off" />
        }
    }

    return (
        <div className={["longtext", "tags", "multichoice", "image", "steps"].includes(field.type) ? "sm:col-span-2" : ""}>
            <div className="flex items-center gap-1 mb-1.5">
                <label htmlFor={id} className="block text-small text-soft">
                    {field.label}
                    {field.required && <span className="text-danger" aria-hidden="true"> *</span>}
                </label>
                {help && <InfoTip topic={help} size="sm" />}
            </div>
            {input}
            {error && <p id={errorId} className="text-caption text-danger mt-1">{error}</p>}
        </div>
    )
}
