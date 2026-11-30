import { test } from "node:test"
import assert from "node:assert/strict"
import { LINK_CHOICES, linkRow, describeLink, groupLinks, hasLink } from "./linkRules.js"

test("every choice makes a row the database accepts", () => {
    for (const choice of LINK_CHOICES) {
        const row = linkRow(choice.value, "me", "other")
        assert.ok(["blocks", "relates", "duplicates"].includes(row.kind))
        assert.notEqual(row.from_task_id, row.to_task_id)
    }
    assert.equal(linkRow("nonsense", "me", "other"), null)
})

test("'is blocked by' is stored as the other task blocking this one", () => {
    assert.deepEqual(linkRow("blocked_by", "me", "other"), { from_task_id: "other", to_task_id: "me", kind: "blocks" })
})

test("each side reads a link in its own words", () => {
    const link = { from_task_id: "a", to_task_id: "b", kind: "blocks" }
    assert.deepEqual(describeLink(link, "a"), { phrase: "Blocks", otherId: "b" })
    assert.deepEqual(describeLink(link, "b"), { phrase: "Is blocked by", otherId: "a" })
    const dup = { from_task_id: "a", to_task_id: "b", kind: "duplicates" }
    assert.equal(describeLink(dup, "b").phrase, "Is duplicated by")
    assert.equal(describeLink({ from_task_id: "a", to_task_id: "b", kind: "relates" }, "b").phrase, "Relates to")
})

test("groupLinks puts blockers first", () => {
    const links = [
        { id: 1, from_task_id: "me", to_task_id: "x", kind: "relates" },
        { id: 2, from_task_id: "y", to_task_id: "me", kind: "blocks" },
        { id: 3, from_task_id: "me", to_task_id: "z", kind: "blocks" },
    ]
    assert.deepEqual(groupLinks(links, "me").map(([phrase]) => phrase), ["Is blocked by", "Blocks", "Relates to"])
})

test("hasLink spots the same link either way round", () => {
    const links = [{ from_task_id: "a", to_task_id: "b", kind: "relates" }]
    assert.equal(hasLink(links, { from_task_id: "b", to_task_id: "a", kind: "relates" }), true)
    assert.equal(hasLink(links, { from_task_id: "a", to_task_id: "b", kind: "blocks" }), false)
})
