import { test } from "node:test"
import assert from "node:assert/strict"
import { toPendingInvites, withoutPending, invitedLine } from "./pendingInviteList.js"

const rows = [
    { kind: "account", id: "u1", email: "new@x.com", name: "new", role: "member", invited_at: "2026-12-01T10:00:00Z", invited_by_name: "Dana" },
    { kind: "invite", id: "i1", email: "launch@x.com", name: null, role: "admin", invited_at: "2026-11-30T10:00:00Z", invited_by_name: null },
]

test("rows become invites with a key that's unique across both kinds", () => {
    const invites = toPendingInvites([...rows, { kind: "invite", id: "u1", email: "same-id@x.com" }])
    assert.deepEqual(invites.map((i) => i.key), ["account:u1", "invite:i1", "invite:u1"])
    assert.equal(invites[1].name, "")
    assert.equal(invites[1].invitedByName, "")
    assert.equal(invites[2].role, "member")
})

test("rows without an id or with an unknown kind are dropped", () => {
    assert.deepEqual(toPendingInvites([{ kind: "account" }, { kind: "other", id: "x" }, null]), [])
    assert.deepEqual(toPendingInvites(null), [])
})

test("pending accounts leave the members list; invites rows never were in it", () => {
    const members = [{ user_id: "u1" }, { user_id: "u2" }, { user_id: "i1" }]
    const pending = toPendingInvites(rows)
    assert.deepEqual(withoutPending(members, pending).map((m) => m.user_id), ["u2", "i1"])
})

test("with nothing pending the members list is returned as it was", () => {
    const members = [{ user_id: "u1" }]
    assert.equal(withoutPending(members, []), members)
})

test("the invited line says when and by whom", () => {
    const [account, invite] = toPendingInvites(rows)
    assert.equal(invitedLine(account, () => "2 days ago"), "Invited 2 days ago by Dana")
    assert.equal(invitedLine(invite, () => "Yesterday"), "Invited yesterday")
    assert.equal(invitedLine({ invitedAt: null, invitedByName: "" }, () => "never"), "Invited")
})
