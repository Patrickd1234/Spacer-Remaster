import { useState } from "react"
import Select from "../../components/Select"
import { EARLIEST_DATE, LATEST_DATE } from "../../dateLimits"
import { inputClass } from "../templateClasses"
import { ToneChip } from "./TemplateParts"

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

/** The input for one template field; `people` [{ id, name }] for person fields */
export default function RecordFieldInput({ field, value, onChange, onBlur, error, people = [], isDisabled = false }) {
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
                    {field.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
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
        case "tags":
            input = <TagsInput id={id} value={value} onChange={onChange} isDisabled={isDisabled} describedBy={describedBy} />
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
        <div className={field.type === "longtext" || field.type === "tags" ? "sm:col-span-2" : ""}>
            <label htmlFor={id} className="block text-small text-soft mb-1.5">
                {field.label}
                {field.required && <span className="text-danger" aria-hidden="true"> *</span>}
            </label>
            {input}
            {error && <p id={errorId} className="text-caption text-danger mt-1">{error}</p>}
        </div>
    )
}
