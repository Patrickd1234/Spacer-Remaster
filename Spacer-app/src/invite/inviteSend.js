import { readInviteAnswer } from "./inviteList.js"

// Sends a list of invites a few at a time through `invite(email)` (which
// resolves to callEdgeFunction's { data, error, status }), reporting each
// answer through onResult(email, { state, message }) as it arrives.
// - "You can't add people here" stops everything still waiting.
// - Once the email limit is hit, the other new people aren't tried (each would
//   hit it too); people already in the organization still are, since adding
//   them doesn't depend on their email going out.
// Resolves to every result, in the order of `entries`.

const DEFAULT_CONCURRENCY = 3
const SKIPPED = {
    forbidden: { state: "skipped", message: "Not sent: you can't add people to this team space." },
    rate_limited: { state: "skipped", message: "Not sent: the email limit was reached. Try again later." },
}

export async function runInvites(entries, invite, { onResult = () => {}, concurrency = DEFAULT_CONCURRENCY } = {}) {
    const queue = entries.filter((e) => e.state === "person" || e.state === "new")
    const results = new Map()
    let stopAll = false
    let stopNew = false
    const record = (email, result) => {
        results.set(email, result)
        onResult(email, result)
    }

    const worker = async () => {
        while (queue.length > 0) {
            const entry = queue.shift()
            if (stopAll) { record(entry.email, SKIPPED.forbidden); continue }
            if (stopNew && entry.state === "new") { record(entry.email, SKIPPED.rate_limited); continue }
            let result
            try {
                result = readInviteAnswer(await invite(entry.email))
            } catch (error) {
                console.error("Inviting failed:", error)
                result = { state: "failed", message: "Couldn't reach Spacer. Check your connection." }
            }
            if (result.state === "forbidden") stopAll = true
            if (result.state === "rate_limited") stopNew = true
            record(entry.email, result)
        }
    }
    await Promise.all(Array.from({ length: Math.max(1, Math.min(concurrency, queue.length)) }, worker))
    return entries.filter((e) => results.has(e.email)).map((e) => ({ ...e, ...results.get(e.email) }))
}
