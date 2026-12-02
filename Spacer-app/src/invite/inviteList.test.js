import { test } from "node:test"
import assert from "node:assert/strict"
import {
    MAX_INVITES, isEmail, splitInviteText, describeEmail, addEmails, redescribe,
    inviteSummary, suggestPeople, readInviteAnswer, resultsLine,
} from "./inviteList.js"

const people = [
    { id: "u1", name: "Ada Lovelace", email: "Ada@Circle.com" },
    { id: "u2", name: "Grace Hopper", email: "grace@circle.com" },
    { id: "u3", name: "Alan Turing", email: "alan@circle.com" },
]
const members = new Set(["u2"])

test("splits pasted lists on commas, semicolons, spaces and new lines", () => {
    assert.deepEqual(splitInviteText("a@x.com, b@x.com;c@x.com\nd@x.com\te@x.com  f@x.com"), ["a@x.com", "b@x.com", "c@x.com", "d@x.com", "e@x.com", "f@x.com"])
})

test("keeps only the address from 'Name <address>' and drops repeats in any case", () => {
    assert.deepEqual(splitInviteText('Ada Lovelace <Ada@X.com>, "Bob" <bob@x.com>, ada@x.com'), ["ada@x.com", "bob@x.com"])
})

test("strips mailto: and keeps words with @ that aren't addresses so they can be fixed", () => {
    assert.deepEqual(splitInviteText("mailto:a@x.com bad@ hello"), ["a@x.com", "bad@"])
})

test("isEmail accepts ordinary addresses and refuses broken ones", () => {
    assert.equal(isEmail("a.b+c@sub.x.io"), true)
    for (const bad of ["bad@", "@x.com", "a@x", "a b@x.com", ""]) assert.equal(isEmail(bad), false, bad)
})

test("describes each address: organization person, new, already a member, invalid", () => {
    assert.deepEqual(describeEmail("ada@circle.com", people, members), { email: "ada@circle.com", state: "person", personId: "u1", name: "Ada Lovelace" })
    assert.equal(describeEmail("grace@circle.com", people, members).state, "member")
    assert.equal(describeEmail("new@else.com", people, members).state, "new")
    assert.equal(describeEmail("bad@", people, members).state, "invalid")
})

test("addEmails appends without repeats and doesn't change the list it was given", () => {
    const first = addEmails([], ["ada@circle.com"], people, members)
    const second = addEmails(first, ["ADA@circle.com", "new@else.com", "new@else.com"], people, members)
    assert.equal(first.length, 1)
    assert.deepEqual(second.map((e) => e.email), ["ada@circle.com", "new@else.com"])
})

test("redescribe follows a change of team space", () => {
    const entries = addEmails([], ["grace@circle.com"], people, members)
    assert.equal(redescribe(entries, people, new Set()).at(0).state, "person")
})

test("summary counts who will be sent and blocks on invalid addresses", () => {
    const entries = addEmails([], ["ada@circle.com", "new@else.com", "grace@circle.com", "bad@"], people, members)
    const summary = inviteSummary(entries)
    assert.equal(summary.toSend, 2)
    assert.equal(summary.members, 1)
    assert.equal(summary.canSend, false)
    assert.match(summary.problem, /in red/)
})

test("summary blocks more than the limit and says how many to remove", () => {
    const emails = Array.from({ length: MAX_INVITES + 2 }, (_, i) => `p${i}@x.com`)
    const summary = inviteSummary(addEmails([], emails, people, members))
    assert.equal(summary.canSend, false)
    assert.match(summary.problem, /Remove 2/)
})

test("summary with only current members can't send", () => {
    assert.equal(inviteSummary(addEmails([], ["grace@circle.com"], people, members)).canSend, false)
})

test("suggests people by the start of a name or email word, leaving out members and those picked", () => {
    assert.deepEqual(suggestPeople(people, members, [], "a").map((p) => p.id), ["u1", "u3"])
    assert.deepEqual(suggestPeople(people, members, [], "tur").map((p) => p.id), ["u3"])
    assert.deepEqual(suggestPeople(people, members, [], "grace"), [])
    const picked = addEmails([], ["ada@circle.com"], people, members)
    assert.deepEqual(suggestPeople(people, members, picked, "a").map((p) => p.id), ["u3"])
    assert.deepEqual(suggestPeople(people, members, [], "  "), [])
})

test("reads the edge function's answers", () => {
    assert.equal(readInviteAnswer({ data: { status: "invited_new" }, error: null }).state, "invited")
    assert.equal(readInviteAnswer({ data: { status: "added_existing" }, error: null }).state, "added")
    assert.equal(readInviteAnswer({ data: null, error: "a@x.com is already a member of Marketing.", status: 409 }).state, "already")
    assert.equal(readInviteAnswer({ data: null, error: "a@x.com already belongs to another organization.", status: 409 }).state, "other_org")
    assert.equal(readInviteAnswer({ data: null, error: "Email rate limit exceeded", status: 500 }).state, "rate_limited")
    assert.equal(readInviteAnswer({ data: null, error: "nope", status: 403 }).state, "forbidden")
    assert.deepEqual(readInviteAnswer({ data: null, error: "Boom", status: 500 }), { state: "failed", message: "Boom" })
})

test("results line counts each outcome once", () => {
    const results = [{ state: "added" }, { state: "added" }, { state: "invited" }, { state: "failed" }, { state: "skipped" }]
    assert.equal(resultsLine(results), "2 added, 1 invited by email, 2 not sent")
})
