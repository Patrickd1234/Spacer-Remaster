import { test } from "node:test"
import assert from "node:assert/strict"
import { batches, outcomesFor, groupBySameValues, BULK_BATCH_SIZE } from "./bulkOutcomes.js"

test("ids are split into batches of at most the batch size, in order", () => {
    const ids = Array.from({ length: 250 }, (_, i) => i)
    const parts = batches(ids)
    assert.deepEqual(parts.map((p) => p.length), [BULK_BATCH_SIZE, BULK_BATCH_SIZE, 50])
    assert.deepEqual(parts.flat(), ids)
    assert.deepEqual(batches([]), [])
    assert.deepEqual(batches([1, 2, 3], 2), [[1, 2], [3]])
})

test("tasks the request returned succeeded; the rest were refused", () => {
    const outcomes = outcomesFor(["a", "b", "c"], [{ id: "a" }, { id: "c" }], "not allowed")
    assert.deepEqual(outcomes, [
        { id: "a", error: null },
        { id: "b", error: "not allowed" },
        { id: "c", error: null },
    ])
})

test("ids match whether they come back as numbers or strings", () => {
    assert.deepEqual(outcomesFor([7], [{ id: "7" }], "no"), [{ id: 7, error: null }])
})

test("no rows back means every task was refused", () => {
    assert.deepEqual(outcomesFor(["a"], null, "no"), [{ id: "a", error: "no" }])
})

test("tasks going back to the same values share one group", () => {
    const groups = groupBySameValues([
        ["a", { priority: "medium" }],
        ["b", { priority: "low" }],
        ["c", { priority: "medium" }],
    ])
    assert.deepEqual(groups, [
        { ids: ["a", "c"], values: { priority: "medium" } },
        { ids: ["b"], values: { priority: "low" } },
    ])
})

test("key order and missing vs null don't split a group", () => {
    const groups = groupBySameValues([
        ["a", { status: "todo", column_id: null }],
        ["b", { column_id: undefined, status: "todo" }],
    ])
    assert.equal(groups.length, 1)
    assert.deepEqual(groups[0].ids, ["a", "b"])
})

test("no tasks, no groups", () => {
    assert.deepEqual(groupBySameValues([]), [])
})
