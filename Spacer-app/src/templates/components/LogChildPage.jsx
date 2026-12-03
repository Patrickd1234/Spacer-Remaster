import { useEffect, useMemo, useRef, useState } from "react"
import { Button, EmptyState } from "../../components/ui"
import { timeAgo } from "../../activityLabels"
import useRecordForm from "../useRecordForm"
import { formSections, profileSummary } from "../templateRecordView"
import { recordValues } from "../templateEngine"
import { fetchChildRecords } from "../templatesData"
import { RecordFormNotices, FieldGrid, FollowUpFields } from "./RecordFormParts"
import { PageCard, RecordAvatar, RecordPageTop } from "./RecordPageParts"

const RECENT_COUNT = 3

/**
 * Log Interaction (design screen): add a child record to `parent`, with its
 * details, then Next Steps (an optional follow-up, which lands on the
 * workspace's board linked to the parent). Beside it: who it's with, their
 * last few interactions and their notes.
 */
export default function LogChildPage({ projectId, definition, parent, childType, people, currentUserId, canEdit, onDone, onCancel, onViewAll }) {
    const parentType = definition.recordTypes.find((t) => t.key === parent.record_type)
    const form = useRecordForm({ projectId, recordType: childType, parentType, fixedParentId: parent.id, currentUserId, canEdit })
    const [recent, setRecent] = useState({ isLoading: true, rows: [] })
    const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false)
    const pageRef = useRef(null)
    const parentValues = useMemo(() => recordValues(parentType, parent), [parentType, parent])
    const summary = profileSummary(parentType, parentValues)
    const notesField = parentType.fields.find((f) => f.type === "longtext" && f.key === "notes")
        ?? parentType.fields.find((f) => f.type === "longtext")
    // A line of each recent one: its first long text (an interaction's notes)
    const childNoteKey = childType.fields.find((f) => f.type === "longtext")?.key

    useEffect(() => {
        let active = true
        fetchChildRecords(projectId, parent.id, childType.key, RECENT_COUNT).then(({ data }) => { if (active) setRecent({ isLoading: false, rows: data }) })
        return () => { active = false }
    }, [projectId, parent.id, childType.key])

    const cancel = () => (form.isDirty ? setIsConfirmingDiscard(true) : onCancel())
    const save = async () => {
        const saved = await form.save({ onProblem: (key) => pageRef.current?.querySelector(`#field-${key}`)?.focus() })
        if (saved) onDone(saved.record, saved.task)
    }

    if (parent.archived_at || !canEdit) {
        return <EmptyState isFramed icon="lock" title={parent.archived_at ? `${parent.title} is archived.` : "You can't add records in this workspace."} action={<Button size="sm" icon="arrow_back" onClick={onCancel}>Back</Button>} />
    }

    return (
        <div ref={pageRef} className="space-y-6 pb-4">
            <RecordPageTop icon={childType.icon} title={`Log ${childType.label}`} description={`Record a new ${childType.label.toLowerCase()} with ${parent.title}.`} onBack={cancel} />
            <RecordFormNotices form={form} recordType={childType} />

            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-4 items-start">
                <div className="space-y-4">
                    {formSections(childType).map((section) => (
                        <PageCard key={section.key} icon={section.icon} title={section.label} description={section.description}>
                            <FieldGrid form={form} fields={section.fields} people={people} recordType={childType} />
                        </PageCard>
                    ))}
                    {childType.newFollowUp && (
                        <PageCard icon="checklist" title="Next Steps" description="Plan a follow-up from this conversation.">
                            <FollowUpFields form={form} recordType={childType} />
                        </PageCard>
                    )}
                </div>

                <div className="space-y-4">
                    <PageCard>
                        <div className="flex items-center gap-3">
                            <RecordAvatar name={parent.title} />
                            <div className="min-w-0">
                                <p className="text-body font-semibold text-white truncate">{parent.title}</p>
                                {summary.subtitle && <p className="text-small text-muted truncate">{summary.subtitle}</p>}
                            </div>
                        </div>
                    </PageCard>
                    <PageCard icon="history" title={`${childType.label} History (Recent)`}
                        action={<Button size="sm" variant="ghost" trailingIcon="arrow_forward" onClick={onViewAll}>View all</Button>}>
                        {recent.isLoading ? <p className="text-small text-muted">Loading…</p>
                            : recent.rows.length === 0 ? <p className="text-small text-muted">Nothing logged yet.</p>
                                : (
                                    <ul className="space-y-3">
                                        {recent.rows.map((row) => (
                                            <li key={row.id} className="flex items-start justify-between gap-3 text-small">
                                                <span className="min-w-0">
                                                    <span className="block text-white truncate">{row.title}</span>
                                                    <span className="block text-muted line-clamp-1">{childNoteKey ? row.fields[childNoteKey] ?? "" : ""}</span>
                                                </span>
                                                <span className="text-caption text-muted shrink-0">{timeAgo(row.occurred_at || row.created_at)}</span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                    </PageCard>
                    {notesField && parentValues[notesField.key] && (
                        <PageCard icon="sticky_note_2" title="Quick Notes">
                            <p className="text-small text-soft whitespace-pre-line">{parentValues[notesField.key]}</p>
                        </PageCard>
                    )}
                </div>
            </div>

            {form.message && <p role="alert" className="text-small text-danger">{form.message}</p>}
            <div className="flex flex-wrap items-center justify-end gap-2">
                {isConfirmingDiscard ? (
                    <>
                        <p className="flex-1 text-small text-soft">Discard this {childType.label.toLowerCase()}?</p>
                        <Button onClick={() => setIsConfirmingDiscard(false)}>Keep editing</Button>
                        <Button variant="danger" onClick={onCancel}>Discard</Button>
                    </>
                ) : (
                    <>
                        <Button onClick={cancel}>Cancel</Button>
                        <Button variant="primary" icon="check" isLoading={form.isSaving} onClick={save}>Log {childType.label}</Button>
                    </>
                )}
            </div>
        </div>
    )
}
