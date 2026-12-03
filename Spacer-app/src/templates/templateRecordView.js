// How one record is laid out and read: form sections, history lines, CSV
// export, a customer's last interaction and next follow-up. No imports from
// React or Supabase, so `npm test` can load it.
import { columnFields, isEmptyValue } from "./templateEngine.js"
import { valueText } from "./templateFormat.js"
import { isUsableDate, DATE_RANGE_MESSAGE } from "../dateLimits.js"

const DEFAULT_SECTION = "details"
const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * The form's sections, in the definition's order (then any section only the
 * fields name), each { key, label, description, icon, column, fields }.
 */
export function formSections(recordType) {
    const declared = recordType.sections ?? []
    const keys = [...declared.map((s) => s.key)]
    for (const field of recordType.fields) {
        const key = field.section ?? DEFAULT_SECTION
        if (!keys.includes(key)) keys.push(key)
    }
    return keys
        .map((key) => {
            const meta = declared.find((s) => s.key === key) ?? { key, label: capitalise(key.replace(/_/g, " ")), column: "main" }
            return { ...meta, column: meta.column ?? "main", fields: recordType.fields.filter((f) => (f.section ?? DEFAULT_SECTION) === key) }
        })
        .filter((section) => section.fields.length > 0 || section.key === recordType.newFollowUp?.section)
}

/** The record types that belong to one of this type (a customer's interactions) */
export function childTypesOf(definition, typeKey) {
    return definition.recordTypes.filter((t) => t.parentType === typeKey)
}

const valueOf = (recordType, row, key) => {
    const column = columnFields(recordType)[key]
    return column ? row?.[column] : row?.fields?.[key]
}

/** "Status: New → Engaged" for each field that differs between two stored rows */
export function recordChanges(recordType, prior, next, peopleById = new Map(), refLabels = new Map()) {
    if (!prior || !next) return []
    return recordType.fields.flatMap((field) => {
        const before = valueOf(recordType, prior, field.key)
        const after = valueOf(recordType, next, field.key)
        if (JSON.stringify(before ?? null) === JSON.stringify(after ?? null)) return []
        if (isEmptyValue(before) && isEmptyValue(after)) return []
        if (field.type === "steps") return stepChanges(before ?? [], after ?? [])
        return [`${field.label}: ${valueText(field, before, peopleById, refLabels)} → ${valueText(field, after, peopleById, refLabels)}`]
    })
}

/**
 * The definition's reviewOnEdit rule that would apply if this person saved
 * changes to the record (an approved test case changed by someone who isn't a
 * workspace manager goes back to Ready for review), else null. The database
 * applies the same rule (template_records_type_rules()).
 */
export function reviewOnEditRule(recordType, record, canManage) {
    if (!record || canManage || !recordType.statusField) return null
    return (recordType.rules ?? []).find((rule) =>
        rule.type === "reviewOnEdit" && rule.field === recordType.statusField && rule.from.includes(record.status)) ?? null
}

/**
 * The values of a field only a workspace manager may set (managerOnlyValues:
 * Approved and Obsolete on a test case), as a Set; empty for a manager. Pickers
 * show them disabled, except the value the record already has; the database
 * refuses them anyway.
 */
export function managerOnlyOptions(recordType, field, canManage) {
    if (canManage || !field) return new Set()
    return new Set((recordType?.rules ?? [])
        .filter((rule) => rule.type === "managerOnlyValues" && rule.field === field.key)
        .flatMap((rule) => rule.values))
}

/**
 * Why an update moved a record back for review, for its History: "Back to
 * Ready for review: the test case was changed while Approved, so a manager
 * approves it again." Null for any other update. The reviewOnEdit rule (the
 * database applies it) is why; a member choosing Ready with an edit reads the
 * same, and is the same outcome.
 */
export function reviewNote(recordType, row) {
    const rule = (recordType?.rules ?? []).find((r) => r.type === "reviewOnEdit")
    const prior = row?.prior_state
    const next = row?.new_state
    if (!rule || row?.action !== "updated" || !prior || !next) return null
    if (!rule.from.includes(prior.status) || next.status !== rule.to) return null
    const isContentChanged = prior.title !== next.title || JSON.stringify(prior.fields ?? {}) !== JSON.stringify(next.fields ?? {})
    if (!isContentChanged) return null
    const status = recordType.fields.find((f) => f.key === recordType.statusField)
    const labelOf = (value) => status?.options?.find((o) => o.value === value)?.label ?? value
    return `Back to ${labelOf(rule.to)}: the ${recordType.label.toLowerCase()} was changed while ${labelOf(prior.status)}, so a manager approves it again.`
}

const STEP_PARTS = [["action", "action"], ["data", "test data"], ["expected", "expected result"]]
const clip = (text, length = 60) => (text.length > length ? `${text.slice(0, length - 1)}…` : text)

/**
 * What changed in a test case's steps, step by step in order: "Added step 4:
 * Click Pay", "Removed step 5", "Step 2: expected result changed". Steps are
 * compared by position, so a step moved up reads as changes to both places.
 */
export function stepChanges(before, after) {
    const lines = []
    const count = Math.max(before.length, after.length)
    for (let i = 0; i < count; i += 1) {
        const old = before[i]
        const now = after[i]
        if (!old) lines.push(`Added step ${i + 1}: ${clip(now.action)}`)
        else if (!now) lines.push(`Removed step ${i + 1}: ${clip(old.action)}`)
        else {
            const parts = STEP_PARTS.filter(([key]) => (old[key] ?? "") !== (now[key] ?? "")).map(([, label]) => label)
            if (parts.length) lines.push(`Step ${i + 1}: ${parts.join(", ")} changed`)
        }
    }
    return lines
}

// The kinds of history entry a record's History can be filtered by
export const HISTORY_KINDS = [
    { value: "created", label: "Created" },
    { value: "status", label: "Status changed" },
    { value: "steps", label: "Steps changed" },
    { value: "details", label: "Details updated" },
    { value: "files", label: "Files changed" },
    { value: "archived", label: "Archived" },
    { value: "restored", label: "Restored" },
]
// A record's files added, removed, renamed or moved between its folders
// (the database logs them, migration 20261202130000): each action's line
const quote = (name) => `“${name ?? "a file"}”`
const FILE_ACTIONS = {
    file_added: (noun, s) => `Added ${noun} ${quote(s.name)}`,
    file_removed: (noun, s) => `Removed ${noun} ${quote(s.name)}`,
    file_renamed: (noun, s) => `Renamed ${noun} ${quote(s.old_name)} → ${quote(s.name)}`,
    file_moved: (noun, s) => (s.folder ? `Moved ${noun} ${quote(s.name)} to ${s.folder}` : `Moved ${noun} ${quote(s.name)} out of its folder`),
}

/** The record type's files tab ("Attachments" for a test case), or null */
export const filesTabOf = (recordType) => (recordType.profileTabs ?? []).find((t) => t.kind === "files") ?? null

/** The history kinds for a record type, with its own word for files ("Attachments changed") */
export function historyKinds(recordType) {
    const tab = filesTabOf(recordType)
    return HISTORY_KINDS.map((k) => (k.value === "files" && tab ? { ...k, label: `${tab.label} changed` } : k))
}

/**
 * The words a record type's files tab uses (CampaignFilesView): { title,
 * description, takers } ("Test Case Attachments", "test cases"), {} for none
 */
export function filesViewText(recordType) {
    const tab = filesTabOf(recordType)
    if (!tab) return {}
    return {
        title: `${recordType.label} ${tab.label}`,
        ...(tab.description ? { description: tab.description } : {}),
        takers: recordType.plural.toLowerCase(),
    }
}

/** "Added attachment “report.pdf”", "Renamed attachment “a.pdf” → “b.pdf”"… for a file row of the history, else null */
export function fileChangeLine(recordType, row) {
    const line = FILE_ACTIONS[row?.action]
    if (!line) return null
    const noun = (filesTabOf(recordType)?.label ?? "Files").toLowerCase().replace(/s$/, "")
    return line(noun, row.new_state ?? {})
}

/** What kind of entry one history row is: a change of status wins over steps, steps over other details */
export function historyKind(recordType, row) {
    if (FILE_ACTIONS[row.action]) return "files"
    if (row.action !== "updated") return HISTORY_KINDS.some((k) => k.value === row.action) ? row.action : "details"
    const changed = (key) => key && JSON.stringify(valueOf(recordType, row.prior_state, key) ?? null) !== JSON.stringify(valueOf(recordType, row.new_state, key) ?? null)
    if (changed(recordType.statusField)) return "status"
    const stepsField = recordType.fields.find((f) => f.type === "steps")
    if (stepsField && changed(stepsField.key)) return "steps"
    return "details"
}

/** One CSV cell: quoted when needed, and never read as a formula by a spreadsheet */
export function csvCell(value) {
    if (value === null || value === undefined) return ""
    let text = String(value)
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** Rows as CSV with readable values; `extra` adds columns: [{ label, valueOf(row) }] */
export function recordsToCsv(recordType, rows, peopleById = new Map(), extra = [], refLabels = new Map()) {
    const fields = recordType.fields.filter((f) => f.type !== "image")
    const header = ["Key", ...fields.map((f) => f.label), ...extra.map((c) => c.label)]
    const lines = rows.map((row) => [
        row.record_key,
        ...fields.map((f) => {
            const value = valueOf(recordType, row, f.key)
            return isEmptyValue(value) ? "" : valueText(f, value, peopleById, refLabels)
        }),
        ...extra.map((c) => c.valueOf(row)),
    ])
    return [header, ...lines].map((line) => line.map(csvCell).join(",")).join("\r\n")
}

/** Map of parent record id -> the newest occurred_at among its child records */
export function lastInteractionByParent(rows) {
    const last = new Map()
    for (const row of rows) {
        if (!row.parent_record_id || !row.occurred_at) continue
        const current = last.get(row.parent_record_id)
        if (!current || new Date(row.occurred_at) > new Date(current)) last.set(row.parent_record_id, row.occurred_at)
    }
    return last
}

/** Map of record id -> its soonest open, dated follow-up task */
export function nextFollowUpByRecord(tasks) {
    const next = new Map()
    for (const task of tasks) {
        if (!task.record_id || !task.due_date || task.status === "done") continue
        const current = next.get(task.record_id)
        if (!current || task.due_date < current.due_date) next.set(task.record_id, task)
    }
    return next
}

/** The follow-up's suggested name from the definition ("Follow up with {title}"), or "" */
export function followUpTitle(recordType, title) {
    const pattern = recordType.newFollowUp?.taskTitle
    return pattern ? pattern.replace("{title}", String(title ?? "").trim()) : ""
}

/** Messages for a follow-up asked for alongside a record: { follow_up_title?, follow_up_date? } */
export function followUpProblems({ isOn, title = "", dueDate = "" }) {
    if (!isOn) return {}
    const problems = {}
    if (!String(title).trim()) problems.follow_up_title = "Please name the follow-up."
    if (!dueDate) problems.follow_up_date = "Pick the follow-up date."
    else if (!isUsableDate(dueDate)) problems.follow_up_date = DATE_RANGE_MESSAGE
    return problems
}

export function initialsOf(name) {
    const words = String(name ?? "").trim().split(/\s+/).filter(Boolean)
    if (words.length === 0) return "?"
    return words.slice(0, 2).map((w) => w[0].toUpperCase()).join("")
}

const SUBTITLE_FIELDS = 2
const SUBTITLE_MAX = 140
const shortText = (text) => {
    const value = String(text ?? "").trim()
    return value.length > SUBTITLE_MAX ? `${value.slice(0, SUBTITLE_MAX).trimEnd()}…` : value
}
const CONTACT_TYPES = new Set(["email", "phone"])

/**
 * What a record's page header shows: the badge (the first choice field other
 * than the status), a subtitle from the first short text fields after the
 * title ("Product Designer · NovaTech" — the role first when there is one),
 * and the contact strip (email, phone, then the other short texts).
 */
export function profileSummary(recordType, values) {
    const badgeField = (recordType.badgeField && recordType.fields.find((f) => f.key === recordType.badgeField))
        ?? recordType.fields.find((f) => f.type === "choice" && f.key !== recordType.statusField) ?? null
    // A type may name its summary strip (a campaign: objective, timeline, channels, owner)
    const strip = (recordType.summaryFields ?? []).map((key) => recordType.fields.find((f) => f.key === key)).filter(Boolean)
        .map((field) => ({ field, value: values[field.key] }))
    const texts = recordType.fields.filter((f) => f.type === "text" && f.key !== recordType.titleField)
    const ordered = [...texts.filter((f) => /title|role/.test(f.key)), ...texts.filter((f) => !/title|role/.test(f.key))]
    const subtitleFields = ordered.filter((f) => !isEmptyValue(values[f.key])).slice(0, SUBTITLE_FIELDS)
    const contactFields = [
        ...recordType.fields.filter((f) => CONTACT_TYPES.has(f.type)),
        ...texts.filter((f) => !subtitleFields.includes(f)),
    ]
    return {
        badgeField,
        // With a named strip, the subtitle is the first long text (a campaign's description)
        subtitle: strip.length
            ? shortText(values[recordType.fields.find((f) => f.type === "longtext")?.key])
            : subtitleFields.map((f) => String(values[f.key]).trim()).join(" · "),
        contacts: strip.length ? [] : contactFields.filter((f) => !isEmptyValue(values[f.key])).map((field) => ({ field, value: values[field.key] })),
        strip,
    }
}
