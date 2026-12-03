import { test } from "node:test"
import assert from "node:assert/strict"
import { attendeeRemovalFilter } from "./attendeeFilter.js"

test("people and departments are removed by one filter", () => {
    const filter = attendeeRemovalFilter([
        { kind: "user", id: "u1" }, { kind: "team", id: "t1" }, { kind: "user", id: "u2" },
    ])
    assert.equal(filter, "user_id.in.(u1,u2),team_space_id.in.(t1)")
})

test("only the kinds present are in the filter", () => {
    assert.equal(attendeeRemovalFilter([{ kind: "team", id: "t1" }]), "team_space_id.in.(t1)")
    assert.equal(attendeeRemovalFilter([{ kind: "user", id: "u1" }]), "user_id.in.(u1)")
})

test("nobody to remove means no request", () => {
    assert.equal(attendeeRemovalFilter([]), null)
})
