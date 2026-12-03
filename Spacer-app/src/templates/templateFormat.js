// How template values and counts read on screen. No imports from React or
// Supabase, so `npm test` can load it.
import { columnFields, isEmptyValue, optionOf } from "./templateEngine.js"

export const TEMPLATE_TEAMS = [
    { value: "all", label: "All" },
    { value: "marketing", label: "Marketing" },
    { value: "bi", label: "Business Intelligence" },
    { value: "qa", label: "Development (QA)" },
]

export const teamLabel = (team) => TEMPLATE_TEAMS.find((t) => t.value === team)?.label ?? team

export function templatesForTeam(templates, team) {
    if (!TEMPLATE_TEAMS.some((t) => t.value === team) || team === "all") return templates
    return templates.filter((t) => t.team === team)
}

const DATE_FORMAT = { day: "numeric", month: "short", year: "numeric" }
const DATETIME_FORMAT = { ...DATE_FORMAT, hour: "numeric", minute: "2-digit" }
const EMPTY = "—"

/**
 * A field's value as text: option labels, people's names, readable dates.
 * refLabels: Map of id -> name for "record" and "businessUnit" fields (a
 * target's period, a KPI's business unit), from RecordRefsProvider.
 */
export function valueText(field, value, peopleById = new Map(), refLabels = new Map()) {
    if (isEmptyValue(value)) return EMPTY
    switch (field.type) {
        case "record":
        case "businessUnit": return refLabels.get(value) ?? "Not found"
        case "choice": return optionOf(field, value)?.label ?? String(value)
        case "multichoice": return value.map((v) => optionOf(field, v)?.label ?? v).join(", ")
        case "tags": return value.join(", ")
        // Test steps in full, for exports: "1. Open the page → The page shows"
        case "steps": return value.map((s, i) => `${i + 1}. ${s.action}${s.data ? ` [${s.data}]` : ""} → ${s.expected}`).join("\n")
        case "user": return peopleById.get(value)?.name ?? "Someone outside the workspace"
        case "date": {
            const [year, month, day] = String(value).slice(0, 10).split("-").map(Number)
            return new Date(year, month - 1, day).toLocaleDateString(undefined, DATE_FORMAT)
        }
        case "datetime": return new Date(value).toLocaleString(undefined, DATETIME_FORMAT)
        case "boolean": return value ? "Yes" : "No"
        case "image": return "Picture"
        case "number": return Number(value).toLocaleString()
        default: return String(value)
    }
}

/** A stored row's value for one field, from its column or from `fields` */
export function rowValue(recordType, row, key) {
    const column = columnFields(recordType)[key]
    return column ? row[column] : row.fields?.[key]
}

/** How many rows have each option of a choice field, in the definition's order, then "Not set" */
export function countByOption(recordType, key, rows) {
    const field = recordType.fields.find((f) => f.key === key)
    const counts = new Map(field.options.map((o) => [o.value, 0]))
    let unset = 0
    for (const row of rows) {
        const value = rowValue(recordType, row, key)
        if (counts.has(value)) counts.set(value, counts.get(value) + 1)
        else unset += 1
    }
    const result = field.options.map((o) => ({ value: o.value, label: o.label, tone: o.tone ?? null, count: counts.get(o.value) }))
    return unset > 0 ? [...result, { value: null, label: "Not set", tone: "muted", count: unset }] : result
}

/** Per record type: how many there are, and how many were added this calendar month */
export function overviewCounts(definition, rows, now = new Date()) {
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
    return definition.recordTypes.map((type) => {
        const ofType = rows.filter((r) => r.record_type === type.key)
        return {
            key: type.key,
            label: type.plural,
            icon: type.icon,
            total: ofType.length,
            thisMonth: ofType.filter((r) => new Date(r.created_at) >= monthStart).length,
        }
    })
}

/** A label inside a sentence: "customer", but "KPI" and "KPIs" keep their capitals */
export function nounText(label) {
    const text = String(label ?? "")
    return /^[A-Z]{2,}s?$/.test(text) ? text : text.toLowerCase()
}
