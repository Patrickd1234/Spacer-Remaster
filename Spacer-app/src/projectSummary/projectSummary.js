// The numbers behind a project's Summary tab, like Jira's project summary:
// what happened in the last week, where the work stands, its priorities and
// who has it. Pure (no React, no Supabase) so `npm test` can check it.

import { OVERDUE_COLUMN, groupTasksByColumn } from "../boardGrouping.js"
import { statusInfo } from "../taskStatuses.js"

export const RECENT_DAYS = 7
const DAY_MS = 24 * 60 * 60 * 1000

// Highest first; "medium" reads as Normal elsewhere in the app (My Space, the board)
export const PRIORITY_ORDER = [
    { id: "urgent", label: "Urgent" },
    { id: "high", label: "High" },
    { id: "medium", label: "Normal" },
    { id: "low", label: "Low" },
    { id: "none", label: "No priority" },
]

const isDone = (task) => task.status === "done"
const within = (value, from, to) => {
    if (!value) return false
    const time = new Date(value).getTime()
    return Number.isFinite(time) && time >= from && time <= to
}

/**
 * The four numbers at the top: finished, created, due in the next week
 * (open, not yet late) and overdue right now.
 */
export function recentCounts(tasks, now = new Date()) {
    const to = now.getTime()
    const from = to - RECENT_DAYS * DAY_MS
    const soon = to + RECENT_DAYS * DAY_MS
    return {
        completed: tasks.filter((t) => isDone(t) && within(t.completed_at, from, to)).length,
        created: tasks.filter((t) => within(t.created_at, from, to)).length,
        dueSoon: tasks.filter((t) => !isDone(t) && within(t.due_date, to, soon)).length,
        overdue: tasks.filter((t) => !isDone(t) && t.due_date && new Date(t.due_date).getTime() < to).length,
    }
}

/**
 * The status bar: one segment per board column, in board order, then Overdue,
 * with the same counts as the board. Columns without tasks are kept (the
 * legend lists them at 0); `dot` is the status colour the board uses.
 */
export function statusSegments(tasks, columns, now = new Date()) {
    const groups = groupTasksByColumn(tasks, columns, now)
    return [...columns, OVERDUE_COLUMN].map((column) => ({
        key: column.key,
        label: column.name,
        count: (groups[column.key] || []).length,
        dot: column.isOverdue ? "bg-danger" : statusInfo(column.base_status).dot,
    }))
}

/** Tasks per priority, highest first; tasks without one count as No priority. */
export function priorityBreakdown(tasks) {
    const known = new Set(PRIORITY_ORDER.map((p) => p.id))
    const counts = new Map(PRIORITY_ORDER.map((p) => [p.id, 0]))
    for (const task of tasks) {
        const id = known.has(task.priority) ? task.priority : "none"
        counts.set(id, counts.get(id) + 1)
    }
    return PRIORITY_ORDER.map((p) => ({ ...p, count: counts.get(p.id) }))
}

/**
 * Open work per person, busiest first (ties by name), Unassigned last.
 * people: [{ id, name, email }]; someone not in it shows as "Former member",
 * or "…" while the list is still empty (not loaded yet).
 * percent is of all open tasks, rounded.
 */
export function workload(tasks, people = []) {
    const unknownName = people.length ? "Former member" : "…"
    const open = tasks.filter((t) => !isDone(t))
    const byPerson = new Map()
    for (const task of open) {
        const id = task.assignee_id || null
        byPerson.set(id, (byPerson.get(id) || 0) + 1)
    }
    const nameOf = new Map(people.map((p) => [String(p.id), p.name || p.email]))
    const rows = [...byPerson].map(([id, count]) => ({
        id,
        name: id === null ? "Unassigned" : nameOf.get(String(id)) || unknownName,
        count,
        percent: open.length ? Math.round((count / open.length) * 100) : 0,
    }))
    return rows.sort((a, b) => {
        if ((a.id === null) !== (b.id === null)) return a.id === null ? 1 : -1
        return b.count - a.count || a.name.localeCompare(b.name)
    })
}

const dayKey = (date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`

/**
 * Activity grouped by day, newest first: "Today", "Yesterday", then
 * "Mon 24 Nov" (with the year when it isn't this year).
 */
export function groupActivityByDay(entries, now = new Date()) {
    const today = dayKey(now)
    const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))
    const groups = []
    for (const entry of entries) {
        const date = new Date(entry.created_at)
        if (Number.isNaN(date.getTime())) continue
        const key = dayKey(date)
        let group = groups.find((g) => g.key === key)
        if (!group) {
            group = { key, label: dayLabel(date, key, today, yesterday, now), items: [] }
            groups.push(group)
        }
        group.items.push(entry)
    }
    return groups
}

function dayLabel(date, key, today, yesterday, now) {
    if (key === today) return "Today"
    if (key === yesterday) return "Yesterday"
    const options = { weekday: "short", day: "numeric", month: "short" }
    if (date.getFullYear() !== now.getFullYear()) options.year = "numeric"
    return date.toLocaleDateString(undefined, options)
}
