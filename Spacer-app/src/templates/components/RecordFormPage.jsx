import { useRef, useState } from "react"
import { Button } from "../../components/ui"
import useRecordForm from "../useRecordForm"
import { formSections } from "../templateRecordView"
import { RecordFormNotices, FieldGrid, FollowUpFields } from "./RecordFormParts"
import { PageCard, RecordPageTop } from "./RecordPageParts"
import { nounText } from "../templateFormat"

/**
 * Add or change a record on a full page laid out as the definition's sections
 * say (the Add New Customer and Edit Customer designs): main sections on the
 * left, quick details and tags on the right. A new record can come with its
 * first follow-up. Saving opens the record's page.
 */
export default function RecordFormPage({ projectId, recordType, record = null, people, currentUserId, canEdit, onDone, onCancel, onOpenRecord }) {
    const form = useRecordForm({ projectId, recordType, record, currentUserId, canEdit })
    const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false)
    const pageRef = useRef(null)
    const sections = formSections(recordType)
    const followUpSection = recordType.newFollowUp?.section
    const label = recordType.label
    const isNew = !record

    const cancel = () => (form.isDirty && !form.isReadOnly ? setIsConfirmingDiscard(true) : onCancel())
    const save = async () => {
        const saved = await form.save({
            onProblem: (key) => {
                const input = pageRef.current?.querySelector(`#field-${key}`)
                input?.scrollIntoView({ block: "center" })
                input?.focus()
            },
        })
        if (saved) onDone(saved.record, saved.task)
    }

    const card = (section) => (
        <PageCard key={section.key} icon={section.icon} title={section.label} description={section.description}>
            <div className="space-y-4">
                {section.fields.length > 0 && <FieldGrid form={form} fields={section.fields} people={people} />}
                {section.key === followUpSection && <FollowUpFields form={form} recordType={recordType} />}
            </div>
        </PageCard>
    )

    if (!canEdit) {
        return (
            <PageCard title={`You can't change ${nounText(recordType.plural)} here`} description="Only people who can work in this workspace can add or change its records.">
                <Button size="sm" icon="arrow_back" onClick={onCancel}>Back</Button>
            </PageCard>
        )
    }

    return (
        <div ref={pageRef} className="space-y-6 pb-4">
            <RecordPageTop
                icon={isNew ? recordType.icon : "edit"}
                title={isNew ? `Add New ${label}` : `Edit ${label}`}
                description={isNew
                    ? `Fill in the new ${nounText(label)}'s details. Required fields are marked *.`
                    : `Update ${record.title}'s details. Saved changes show in its history.`}
                onBack={cancel}
            />
            <RecordFormNotices form={form} recordType={recordType} onOpenRecord={onOpenRecord} />
            {form.isArchived && <p className="text-small text-warning">This {nounText(label)} is archived. Restore it from its page to change it.</p>}

            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-4 items-start">
                <div className="space-y-4">{sections.filter((s) => s.column !== "side").map(card)}</div>
                <div className="space-y-4">{sections.filter((s) => s.column === "side").map(card)}</div>
            </div>

            {form.message && <p role="alert" className="text-small text-danger">{form.message}</p>}
            <div className="flex flex-wrap items-center justify-end gap-2">
                {isConfirmingDiscard ? (
                    <>
                        <p className="flex-1 text-small text-soft">Discard your changes?</p>
                        <Button onClick={() => setIsConfirmingDiscard(false)}>Keep editing</Button>
                        <Button variant="danger" onClick={onCancel}>Discard</Button>
                    </>
                ) : (
                    <>
                        <Button onClick={cancel}>Cancel</Button>
                        {!form.isReadOnly && (
                            <Button variant="primary" icon="check" isLoading={form.isSaving} disabled={form.isStale} onClick={save}>
                                {isNew ? `Save ${label}` : "Save Changes"}
                            </Button>
                        )}
                    </>
                )}
            </div>
        </div>
    )
}
