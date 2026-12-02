import { test } from "node:test"
import assert from "node:assert/strict"
import { groupChildRecords } from "./childRecords.js"

test("rows are split by type, keeping their order", () => {
    const rows = [
        { id: 1, record_type: "interaction" }, { id: 2, record_type: "note" }, { id: 3, record_type: "interaction" },
    ]
    assert.deepEqual(groupChildRecords(rows, ["interaction", "note"], 10), {
        interaction: [{ id: 1, record_type: "interaction" }, { id: 3, record_type: "interaction" }],
        note: [{ id: 2, record_type: "note" }],
    })
})

test("every asked-for type has a list, even with no rows", () => {
    assert.deepEqual(groupChildRecords([], ["interaction"], 10), { interaction: [] })
    assert.deepEqual(groupChildRecords(null, ["a", "b"], 10), { a: [], b: [] })
})

test("each type keeps at most its limit, and other types are ignored", () => {
    const rows = [1, 2, 3].map((id) => ({ id, record_type: "a" })).concat({ id: 9, record_type: "other" })
    assert.deepEqual(groupChildRecords(rows, ["a"], 2), { a: [{ id: 1, record_type: "a" }, { id: 2, record_type: "a" }] })
})
