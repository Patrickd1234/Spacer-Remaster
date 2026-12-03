import { test } from "node:test"
import assert from "node:assert/strict"
import { epicsIn, tasksInEpic, epicProgress, epicOf } from "./epics.js"

const tasks = [
    { id: "e2", type: "epic", title: "Website launch" },
    { id: "e1", type: "epic", title: "Checkout revamp" },
    { id: "a", title: "Pay by card", epic_id: "e1", status: "done" },
    { id: "b", title: "Address form", epic_id: "e1", status: "todo" },
    { id: "c", title: "Basket page", epic_id: "e1", status: "in_progress" },
    { id: "d", title: "Unrelated", status: "todo" },
]

test("epicsIn lists the epics alphabetically", () => {
    assert.deepEqual(epicsIn(tasks).map((t) => t.id), ["e1", "e2"])
})

test("tasksInEpic lists unfinished work first", () => {
    assert.deepEqual(tasksInEpic("e1", tasks).map((t) => t.id), ["b", "c", "a"])
    assert.deepEqual(tasksInEpic("e2", tasks), [])
})

test("epicProgress counts done tasks", () => {
    assert.deepEqual(epicProgress("e1", tasks), { done: 1, total: 3, percent: 33 })
    assert.deepEqual(epicProgress("e2", tasks), { done: 0, total: 0, percent: 0 })
})

test("epicOf finds a task's epic, ignoring links to non-epics", () => {
    assert.equal(epicOf(tasks[2], tasks).id, "e1")
    assert.equal(epicOf(tasks[5], tasks), null)
    assert.equal(epicOf({ epic_id: "d" }, tasks), null)
})
