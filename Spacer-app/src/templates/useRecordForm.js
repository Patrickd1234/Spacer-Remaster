import { useState } from "react"
import { newRecordValues, recordValues, toRecordRow, validateRecord } from "./templateEngine"
import { followUpProblems, followUpTitle } from "./templateRecordView"
import { fieldPath } from "./recordQuery"
import { duplicateCheckOf } from "./appRecordRules"
import {
    createRecord, createRecordWithFollowUp, updateRecord, archiveRecord, restoreRecord, fetchRecord, findDuplicate,
} from "./templatesData"

const sameValues = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const NO_FOLLOW_UP = { isOn: false, title: "", dueDate: "" }

/**
 * Everything a record form needs, for the side sheet and the full page alike:
 * values and their checks, the duplicate warning, saving on the loaded version
 * (isStale when someone else saved first), archive/restore, and for a new
 * record the follow-up the definition offers (recordType.newFollowUp).
 * `record` null adds one; `fixedParentId` fixes its parent (Log Interaction).
 * save() resolves to { record, task } or null.
 */
export default function useRecordForm({ projectId, recordType, parentType = null, record = null, fixedParentId = null, currentUserId, canEdit }) {
    const [loaded, setLoaded] = useState(record)
    const [initial, setInitial] = useState(() => (record ? recordValues(recordType, record) : newRecordValues(recordType, currentUserId)))
    const [values, setValues] = useState(initial)
    const [parentId, setParentId] = useState(() => (record ? record.parent_record_id ?? "" : fixedParentId ?? ""))
    const [followUp, setFollowUpState] = useState(NO_FOLLOW_UP)
    const [errors, setErrors] = useState({})
    const [message, setMessage] = useState(null)
    const [isStale, setIsStale] = useState(false)
    const [duplicate, setDuplicate] = useState(null)
    const [isSaving, setIsSaving] = useState(false)

    // Read without ?. : the React compiler turns `loaded?.x` in memoised code
    // into a plain `loaded.x` check, which throws for a new record
    const loadedId = loaded ? loaded.id : null
    const savedParentId = loaded ? loaded.parent_record_id ?? "" : fixedParentId ?? ""
    const isArchived = loaded ? Boolean(loaded.archived_at) : false
    const isReadOnly = !canEdit || isArchived
    const offersFollowUp = !loaded && Boolean(recordType.newFollowUp)
    const isDirty = !sameValues(values, initial) || parentId !== savedParentId || followUp.isOn
    const duplicateRule = duplicateCheckOf(recordType)

    const setValue = (key, value) => {
        setValues((prev) => ({ ...prev, [key]: value }))
        if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }))
    }
    const changeParent = (id) => {
        setParentId(id)
        setErrors((prev) => ({ ...prev, parent_record_id: undefined }))
    }
    // A follow-up asked for with only a date (Add Customer) is on once the date is set
    const setFollowUp = (changes) => {
        setFollowUpState((prev) => {
            const next = { ...prev, ...changes }
            return recordType.newFollowUp?.isOptional ? next : { ...next, isOn: Boolean(next.dueDate) }
        })
        setErrors((prev) => ({ ...prev, follow_up_title: undefined, follow_up_date: undefined }))
    }

    const checkDuplicate = async (nextValues = values) => {
        if (!duplicateRule) return null
        const { data } = await findDuplicate(projectId, recordType.key, fieldPath(recordType, duplicateRule.field), nextValues[duplicateRule.field], loadedId)
        setDuplicate(data)
        return data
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

    // The follow-up to send with a new record, or null
    const followUpToSend = () => {
        if (!offersFollowUp || !followUp.isOn) return null
        const title = followUp.title.trim() || followUpTitle(recordType, values[recordType.titleField])
        const assignee = recordType.ownerField ? values[recordType.ownerField] : ""
        return { title, due_date: followUp.dueDate, assignee_id: assignee || currentUserId || null }
    }

    /** Checks, then saves. Returns the first field with a problem through `onProblem`. */
    const save = async ({ onProblem } = {}) => {
        setMessage(null)
        const problems = validateRecord(recordType, values)
        if (parentType && !parentId) problems.parent_record_id = `Pick the ${parentType.label.toLowerCase()}.`
        const pendingFollowUp = followUpToSend()
        Object.assign(problems, followUpProblems({
            isOn: Boolean(pendingFollowUp),
            title: pendingFollowUp?.title ?? "",
            dueDate: followUp.dueDate,
        }))
        setErrors(problems)
        const firstProblem = Object.keys(problems)[0]
        if (firstProblem) { onProblem?.(firstProblem); return null }

        setIsSaving(true)
        // A duplicate stops the first save so the warning is seen; saving again
        // goes ahead, unless the rule blocks duplicates (a category's name)
        const isBlocking = duplicateRule?.mode === "block"
        if (!duplicate || isBlocking) {
            const found = await checkDuplicate()
            if (found) {
                setIsSaving(false)
                if (isBlocking) {
                    setErrors({ [duplicateRule.field]: `There's already a ${recordType.label.toLowerCase()} called “${found.title}”. Use that one, or another name.` })
                    onProblem?.(duplicateRule.field)
                }
                return null
            }
        }
        const row = toRecordRow(recordType, values)
        const parent = parentType ? parentId : null
        const result = loaded
            ? await updateRecord(loaded, { ...row, parent_record_id: parent })
            : pendingFollowUp
                ? await createRecordWithFollowUp(projectId, recordType.key, row, parent, pendingFollowUp)
                : await createRecord(projectId, recordType.key, row, parent)
        setIsSaving(false)
        if (result.error) {
            setIsStale(Boolean(result.isStale))
            const isFieldProblem = result.field && (recordType.fields.some((f) => f.key === result.field) || result.field.startsWith("follow_up"))
            if (isFieldProblem) setErrors({ [result.field]: result.error })
            else setMessage(result.error)
            return null
        }
        return result.data?.record !== undefined ? result.data : { record: result.data, task: null }
    }

    const changeArchived = async (shouldArchive) => {
        setIsSaving(true)
        const result = shouldArchive ? await archiveRecord(loaded) : await restoreRecord(loaded)
        setIsSaving(false)
        if (result.error) { setIsStale(Boolean(result.isStale)); setMessage(result.error); return null }
        return result.data
    }

    return {
        projectId, loaded, values, setValue, parentId, changeParent, followUp, setFollowUp, offersFollowUp,
        errors, message, isStale, duplicate, isSaving, isDirty, isArchived, isReadOnly, duplicateRule,
        checkDuplicate, reload, save, changeArchived,
    }
}
