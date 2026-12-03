import { test } from "node:test"
import assert from "node:assert/strict"
import { EMPTY_FILTERS, filtersFrom, activeFilters, hasFilters, matchesTaskFilters } from "./taskFilters.js"

const now = new Date("2026-11-27T12:00:00")
const ctx = {
    now,
    currentUserId: "me-id",
    labelIdsOf: (t) => t.labels || [],
    keyOf: (t) => (t.number ? `WEB-${t.number}` : null),
}
const task = (fields) => ({ id: "t", title: "Fix login", status: "todo", ...fields })
const matches = (t, filters) => matchesTaskFilters(t, { ...EMPTY_FILTERS, ...filters }, ctx)

test("no filters matches every task", () => {
    assert.equal(matches(task({}), {}), true)
    assert.equal(hasFilters(EMPTY_FILTERS), false)
})

test("text matches the title, description and task key, ignoring case", () => {
    assert.equal(matches(task({}), { q: "LOGIN" }), true)
    assert.equal(matches(task({ description: "Safari only" }), { q: "safari" }), true)
    assert.equal(matches(task({ number: 12 }), { q: "web-12" }), true)
    assert.equal(matches(task({}), { q: "signup" }), false)
})

test("assignee: a person, me, or nobody", () => {
    assert.equal(matches(task({ assignee_id: "u1" }), { assignee: "u1" }), true)
    assert.equal(matches(task({ assignee_id: "u2" }), { assignee: "u1" }), false)
    assert.equal(matches(task({ assignee_id: "me-id" }), { assignee: "me" }), true)
    assert.equal(matches(task({ assignee_id: null }), { assignee: "none" }), true)
    assert.equal(matches(task({ assignee_id: "u1" }), { assignee: "none" }), false)
})

test("type and priority treat missing values as their defaults", () => {
    assert.equal(matches(task({}), { type: "task" }), true)
    assert.equal(matches(task({ type: "bug" }), { type: "task" }), false)
    assert.equal(matches(task({ priority: null }), { priority: "medium" }), true)
    assert.equal(matches(task({ priority: "high" }), { priority: "high" }), true)
})

test("project: one project, or tasks outside any project", () => {
    assert.equal(matches(task({ project_id: "p1" }), { project: "p1" }), true)
    assert.equal(matches(task({ project_id: "p2" }), { project: "p1" }), false)
    assert.equal(matches(task({ project_id: null }), { project: "none" }), true)
    assert.equal(matches(task({ project_id: "p1" }), { project: "none" }), false)
})

test("status and label", () => {
    assert.equal(matches(task({ status: "done" }), { status: "todo" }), false)
    assert.equal(matches(task({ labels: ["l1", "l2"] }), { label: "l2" }), true)
    assert.equal(matches(task({}), { label: "l2" }), false)
})

test("due: overdue, this week, none", () => {
    assert.equal(matches(task({ due_date: "2026-11-20" }), { due: "overdue" }), true)
    assert.equal(matches(task({ due_date: "2026-11-20", status: "done" }), { due: "overdue" }), false)
    assert.equal(matches(task({ due_date: "2026-12-01" }), { due: "week" }), true)
    assert.equal(matches(task({ due_date: "2026-12-20" }), { due: "week" }), false)
    assert.equal(matches(task({ due_date: null }), { due: "none" }), true)
    assert.equal(matches(task({ due_date: "2026-12-01" }), { due: "none" }), false)
})

test("filtersFrom reads URL params or a saved object; activeFilters keeps the set ones", () => {
    const fromUrl = filtersFrom(new URLSearchParams("type=bug&q=login&view=list"))
    assert.deepEqual(activeFilters(fromUrl), { q: "login", type: "bug" })
    assert.deepEqual(activeFilters(filtersFrom({ priority: "high" })), { priority: "high" })
    assert.equal(filtersFrom(null).q, "")
})
