// Reads a template definition (docs/TEMPLATES.md, src/templates/definitions/)
// and turns form values into a template_records row and back. The database
// checks the same rules (template_record_check() in migration
// 20261201090000_templates_foundation); these give the messages beside each
// field before anything is sent. No imports from React or Supabase, so
// `npm test` can load it.
import { isUsableDate, DATE_RANGE_MESSAGE } from "../dateLimits.js"

const TEXT_LIMITS = { text: 200, longtext: 5000, email: 254, phone: 25 }
const DEFAULT_MAX_TAGS = 10
const TAG_MAX_LENGTH = 40
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const PHONE = /^\+?[0-9 ()\-.]{5,25}$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const LIST_TYPES = new Set(["tags", "multichoice"])
const IMAGE_PATH = /^[0-9a-f-]{36}\/covers\/[A-Za-z0-9._-]{1,120}$/

// Which definition keys name a field stored in its own column, and the column
const COLUMN_OF = { titleField: "title", statusField: "status", ownerField: "owner_id", occurredAtField: "occurred_at" }

export function recordTypeOf(definition, key) {
    return definition?.recordTypes?.find((t) => t.key === key) ?? null
}

export const isEmptyValue = (value) =>
    value === null || value === undefined || (typeof value === "string" && value.trim() === "") || (Array.isArray(value) && value.length === 0)

export function optionOf(field, value) {
    return field?.options?.find((o) => o.value === value) ?? null
}

/** { fieldKey: columnName } for the fields kept in their own columns */
export function columnFields(recordType) {
    return Object.fromEntries(
        Object.entries(COLUMN_OF).filter(([defKey]) => recordType[defKey]).map(([defKey, column]) => [recordType[defKey], column])
    )
}

const emptyValueOf = (field) => (LIST_TYPES.has(field.type) ? [] : field.type === "boolean" ? false : "")

/** Form values for a new record: defaults where the definition has one */
export function defaultValues(recordType) {
    return Object.fromEntries(recordType.fields.map((f) => [f.key, f.default ?? emptyValueOf(f)]))
}

/**
 * Form values for a record someone is about to add: the defaults, the
 * occurred-at time set to now, and required person fields set to that person
 * (an interaction's assigned staff is whoever logs it, docs/TEMPLATES.md).
 */
export function newRecordValues(recordType, currentUserId, now = new Date()) {
    const values = defaultValues(recordType)
    if (recordType.occurredAtField) values[recordType.occurredAtField] = toLocalInput(now)
    for (const field of recordType.fields) {
        if (field.type === "user" && field.required && currentUserId) values[field.key] = currentUserId
        // "today": the day it's added (an actual's update date)
        if (field.type === "date" && field.default === "today") values[field.key] = toLocalInput(now).slice(0, 10)
    }
    return values
}

// "2026-11-29T14:30:00+00:00" -> the local "2026-11-29T14:30" a datetime-local input shows
function toLocalInput(instant) {
    const date = new Date(instant)
    if (Number.isNaN(date.getTime())) return ""
    const pad = (n) => String(n).padStart(2, "0")
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** A stored template_records row as form values */
export function recordValues(recordType, row) {
    const columns = columnFields(recordType)
    return Object.fromEntries(recordType.fields.map((field) => {
        const column = columns[field.key]
        const stored = column ? row?.[column] : row?.fields?.[field.key]
        if (stored === null || stored === undefined) return [field.key, emptyValueOf(field)]
        return [field.key, field.type === "datetime" ? toLocalInput(stored) : stored]
    }))
}

const cleanValue = (field, value) => {
    if (isEmptyValue(value)) return null
    if (typeof value === "string") return field.type === "datetime" ? new Date(value).toISOString() : value.trim()
    if (field.type === "tags") return value.map((t) => String(t).trim())
    return value
}

/** Form values as the columns of a template_records row; empty values aren't stored */
export function toRecordRow(recordType, values) {
    const columns = columnFields(recordType)
    const row = { title: null, status: null, owner_id: null, occurred_at: null, fields: {} }
    for (const field of recordType.fields) {
        const value = cleanValue(field, values[field.key])
        if (columns[field.key]) row[columns[field.key]] = value
        else if (value !== null) row.fields[field.key] = value
    }
    return row
}

function typeProblem(field, value) {
    const { label, type } = field
    const limit = field.maxLength ?? TEXT_LIMITS[type]
    if (limit && typeof value === "string" && value.trim().length > limit) return `${label} can be at most ${limit} characters.`
    switch (type) {
        case "email": return EMAIL.test(value.trim()) ? null : "Enter a valid email address."
        case "phone": return PHONE.test(value.trim()) ? null : "Enter a valid phone number."
        case "date": return isUsableDate(value) ? null : DATE_RANGE_MESSAGE
        case "datetime": return isUsableDate(value) && !Number.isNaN(new Date(value).getTime()) ? null : DATE_RANGE_MESSAGE
        case "choice": return optionOf(field, value) ? null : `Pick one of the ${label} options.`
        case "multichoice": {
            if (!Array.isArray(value) || value.some((v) => !optionOf(field, v))) return `Pick from the ${label} options.`
            return new Set(value).size === value.length ? null : `Each ${label} option only once.`
        }
        case "user": return UUID.test(String(value)) ? null : "Pick someone from the list."
        // Another record of the workspace / a team space or unit record (the database checks they exist)
        case "record": return UUID.test(String(value)) ? null : `Pick a ${label.toLowerCase()} from the list.`
        case "businessUnit": return UUID.test(String(value)) ? null : "Pick a business unit from the list."
        // A picture uploaded to the workspace folder of the private bucket (the database also checks the workspace)
        case "image": return IMAGE_PATH.test(String(value)) ? null : `${label} must be an image uploaded to this workspace.`
        case "number": {
            const number = Number(value)
            if (!Number.isFinite(number)) return `${label} must be a number.`
            if (number < (field.min ?? 0)) return `${label} can't be below ${field.min ?? 0}.`
            return field.max !== undefined && number > field.max ? `${label} can be at most ${field.max}.` : null
        }
        case "tags": {
            const max = field.maxItems ?? DEFAULT_MAX_TAGS
            if (value.length > max) return `${label} can have at most ${max} items.`
            const tags = value.map((t) => String(t).trim())
            if (tags.some((t) => t.length === 0 || t.length > TAG_MAX_LENGTH)) return `Each tag can be at most ${TAG_MAX_LENGTH} characters.`
            return new Set(tags.map((t) => t.toLowerCase())).size === tags.length ? null : "Each tag only once."
        }
        default: return null
    }
}

// Rules across fields (the definition's `rules`); the database checks the same.
// dateOrder: `end` not before `start`; requiredWhen: `field` filled while
// `whenField` is one of `in`; numberOrder: `low` below `high`, an empty one
// counting as its default. Each returns [fieldKey, message] or null. Rules
// that need other records (countLimit, noOverlap, uniquePerParent,
// linkedMatches) are the database's; its message comes back beside the field.
const RULES = {
    dateOrder: (rule, values) => (values[rule.start] && values[rule.end] && String(values[rule.end]) < String(values[rule.start]) ? [rule.end, rule.message] : null),
    requiredWhen: (rule, values) => (rule.in.includes(values[rule.whenField]) && isEmptyValue(values[rule.field]) ? [rule.field, rule.message] : null),
    numberOrder: (rule, values) => {
        const low = isEmptyValue(values[rule.low]) ? rule.lowDefault : Number(values[rule.low])
        const high = isEmptyValue(values[rule.high]) ? rule.highDefault : Number(values[rule.high])
        return low !== undefined && high !== undefined && low >= high ? [rule.low, rule.message] : null
    },
}

/** { fieldKey: message } for every field that would be refused; {} when all is well */
export function validateRecord(recordType, values) {
    const problems = {}
    for (const field of recordType.fields) {
        const value = values[field.key]
        const problem = isEmptyValue(value)
            ? (field.required ? `${field.label} is required.` : null)
            : typeProblem(field, value)
        if (problem) problems[field.key] = problem
    }
    for (const rule of recordType.rules ?? []) {
        const broken = RULES[rule.type]?.(rule, values)
        if (broken && !problems[broken[0]]) problems[broken[0]] = broken[1]
    }
    return problems
}

const BUILT_IN_OVERFLOW = [
    { id: "files", label: "Public Files", icon: "folder" },
    { id: "members", label: "Members", icon: "group" },
    { id: "messages", label: "Messages", icon: "chat" },
]

/**
 * The project page's tabs for a workspace made from a template: the
 * definition's tabs (a "tasks" tab is the project's own board), then Files,
 * Members and Messages under More. Null for an ordinary project.
 */
export function workspaceTabs(definition) {
    if (!definition?.tabs) return null
    return {
        main: definition.tabs.map((tab) => ({
            id: tab.kind === "tasks" ? "tasks" : `tpl:${tab.key}`,
            label: tab.label,
            icon: tab.icon,
            kind: tab.kind,
            recordType: tab.recordType ?? null,
            stats: tab.stats ?? null,
        })),
        overflow: BUILT_IN_OVERFLOW,
    }
}
