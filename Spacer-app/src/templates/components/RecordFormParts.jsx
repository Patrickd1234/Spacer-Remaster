import Select from "../../components/Select"
import { Button } from "../../components/ui"
import { EARLIEST_DATE, LATEST_DATE } from "../../dateLimits"
import { inputClass } from "../templateClasses"
import { followUpTitle, managerOnlyOptions, reviewOnEditRule } from "../templateRecordView"
import { fieldHelp } from "../fieldHelp"
import RecordFieldInput from "./RecordFieldInput"

/**
 * "Someone else saved this", "this email is already used" and "saving sends
 * this approved test case back for review" above a record form
 */
export function RecordFormNotices({ form, recordType, onOpenRecord, canManage = false }) {
    const duplicateLabel = form.duplicateRule && recordType.fields.find((f) => f.key === form.duplicateRule.field)?.label.toLowerCase()
    const review = form.isReadOnly ? null : reviewOnEditRule(recordType, form.loaded, canManage)
    return (
        <>
            {review && (
                <div role="note" className="flex items-start gap-2 rounded-lg border border-info/40 bg-info/10 px-3 py-2 text-small text-info">
                    <span className="material-symbols-outlined text-[18px] leading-5" aria-hidden="true">rate_review</span>
                    <span>{review.message}</span>
                </div>
            )}
            {form.isStale && (
                <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-small text-warning">
                    <span className="flex-1 min-w-[200px]">Someone else saved this record after you opened it. Reload to see their version; your unsaved changes will be lost.</span>
                    <Button size="sm" icon="refresh" onClick={form.reload}>Reload</Button>
                </div>
            )}
            {form.duplicate && (
                <div role="status" className="flex flex-wrap items-center gap-3 rounded-lg border border-info/40 bg-info/10 px-3 py-2 text-small text-info">
                    <span className="flex-1 min-w-[200px]">
                        {form.duplicateRule.mode === "block"
                            ? `${form.duplicate.record_key} “${form.duplicate.title}” already has this name. Use that one, or another name.`
                            : `${form.duplicate.record_key} “${form.duplicate.title}” already has this ${duplicateLabel}. Save again to add this one anyway.`}
                    </span>
                    {onOpenRecord && <Button size="sm" onClick={() => onOpenRecord(form.duplicate.id)}>Open it</Button>}
                </div>
            )}
        </>
    )
}

/** The parent record a child belongs to (an interaction's customer) */
export function ParentPicker({ form, parentType, choices }) {
    return (
        <div>
            <label htmlFor="field-parent_record_id" className="block text-small text-soft mb-1.5">
                {parentType.label}<span className="text-danger" aria-hidden="true"> *</span>
            </label>
            <Select id="field-parent_record_id" disabled={form.isReadOnly} className={inputClass(form.errors.parent_record_id)} value={form.parentId} onChange={(e) => form.changeParent(e.target.value)}>
                <option value="">{`Select ${parentType.label.toLowerCase()}`}</option>
                {choices.map((c) => <option key={c.id} value={c.id}>{`${c.title} (${c.record_key})`}</option>)}
            </Select>
            {form.errors.parent_record_id && <p className="text-caption text-danger mt-1">{form.errors.parent_record_id}</p>}
        </div>
    )
}

/** The inputs of some fields, two to a row */
// recordType: for the ⓘ that explain some fields (fieldHelp.js) and the
// values only managers set; canManage: whether this person is one
export function FieldGrid({ form, fields, people, recordType = null, canManage = true }) {
    const saved = form.loaded ? form.loaded : null
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {fields.map((field) => (
                <RecordFieldInput
                    key={field.key}
                    field={field}
                    value={form.values[field.key]}
                    error={form.errors[field.key]}
                    people={people}
                    projectId={form.projectId}
                    help={recordType ? fieldHelp(recordType, field) : null}
                    lockedValues={managerOnlyOptions(recordType, field, canManage)}
                    savedValue={saved && field.key === recordType?.statusField ? saved.status : null}
                    formValues={form.values}
                    isDisabled={form.isReadOnly || form.isSaving}
                    onChange={(value) => form.setValue(field.key, value)}
                    // A duplicate is looked for when the field is left, and again on save
                    onBlur={form.duplicateRule?.field === field.key && !form.isReadOnly ? () => form.checkDuplicate() : undefined}
                />
            ))}
        </div>
    )
}

const FieldError = ({ id, children }) => (children ? <p id={id} className="text-caption text-danger mt-1">{children}</p> : null)

/**
 * The follow-up a new record can come with (recordType.newFollowUp): a date
 * only (Add Customer: the follow-up is named after the customer), or a
 * switch, a date and a name (Log Interaction's Next Steps).
 */
export function FollowUpFields({ form, recordType }) {
    const config = recordType.newFollowUp
    if (!form.offersFollowUp || !config) return null
    const { followUp, setFollowUp, errors } = form
    const dateInput = (
        <div>
            <label htmlFor="field-follow_up_date" className="block text-small text-soft mb-1.5">{config.isOptional ? "Follow-up date" : config.label}</label>
            <input
                id="field-follow_up_date"
                type="date"
                min={EARLIEST_DATE}
                max={LATEST_DATE}
                className={`${inputClass(errors.follow_up_date)} [color-scheme:dark]`}
                value={followUp.dueDate}
                disabled={form.isSaving}
                aria-invalid={errors.follow_up_date ? true : undefined}
                aria-describedby={errors.follow_up_date ? "follow-up-date-error" : undefined}
                onChange={(e) => setFollowUp({ dueDate: e.target.value })}
            />
            <FieldError id="follow-up-date-error">{errors.follow_up_date}</FieldError>
            {!config.isOptional && followUp.dueDate && (
                <p className="text-caption text-muted mt-1">Adds the follow-up “{followUpTitle(recordType, form.values[recordType.titleField]) || "Follow up"}” to the board.</p>
            )}
        </div>
    )
    if (!config.isOptional) return dateInput

    return (
        <div className="space-y-4">
            <label className="inline-flex items-center gap-3 text-ui text-soft cursor-pointer">
                {config.label}
                <input
                    type="checkbox"
                    role="switch"
                    aria-checked={followUp.isOn}
                    className="w-4 h-4 accent-[rgb(var(--c-accent))]"
                    checked={followUp.isOn}
                    disabled={form.isSaving}
                    onChange={(e) => setFollowUp({ isOn: e.target.checked })}
                />
            </label>
            {followUp.isOn && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {dateInput}
                    <div>
                        <label htmlFor="field-follow_up_title" className="block text-small text-soft mb-1.5">Follow-up task<span className="text-danger" aria-hidden="true"> *</span></label>
                        <input
                            id="field-follow_up_title"
                            type="text"
                            maxLength={200}
                            className={inputClass(errors.follow_up_title)}
                            placeholder={config.taskTitlePlaceholder}
                            value={followUp.title}
                            disabled={form.isSaving}
                            aria-invalid={errors.follow_up_title ? true : undefined}
                            aria-describedby={errors.follow_up_title ? "follow-up-title-error" : undefined}
                            onChange={(e) => setFollowUp({ title: e.target.value })}
                        />
                        <FieldError id="follow-up-title-error">{errors.follow_up_title}</FieldError>
                    </div>
                </div>
            )}
        </div>
    )
}
