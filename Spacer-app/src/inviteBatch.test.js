import { test } from "node:test"
import assert from "node:assert/strict"
import { failedInviteEmails, isOldInviteFunction } from "./inviteBatch.js"

const people = [{ email: "Ann@x.com", role: "admin" }, { email: "bo@x.com", role: "member" }, { email: "cy@x.com", role: "member" }]

test("people with an error, or missing from the reply, failed", () => {
    const data = { results: [
        { email: "ann@x.com", status: "invited_new" },
        { email: "bo@x.com", error: "already a member" },
    ] }
    assert.deepEqual(failedInviteEmails(people, data), ["bo@x.com", "cy@x.com"])
})

test("everyone through means nobody failed", () => {
    const data = { results: people.map(({ email }) => ({ email: email.toLowerCase(), status: "added_existing" })) }
    assert.deepEqual(failedInviteEmails(people, data), [])
})

test("no reply means everyone failed", () => {
    assert.deepEqual(failedInviteEmails(people, null), ["Ann@x.com", "bo@x.com", "cy@x.com"])
})

test("the one-email-per-call function is recognised by its 400 answer to a list", () => {
    assert.equal(isOldInviteFunction("email and team_space_id are required", 400), true)
    assert.equal(isOldInviteFunction("You don't have permission to add members to this department.", 403), false)
    assert.equal(isOldInviteFunction("email and team_space_id are required", 500), false)
})
