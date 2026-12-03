import { IconButton, Button } from "../../components/ui"
import { EMPTY_STEP, STEP_LIMITS } from "../templateEngine"
import { inputClass } from "../templateClasses"

const COLUMNS = "sm:grid-cols-[2rem_minmax(0,1.2fr)_minmax(0,0.8fr)_minmax(0,1.2fr)_auto]"

/**
 * A test case's steps on the form: one row per step with its action, test
 * data (optional) and expected result; add, move up or down, remove. An empty
 * list shows one blank row; rows left blank aren't saved (normalizeSteps).
 */
export function StepsInput({ id, field, value, onChange, isDisabled, describedBy, hasError }) {
    const rows = value.length ? value : [EMPTY_STEP]
    const max = field.maxItems ?? STEP_LIMITS.maxItems
    const update = (index, key, text) => onChange(rows.map((step, i) => (i === index ? { ...step, [key]: text } : step)))
    const move = (index, by) => {
        const next = [...rows]
        const [step] = next.splice(index, 1)
        next.splice(index + by, 0, step)
        onChange(next)
    }
    const remove = (index) => onChange(rows.filter((_, i) => i !== index))
    const cell = `${inputClass(hasError)} min-h-9`
    // Long steps grow with their text where the browser can (field-sizing), else they can be resized
    const area = `${cell} resize-y [field-sizing:content] min-h-[4.25rem] max-h-60`
    const caption = "sm:hidden text-caption text-muted -mb-1"

    return (
        <div id={id} tabIndex={-1} role="group" aria-label={field.label} aria-describedby={describedBy} className="space-y-2">
            <div className={`hidden sm:grid ${COLUMNS} gap-2 px-1 text-caption text-muted`} aria-hidden="true">
                <span>#</span><span>Test step *</span><span>Test data</span><span>Expected result *</span><span className="w-[5.5rem]" />
            </div>
            <ol className="space-y-2">
                {rows.map((step, i) => {
                    const n = i + 1
                    return (
                        <li key={i} className={`grid grid-cols-1 ${COLUMNS} gap-2 items-start rounded-lg sm:rounded-none border border-line sm:border-0 p-2 sm:p-0`}>
                            <span className="text-small text-muted tabular-nums pt-2 sm:text-center"><span className="sm:hidden">Step </span>{n}</span>
                            <span className={caption} aria-hidden="true">Test step *</span>
                            <textarea rows={2} aria-label={`Step ${n} action`} placeholder="e.g. Enter the amount and select Continue" maxLength={STEP_LIMITS.action} disabled={isDisabled}
                                className={area} value={step.action ?? ""} onChange={(e) => update(i, "action", e.target.value)} />
                            <span className={caption} aria-hidden="true">Test data</span>
                            <input aria-label={`Step ${n} test data`} placeholder="e.g. 100.00" maxLength={STEP_LIMITS.data} disabled={isDisabled}
                                className={cell} value={step.data ?? ""} onChange={(e) => update(i, "data", e.target.value)} />
                            <span className={caption} aria-hidden="true">Expected result *</span>
                            <textarea rows={2} aria-label={`Step ${n} expected result`} placeholder="e.g. The confirmation screen shows the amount and fee" maxLength={STEP_LIMITS.expected} disabled={isDisabled}
                                className={area} value={step.expected ?? ""} onChange={(e) => update(i, "expected", e.target.value)} />
                            <span className="flex items-center gap-0.5 pt-0.5">
                                <IconButton icon="arrow_upward" size="sm" label={`Move step ${n} up`} disabled={isDisabled || i === 0} onClick={() => move(i, -1)} />
                                <IconButton icon="arrow_downward" size="sm" label={`Move step ${n} down`} disabled={isDisabled || i === rows.length - 1} onClick={() => move(i, 1)} />
                                <IconButton icon="delete" size="sm" label={`Remove step ${n}`} disabled={isDisabled || rows.length === 1} onClick={() => remove(i)} />
                            </span>
                        </li>
                    )
                })}
            </ol>
            <div className="flex items-center gap-3">
                <Button size="sm" icon="add" disabled={isDisabled || rows.length >= max} onClick={() => onChange([...rows, EMPTY_STEP])}>Add test step</Button>
                <span className="text-caption text-muted">{rows.length} of at most {max}</span>
            </div>
        </div>
    )
}

/** A test case's steps as a read-only table: #, step, test data, expected result */
export function StepsTable({ steps }) {
    if (!steps?.length) return <p className="text-small text-muted">No steps yet.</p>
    return (
        <div className="overflow-x-auto -mx-1">
            <table className="w-full text-left text-ui">
                <thead className="text-caption text-muted">
                    <tr>
                        <th scope="col" className="px-2 py-2 font-medium w-8">#</th>
                        <th scope="col" className="px-2 py-2 font-medium">Test step</th>
                        <th scope="col" className="px-2 py-2 font-medium">Test data</th>
                        <th scope="col" className="px-2 py-2 font-medium">Expected result</th>
                    </tr>
                </thead>
                <tbody>
                    {steps.map((step, i) => (
                        <tr key={i} className="border-t border-line/60 align-top">
                            <td className="px-2 py-2.5 text-muted tabular-nums">{i + 1}</td>
                            <td className="px-2 py-2.5 text-white whitespace-pre-line min-w-[12rem]">{step.action}</td>
                            <td className="px-2 py-2.5 text-soft whitespace-pre-line min-w-[8rem]">{step.data || <span className="text-faint">—</span>}</td>
                            <td className="px-2 py-2.5 text-soft whitespace-pre-line min-w-[12rem]">{step.expected}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    )
}
