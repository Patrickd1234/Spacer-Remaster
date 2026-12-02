import { test } from "node:test"
import assert from "node:assert/strict"
import { runInvites } from "./inviteSend.js"

const entry = (email, state = "new") => ({ email, state, personId: null, name: null })
const ok = { data: { status: "invited_new" }, error: null, status: 200 }

test("sends people and new addresses, never current members or invalid ones, results in order", async () => {
    const sent = []
    const results = await runInvites(
        [entry("a@x.com"), entry("m@x.com", "member"), entry("p@x.com", "person"), entry("bad@", "invalid")],
        async (email) => { sent.push(email); return email === "p@x.com" ? { data: { status: "added_existing" }, error: null } : ok },
    )
    assert.deepEqual(sent.sort(), ["a@x.com", "p@x.com"])
    assert.deepEqual(results.map((r) => [r.email, r.state]), [["a@x.com", "invited"], ["p@x.com", "added"]])
})

test("after the email limit, other new people are skipped but organization people still added", async () => {
    const sent = []
    const results = await runInvites(
        [entry("a@x.com"), entry("b@x.com"), entry("p@x.com", "person")],
        async (email) => {
            sent.push(email)
            if (email === "a@x.com") return { data: null, error: "Email rate limit exceeded", status: 500 }
            return { data: { status: "added_existing" }, error: null }
        },
        { concurrency: 1 },
    )
    assert.deepEqual(sent, ["a@x.com", "p@x.com"])
    assert.deepEqual(results.map((r) => r.state), ["rate_limited", "skipped", "added"])
})

test("a refusal of permission stops everything still waiting", async () => {
    const results = await runInvites(
        [entry("a@x.com"), entry("b@x.com", "person")],
        async () => ({ data: null, error: "no", status: 403 }),
        { concurrency: 1 },
    )
    assert.deepEqual(results.map((r) => r.state), ["forbidden", "skipped"])
})

test("a thrown call becomes a failed result and reports every answer as it comes", async () => {
    const seen = []
    const results = await runInvites([entry("a@x.com")], async () => { throw new Error("offline") }, { onResult: (email, r) => seen.push([email, r.state]) })
    assert.deepEqual(seen, [["a@x.com", "failed"]])
    assert.equal(results[0].state, "failed")
})

test("runs no more than the given number at once", async () => {
    let running = 0
    let most = 0
    await runInvites(Array.from({ length: 7 }, (_, i) => entry(`p${i}@x.com`)), async () => {
        running += 1
        most = Math.max(most, running)
        await new Promise((resolve) => setTimeout(resolve, 5))
        running -= 1
        return ok
    }, { concurrency: 3 })
    assert.equal(most, 3)
})
