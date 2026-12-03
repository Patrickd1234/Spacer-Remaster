// How a records table's search, filters, sorting and page become one
// template_records query, so they work over the whole data set and not only
// the rows on screen. No imports from Supabase, so `npm test` can load it.
import { columnFields } from "./templateEngine.js"

export const PAGE_SIZE = 25
// A record or business-unit field filters by the picked record's id (a test case's category)
const FILTERABLE_TYPES = new Set(["choice", "user", "record", "businessUnit"])

/** Where a field's value is: its own column, or a path into `fields` */
export function fieldPath(recordType, key) {
    return columnFields(recordType)[key] ?? `fields->>${key}`
}

/** The search text without characters that would end or nest the filter */
export function safeSearchTerm(text) {
    return String(text ?? "").replace(/[,()*\\%"]/g, " ").replace(/\s+/g, " ").trim()
}

/**
 * { or, eq, order, isArchived } for one page of records:
 * `or` is a PostgREST or-filter for the search (null when none),
 * `eq` the [path, value] pairs to match, `order` the sorting.
 */
export function recordQueryPlan(recordType, { search = "", filters = {}, sort = null, showArchived = false } = {}) {
    const term = safeSearchTerm(search)
    const searchKeys = recordType.searchFields ?? [recordType.titleField]
    const or = term ? searchKeys.map((key) => `${fieldPath(recordType, key)}.ilike.*${term}*`).join(",") : null

    const eq = recordType.fields
        .filter((field) => FILTERABLE_TYPES.has(field.type) && filters[field.key])
        .map((field) => [fieldPath(recordType, field.key), filters[field.key]])

    const sortField = sort && recordType.fields.find((f) => f.key === sort.key)
    const order = sortField
        ? { column: fieldPath(recordType, sortField.key), ascending: Boolean(sort.ascending) }
        : { column: "created_at", ascending: false }

    return { or, eq, order, isArchived: Boolean(showArchived) }
}

/** First and last row index (inclusive) of a page */
export function pageRange(page) {
    const start = Math.max(0, Math.floor(page) || 0) * PAGE_SIZE
    return [start, start + PAGE_SIZE - 1]
}
