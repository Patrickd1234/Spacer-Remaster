import { test } from "node:test"
import assert from "node:assert/strict"
import { parseSort, sortParam, nextSort, sortTasks } from "./taskSort.js"

const ids = (list) => list.map((t) => t.id)

test("parseSort and sortParam round-trip, and reject unknown columns", () => {
    assert.deepEqual(parseSort("-due"), { column: "due", descending: true })
    assert.deepEqual(parseSort("title"), { column: "title", descending: false })
    assert.equal(parseSort("salary"), null)
    assert.equal(parseSort(null), null)
    assert.equal(sortParam({ column: "due", descending: true }), "-due")
    assert.equal(sortParam(null), "")
})

test("nextSort cycles ascending, descending, off", () => {
    const asc = nextSort(null, "due")
    assert.deepEqual(asc, { column: "due", descending: false })
    const desc = nextSort(asc, "due")
    assert.deepEqual(desc, { column: "due", descending: true })
    assert.equal(nextSort(desc, "due"), null)
    assert.deepEqual(nextSort(desc, "title"), { column: "title", descending: false })
})

test("priority sorts most urgent first; missing counts as normal", () => {
    const tasks = [{ id: "low", priority: "low" }, { id: "none" }, { id: "urgent", priority: "urgent" }]
    assert.deepEqual(ids(sortTasks(tasks, { column: "priority", descending: false })), ["urgent", "none", "low"])
})

test("tasks without a due date or assignee go last in both directions", () => {
    const tasks = [{ id: "none" }, { id: "dec", due_date: "2026-12-01" }, { id: "nov", due_date: "2026-11-01" }]
    assert.deepEqual(ids(sortTasks(tasks, { column: "due", descending: false })), ["nov", "dec", "none"])
    assert.deepEqual(ids(sortTasks(tasks, { column: "due", descending: true })), ["dec", "nov", "none"])

    const names = { u1: "Zara", u2: "Ade" }
    const people = [{ id: "a", assignee_id: "u1" }, { id: "b" }, { id: "c", assignee_id: "u2" }]
    assert.deepEqual(ids(sortTasks(people, { column: "assignee", descending: false }, { nameOf: (id) => names[id] })), ["c", "a", "b"])
})

test("no sort keeps the given order; sorting never changes the input", () => {
    const tasks = [{ id: "b", title: "B" }, { id: "a", title: "A" }]
    assert.equal(sortTasks(tasks, null), tasks)
    assert.deepEqual(ids(sortTasks(tasks, { column: "title", descending: false })), ["a", "b"])
    assert.deepEqual(ids(tasks), ["b", "a"])
})
