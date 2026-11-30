// Filters for a project's tasks (roadmap phase 2). The same filters drive the
// board, the list view and saved views, and live in the page's address so a
// filtered view can be shared as a link. Kept free of imports beyond plain
// helpers so `npm test` can load it without Supabase.

import { isTaskOverdue } from "../boardGrouping.js"

// URL parameter for each filter; "view" (board or list) sits beside them.
// "project" is only offered on the Tasks page, which shows every project.
export const FILTER_KEYS = ["q", "assignee", "type", "priority", "label", "status", "due", "project"]

export const EMPTY_FILTERS = Object.freeze(Object.fromEntries(FILTER_KEYS.map((k) => [k, ""])))

export const DUE_OPTIONS = [
    { value: "overdue", label: "Overdue" },
    { value: "week", label: "Due in the next 7 days" },
    { value: "none", label: "No due date" },
]

const DAY_MS = 24 * 60 * 60 * 1000

// Filters from URL search params (or a plain object, e.g. a saved view)
export function filtersFrom(source) {
    const read = (key) => (typeof source?.get === "function" ? source.get(key) : source?.[key])
    return Object.fromEntries(FILTER_KEYS.map((k) => [k, String(read(k) ?? "").slice(0, 200)]))
}

// Only the filters that are set, for the URL or a saved view
export function activeFilters(filters) {
    return Object.fromEntries(FILTER_KEYS.filter((k) => filters[k]).map((k) => [k, filters[k]]))
}

export function hasFilters(filters) {
    return FILTER_KEYS.some((k) => filters[k])
}

// ctx: { currentUserId, labelIdsOf(task) -> [id], keyOf(task) -> "WEB-12" | null, now }
export function matchesTaskFilters(task, filters, ctx = {}) {
    const now = ctx.now ?? new Date()

    if (filters.q) {
        const needle = filters.q.trim().toLowerCase()
        const haystack = [task.title, task.description, ctx.keyOf?.(task)].filter(Boolean).join(" ").toLowerCase()
        if (needle && !haystack.includes(needle)) return false
    }

    if (filters.assignee) {
        const wanted = filters.assignee === "me" ? ctx.currentUserId : filters.assignee
        if (filters.assignee === "none" ? task.assignee_id : String(task.assignee_id) !== String(wanted)) return false
    }

    if (filters.project) {
        if (filters.project === "none" ? task.project_id : String(task.project_id) !== filters.project) return false
    }

    if (filters.type && (task.type || "task") !== filters.type) return false
    if (filters.priority && (task.priority || "medium") !== filters.priority) return false
    if (filters.status && task.status !== filters.status) return false
    if (filters.label && !(ctx.labelIdsOf?.(task) || []).includes(filters.label)) return false

    if (filters.due === "overdue" && !isTaskOverdue(task, now)) return false
    if (filters.due === "none" && task.due_date) return false
    if (filters.due === "week") {
        if (!task.due_date || task.status === "done") return false
        const due = new Date(task.due_date).getTime()
        if (due < now.getTime() || due > now.getTime() + 7 * DAY_MS) return false
    }
    return true
}
