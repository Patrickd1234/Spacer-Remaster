import { test } from "node:test"
import assert from "node:assert/strict"
import { recentCounts, statusSegments, priorityBreakdown, workload, groupActivityByDay } from "./projectSummary.js"

const NOW = new Date(2026, 11, 1, 12, 0)
const daysFromNow = (n) => new Date(NOW.getTime() + n * 864e5).toISOString()

test("recent counts: finished and created in the last 7 days, due in the next 7, overdue now", () => {
    const tasks = [
        { status: "done", completed_at: daysFromNow(-2), created_at: daysFromNow(-20) },
        { status: "done", completed_at: daysFromNow(-9), created_at: daysFromNow(-1) },
        { status: "todo", created_at: daysFromNow(-3), due_date: daysFromNow(3) },
        { status: "in_progress", created_at: daysFromNow(-30), due_date: daysFromNow(-1) },
        { status: "done", created_at: daysFromNow(-30), due_date: daysFromNow(-1), completed_at: null },
        { status: "todo", created_at: daysFromNow(-30), due_date: daysFromNow(10) },
    ]
    assert.deepEqual(recentCounts(tasks, NOW), { completed: 1, created: 2, dueSoon: 1, overdue: 1 })
})

test("recent counts ignore missing or broken dates", () => {
    assert.deepEqual(recentCounts([{ status: "todo", created_at: "not a date", due_date: null }], NOW), { completed: 0, created: 0, dueSoon: 0, overdue: 0 })
})

test("status segments follow the board's columns, then Overdue, with the board's counts", () => {
    const columns = [
        { key: "c1", name: "Backlog", base_status: "todo" },
        { key: "c2", name: "Doing", base_status: "in_progress" },
        { key: "c3", name: "Done", base_status: "done" },
    ]
    const tasks = [
        { status: "todo" }, { status: "todo", due_date: daysFromNow(-1) }, { status: "done" }, { status: "done" },
    ]
    const segments = statusSegments(tasks, columns, NOW)
    assert.deepEqual(segments.map((s) => [s.label, s.count]), [["Backlog", 1], ["Doing", 0], ["Done", 2], ["Overdue", 1]])
    assert.equal(segments.at(-1).dot, "bg-danger")
})

test("priorities are listed highest first; unknown or missing ones are No priority", () => {
    const rows = priorityBreakdown([{ priority: "high" }, { priority: "high" }, { priority: "medium" }, {}, { priority: "odd" }])
    assert.deepEqual(rows.map((r) => [r.label, r.count]), [["Urgent", 0], ["High", 2], ["Normal", 1], ["Low", 0], ["No priority", 2]])
})

test("workload counts open tasks per person, busiest first, Unassigned last", () => {
    const people = [{ id: "a", name: "Ada" }, { id: "b", name: "Ben" }]
    const tasks = [
        { status: "todo", assignee_id: "b" }, { status: "todo", assignee_id: "a" }, { status: "in_review", assignee_id: "b" },
        { status: "done", assignee_id: "a" }, { status: "todo", assignee_id: null }, { status: "todo", assignee_id: "gone" },
    ]
    assert.deepEqual(workload(tasks, people), [
        { id: "b", name: "Ben", count: 2, percent: 40 },
        { id: "a", name: "Ada", count: 1, percent: 20 },
        { id: "gone", name: "Former member", count: 1, percent: 20 },
        { id: null, name: "Unassigned", count: 1, percent: 20 },
    ])
})

test("workload doesn't call people former members before the list has loaded", () => {
    assert.deepEqual(workload([{ status: "todo", assignee_id: "a" }], []).map((r) => r.name), ["…"])
})

test("workload is empty when nothing is open", () => {
    assert.deepEqual(workload([{ status: "done", assignee_id: "a" }]), [])
})

test("activity is grouped by day, newest first, with Today and Yesterday", () => {
    const entries = [
        { id: 1, created_at: new Date(2026, 11, 1, 9).toISOString() },
        { id: 2, created_at: new Date(2026, 11, 1, 8).toISOString() },
        { id: 3, created_at: new Date(2026, 10, 30, 18).toISOString() },
        { id: 4, created_at: new Date(2026, 10, 24, 10).toISOString() },
        { id: 5, created_at: "bad" },
    ]
    const groups = groupActivityByDay(entries, NOW)
    assert.deepEqual(groups.map((g) => [g.label === "Today" || g.label === "Yesterday" ? g.label : "date", g.items.map((i) => i.id)]), [
        ["Today", [1, 2]], ["Yesterday", [3]], ["date", [4]],
    ])
    assert.doesNotMatch(groups[2].label, /2026/)
})
