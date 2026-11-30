import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import Select from "../../components/Select"
import { Button, IconButton } from "../../components/ui"
import { newRecordValues, recordValues, toRecordRow, validateRecord } from "../templateEngine"
import { fieldPath } from "../recordQuery"
import { createRecord, updateRecord, archiveRecord, restoreRecord, fetchRecord, findDuplicate } from "../templatesData"
import { inputClass } from "../templateClasses"
import RecordFieldInput from "./RecordFieldInput"
import { ToneChip } from "./TemplateParts"

const sameValues = (a, b) => JSON.stringify(a) === JSON.stringify(b)

/**
 * Add or change one record, in a side sheet (full screen on phones).
 * `record` null adds a new one. Archived records open read-only; the
 * workspace's managers can restore them. Saves are checked against the
 * version that was loaded, so someone else's save is never overwritten.
 */
export default function RecordFormPanel({ projectId, recordType, parentType = null, parentChoices = [], record = null, people, currentUserId, canEdit, canManage, onClose, onSaved, onOpenRecord }) {
    const [loaded, setLoaded] = useState(record)
    const [initial, setInitial] = useState(() => (record ? recordValues(recordType, record) : newRecordValues(recordType, currentUserId)))
    const [values, setValues] = useState(initial)
    const [parentId, setParentId] = useState(record?.parent_record_id ?? "")
    const [errors, setErrors] = useState({})
    const [message, setMessage] = useState(null)
    const [isStale, setIsStale] = useState(false)
    const [duplicate, setDuplicate] = useState(null)
    const [isSaving, setIsSaving] = useState(false)
    const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false)
    const panelRef = useRef(null)

    // Read without ?. : the React compiler turns `loaded?.x` in a memoised
    // expression into a plain `loaded.x` check, which throws for a new record
    const savedParentId = loaded ? loaded.parent_record_id ?? "" : ""
    const loadedId = loaded ? loaded.id : null
    const isArchived = loaded ? Boolean(loaded.archived_at) : false
    const isReadOnly = !canEdit || isArchived
    const isDirty = !sameValues(values, initial) || parentId !== savedParentId
    const sections = [...new Set(recordType.fields.map((f) => f.section ?? "details"))]
    const duplicateRule = recordType.duplicateCheck

    const requestClose = () => {
        if (isSaving) return
        if (isDirty && !isReadOnly) setIsConfirmingDiscard(true)
        else onClose()
    }
    // Focus moves in on open and back where it was on close; Escape asks before discarding
    useEffect(() => {
        const opener = document.activeElement
        panelRef.current?.querySelector("input, textarea, button[aria-haspopup]")?.focus()
        return () => { if (opener instanceof HTMLElement) opener.focus() }
    }, [])
    useEffect(() => {
        const onKey = (e) => { if (e.key === "Escape" && !e.defaultPrevented) requestClose() }
        document.addEventListener("keydown", onKey)
        return () => document.removeEventListener("keydown", onKey)
    })

    const checkDuplicate = async (nextValues = values) => {
        if (!duplicateRule) return null
        const { data } = await findDuplicate(projectId, recordType.key, fieldPath(recordType, duplicateRule.field), nextValues[duplicateRule.field], loadedId)
        setDuplicate(data)
        return data
    }

    const setValue = (key, value) => {
        setValues((prev) => ({ ...prev, [key]: value }))
        if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }))
    }

    const reload = async () => {
        const { data, error } = await fetchRecord(loadedId)
        if (error || !data) { setMessage(error || "This record no longer exists."); return }
        const fresh = recordValues(recordType, data)
        setLoaded(data)
        setInitial(fresh)
        setValues(fresh)
        setParentId(data.parent_record_id ?? "")
        setIsStale(false)
        setMessage(null)
    }

    const save = async () => {
        setMessage(null)
        const problems = validateRecord(recordType, values)
        if (parentType && !parentId) problems.parent_record_id = `Pick the ${parentType.label.toLowerCase()}.`
        setErrors(problems)
        const firstProblem = Object.keys(problems)[0]
        if (firstProblem) {
            panelRef.current?.querySelector(`#field-${firstProblem}`)?.focus()
            return
        }
        setIsSaving(true)
        // A duplicate stops the first save so the warning is seen; saving again goes ahead
        if (!duplicate && await checkDuplicate()) { setIsSaving(false); return }
        const row = toRecordRow(recordType, values)
        const result = loaded
            ? await updateRecord(loaded, { ...row, parent_record_id: parentType ? parentId : null })
            : await createRecord(projectId, recordType.key, row, parentType ? parentId : null)
        setIsSaving(false)
        if (result.error) {
            setIsStale(Boolean(result.isStale))
            if (result.field && recordType.fields.some((f) => f.key === result.field)) setErrors({ [result.field]: result.error })
            else setMessage(result.error)
            return
        }
        onSaved(result.data)
    }

    const changeArchived = async (shouldArchive) => {
        setIsSaving(true)
        const result = shouldArchive ? await archiveRecord(loaded) : await restoreRecord(loaded)
        setIsSaving(false)
        if (result.error) { setIsStale(Boolean(result.isStale)); setMessage(result.error); return }
        onSaved(result.data)
    }

    const title = loaded ? `${loaded.record_key} · ${loaded.title}` : `Add ${recordType.label.toLowerCase()}`
    return createPortal(
        <div className="fixed inset-0 z-[110] flex justify-end bg-black/40" onClick={requestClose}>
            <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="record-panel-title"
                className="w-full sm:w-[560px] h-full bg-raised border-l border-line flex flex-col shadow-2xl"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-start gap-3 px-5 py-4 border-b border-line">
                    <div className="min-w-0 flex-1">
                        <h2 id="record-panel-title" className="text-title font-semibold text-white truncate">{title}</h2>
                        <p className="text-caption text-muted mt-0.5">{recordType.label}{isArchived && " · archived, read-only"}</p>
                    </div>
                    {isArchived && <ToneChip tone="muted">Archived</ToneChip>}
                    <IconButton icon="close" label="Close" onClick={requestClose} />
                </div>

                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
                    {isStale && (
                        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-small text-warning">
                            <span className="flex-1 min-w-[200px]">Someone else saved this record after you opened it. Reload to see their version; your unsaved changes will be lost.</span>
                            <Button size="sm" icon="refresh" onClick={reload}>Reload</Button>
                        </div>
                    )}
                    {duplicate && (
                        <div role="status" className="flex flex-wrap items-center gap-3 rounded-lg border border-info/40 bg-info/10 px-3 py-2 text-small text-info">
                            <span className="flex-1 min-w-[200px]">{duplicate.record_key} “{duplicate.title}” already has this {recordType.fields.find((f) => f.key === duplicateRule.field)?.label.toLowerCase()}. You can still save.</span>
                            {onOpenRecord && <Button size="sm" onClick={() => onOpenRecord(duplicate.id)}>Open it</Button>}
                        </div>
                    )}
                    {parentType && (
                        <div>
                            <label htmlFor="field-parent_record_id" className="block text-small text-soft mb-1.5">
                                {parentType.label}<span className="text-danger" aria-hidden="true"> *</span>
                            </label>
                            <Select id="field-parent_record_id" disabled={isReadOnly} className={inputClass(errors.parent_record_id)} value={parentId} onChange={(e) => { setParentId(e.target.value); setErrors((p) => ({ ...p, parent_record_id: undefined })) }}>
                                <option value="">{`Select ${parentType.label.toLowerCase()}`}</option>
                                {parentChoices.map((c) => <option key={c.id} value={c.id}>{`${c.title} (${c.record_key})`}</option>)}
                            </Select>
                            {errors.parent_record_id && <p className="text-caption text-danger mt-1">{errors.parent_record_id}</p>}
                        </div>
                    )}
                    {sections.map((section) => (
                        <div key={section} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {recordType.fields.filter((f) => (f.section ?? "details") === section).map((field) => (
                                <RecordFieldInput
                                    key={field.key}
                                    field={field}
                                    value={values[field.key]}
                                    error={errors[field.key]}
                                    people={people}
                                    isDisabled={isReadOnly || isSaving}
                                    onChange={(value) => setValue(field.key, value)}
                                    // A duplicate is looked for when the field is left, and again on save
                                    onBlur={duplicateRule?.field === field.key && !isReadOnly ? () => checkDuplicate() : undefined}
                                />
                            ))}
                        </div>
                    ))}
                </div>

                {message && <p role="alert" className="px-5 pt-3 text-small text-danger">{message}</p>}
                <div className="px-5 py-3 border-t border-line flex flex-wrap items-center gap-2">
                    {isConfirmingDiscard ? (
                        <>
                            <p className="flex-1 text-small text-soft">Discard your changes?</p>
                            <Button size="sm" onClick={() => setIsConfirmingDiscard(false)}>Keep editing</Button>
                            <Button size="sm" variant="danger" onClick={onClose}>Discard</Button>
                        </>
                    ) : (
                        <>
                            {loaded && canManage && (
                                isArchived
                                    ? <Button size="sm" icon="unarchive" isLoading={isSaving} onClick={() => changeArchived(false)}>Restore</Button>
                                    : <Button size="sm" variant="ghost" icon="archive" disabled={isSaving || isDirty} title={isDirty ? "Save or discard your changes first" : undefined} onClick={() => changeArchived(true)}>Archive</Button>
                            )}
                            <span className="flex-1" />
                            <Button size="sm" onClick={requestClose}>{isReadOnly ? "Close" : "Cancel"}</Button>
                            {!isReadOnly && (
                                <Button size="sm" variant="primary" icon="check" isLoading={isSaving} disabled={isStale} onClick={save}>
                                    {loaded ? "Save changes" : `Save ${recordType.label.toLowerCase()}`}
                                </Button>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>,
        document.body
    )
}
