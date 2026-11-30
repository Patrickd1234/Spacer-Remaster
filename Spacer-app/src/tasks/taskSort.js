// Sorting for the project list view (roadmap phase 2). The sort is kept in the
// address as "sort=due" or "sort=-due" (a leading minus = descending).

export const SORT_COLUMNS = ["key", "title", "type", "status", "priority", "assignee", "due", "created"]

const PRIORITY_RANK = { urgent: 0, high: 1, medium: 2, low: 3 }
const STATUS_RANK = { todo: 0, in_progress: 1, done: 2 }
const TYPE_RANK = { epic: 0, story: 1, task: 2, bug: 3 }

// "-due" -> { column: "due", descending: true }; unknown -> null (keep the stored order)
export function parseSort(value) {
    const text = String(value ?? "")
    const descending = text.startsWith("-")
    const column = descending ? text.slice(1) : text
    return SORT_COLUMNS.includes(column) ? { column, descending } : null
}

export function sortParam(sort) {
    return sort ? `${sort.descending ? "-" : ""}${sort.column}` : ""
}

// Clicking a header: sort by it ascending, then descending, then not at all
export function nextSort(current, column) {
    if (!current || current.column !== column) return { column, descending: false }
    return current.descending ? null : { column, descending: true }
}

const text = (value) => String(value ?? "").toLowerCase()
const time = (value) => (value ? new Date(value).getTime() : null)

// ctx: { nameOf(userId) -> name, numberOf(task) -> task number }
function valueOf(task, column, ctx) {
    switch (column) {
        case "key": return task.task_number ?? null
        case "title": return text(task.title)
        case "type": return TYPE_RANK[task.type || "task"]
        case "status": return STATUS_RANK[task.status] ?? 9
        case "priority": return PRIORITY_RANK[task.priority || "medium"] ?? 9
        case "assignee": return task.assignee_id ? text(ctx.nameOf?.(task.assignee_id)) : null
        case "due": return time(task.due_date)
        case "created": return time(task.created_at)
        default: return null
    }
}

// A new sorted list; empty values (no assignee, no due date) always go last
export function sortTasks(tasks, sort, ctx = {}) {
    if (!sort) return tasks
    const direction = sort.descending ? -1 : 1
    return [...tasks].sort((a, b) => {
        const x = valueOf(a, sort.column, ctx)
        const y = valueOf(b, sort.column, ctx)
        if (x === y) return 0
        if (x === null) return 1
        if (y === null) return -1
        return (x < y ? -1 : 1) * direction
    })
}
