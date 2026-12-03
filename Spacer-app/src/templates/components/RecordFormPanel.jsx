import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Button, IconButton } from "../../components/ui"
import useRecordForm from "../useRecordForm"
import { formSections } from "../templateRecordView"
import { RecordFormNotices, ParentPicker, FieldGrid, FollowUpFields } from "./RecordFormParts"
import { ToneChip } from "./TemplateParts"
import { useRecordRefs } from "../bi/recordRefsContext"
import { nounText } from "../templateFormat"

/**
 * Add or change one record in a side sheet (full screen on phones), for
 * record types without their own pages (interactions). `record` null adds
 * one. Archived records open read-only; managers can restore them. Saves are
 * checked against the version that was loaded (useRecordForm).
 */
// fixedParentId: the parent is given (an expense added on its campaign's page), so no picker
// addVerb: "Add" by default; "Record" for an actual, "Set" for a target. subtitle: what it's for (the KPI's name)
export default function RecordFormPanel({ projectId, recordType, parentType = null, parentChoices = [], fixedParentId = null, record = null, people, currentUserId, canEdit, canManage, onClose, onSaved, onOpenRecord, addVerb = "Add", subtitle = null }) {
    const form = useRecordForm({ projectId, recordType, parentType, record, fixedParentId, currentUserId, canEdit })
    const refs = useRecordRefs()
    const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false)
    const panelRef = useRef(null)
    const loaded = form.loaded

    const requestClose = () => {
        if (form.isSaving) return
        if (form.isDirty && !form.isReadOnly) setIsConfirmingDiscard(true)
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

    const save = async () => {
        const saved = await form.save({ onProblem: (key) => panelRef.current?.querySelector(`#field-${key}`)?.focus() })
        if (saved) onSaved(saved.record, saved.task)
    }
    const changeArchived = async (shouldArchive) => {
        const saved = await form.changeArchived(shouldArchive)
        if (saved) onSaved(saved, null)
    }

    // A title that is a period or unit (a target's) reads as its name
    const title = loaded ? `${loaded.record_key} · ${refs.labels.get(loaded.title) ?? loaded.title}` : `${addVerb} ${nounText(recordType.label)}`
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
                        <p className="text-caption text-muted mt-0.5">{subtitle ?? recordType.label}{form.isArchived && " · archived, read-only"}</p>
                    </div>
                    {form.isArchived && <ToneChip tone="muted">Archived</ToneChip>}
                    <IconButton icon="close" label="Close" onClick={requestClose} />
                </div>

                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
                    <RecordFormNotices form={form} recordType={recordType} onOpenRecord={onOpenRecord} canManage={canManage} />
                    {parentType && !fixedParentId && <ParentPicker form={form} parentType={parentType} choices={parentChoices} />}
                    {formSections(recordType).map((section) => (
                        <div key={section.key} className="space-y-4">
                            <FieldGrid form={form} fields={section.fields} people={people} recordType={recordType} canManage={canManage} />
                            {section.key === recordType.newFollowUp?.section && <FollowUpFields form={form} recordType={recordType} />}
                        </div>
                    ))}
                    {recordType.newFollowUp && !formSections(recordType).some((s) => s.key === recordType.newFollowUp.section) && (
                        <FollowUpFields form={form} recordType={recordType} />
                    )}
                </div>

                {form.message && <p role="alert" className="px-5 pt-3 text-small text-danger">{form.message}</p>}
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
                                form.isArchived
                                    ? <Button size="sm" icon="unarchive" isLoading={form.isSaving} onClick={() => changeArchived(false)}>Restore</Button>
                                    : <Button size="sm" variant="ghost" icon="archive" disabled={form.isSaving || form.isDirty} title={form.isDirty ? "Save or discard your changes first" : undefined} onClick={() => changeArchived(true)}>Archive</Button>
                            )}
                            <span className="flex-1" />
                            <Button size="sm" onClick={requestClose}>{form.isReadOnly ? "Close" : "Cancel"}</Button>
                            {!form.isReadOnly && (
                                <Button size="sm" variant="primary" icon="check" isLoading={form.isSaving} disabled={form.isStale} onClick={save}>
                                    {loaded ? "Save changes" : `Save ${nounText(recordType.label)}`}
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
