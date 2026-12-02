// Inviting several people to a team space at once: reading what was typed or
// pasted, describing each person before sending, and reading each answer from
// the invite-department-member edge function. Pure, so it's tested on its own.

/** At most this many people per send: every one of them gets an email, and email is limited per day */
export const MAX_INVITES = 20

const EMAIL_PATTERN = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/
// Separators between pasted addresses; "Ada Lovelace <ada@x.com>" keeps only the address
const SEPARATORS = /[\s,;]+/

export const isEmail = (text) => EMAIL_PATTERN.test(String(text || "").trim())
export const normalEmail = (text) => String(text || "").trim().replace(/^mailto:/i, "").toLowerCase()

/**
 * The addresses in typed or pasted text, in order and without repeats.
 * Words without an "@" (the names in "Ada <ada@x.com>") are left out; words
 * with one that still aren't addresses come back as invalid so they can be fixed.
 */
export function splitInviteText(text) {
    const words = String(text || "")
        .replace(/[<>"'()[\]]/g, " ")
        .split(SEPARATORS)
        .map(normalEmail)
        .filter((word) => word.includes("@"))
    return [...new Set(words)]
}

/**
 * What happens to one address: "person" (in the organization, added straight
 * away), "new" (gets an email to create an account), "member" (already in
 * this team space, skipped) or "invalid".
 * people: the organization's people [{ id, name, email }]; memberIds: Set of
 * the team space's user ids.
 */
export function describeEmail(email, people, memberIds) {
    if (!isEmail(email)) return { email, state: "invalid", personId: null, name: null }
    const person = people.find((p) => normalEmail(p.email) === email)
    if (!person) return { email, state: "new", personId: null, name: null }
    return { email, state: memberIds.has(person.id) ? "member" : "person", personId: person.id, name: person.name || null }
}

/** The list with new addresses added at the end, each once */
export function addEmails(entries, emails, people, memberIds) {
    const known = new Set(entries.map((e) => e.email))
    const added = emails.map(normalEmail).filter((email) => email && !known.has(email) && known.add(email))
    return [...entries, ...added.map((email) => describeEmail(email, people, memberIds))]
}

/** Re-describes every entry, e.g. after the people or the team space change */
export const redescribe = (entries, people, memberIds) => entries.map((e) => describeEmail(e.email, people, memberIds))

/** Counts for the form: who will be sent, and why sending is blocked if it is */
export function inviteSummary(entries) {
    const count = (state) => entries.filter((e) => e.state === state).length
    const people = count("person")
    const newPeople = count("new")
    const toSend = people + newPeople
    const invalid = count("invalid")
    const problem = invalid > 0
        ? `Fix or remove ${invalid === 1 ? "the address" : `the ${invalid} addresses`} in red.`
        : toSend > MAX_INVITES
            ? `You can invite up to ${MAX_INVITES} people at a time. Remove ${toSend - MAX_INVITES}.`
            : null
    return { people, newPeople, members: count("member"), invalid, toSend, problem, canSend: toSend > 0 && !problem }
}

/** People not yet in the team space whose name or email starts a word with the query */
export function suggestPeople(people, memberIds, entries, query, limit = 6) {
    const q = String(query || "").trim().toLowerCase()
    if (!q) return []
    const taken = new Set(entries.map((e) => e.email))
    const matches = (text) => String(text || "").toLowerCase().split(/[\s.@_-]+/).some((word) => word.startsWith(q))
        || String(text || "").toLowerCase().startsWith(q)
    return people
        .filter((p) => p.email && !memberIds.has(p.id) && !taken.has(normalEmail(p.email)))
        .filter((p) => matches(p.name) || matches(p.email))
        .slice(0, limit)
}

/**
 * One answer from invite-department-member ({ data, error, status } from
 * callEdgeFunction) as { state, message }. States: added, invited, already,
 * other_org, rate_limited, forbidden, failed.
 */
export function readInviteAnswer({ data, error, status }) {
    if (!error) {
        if (data?.status === "invited_new") return { state: "invited", message: "Invite email sent" }
        return { state: "added", message: "Added and told by email" }
    }
    const text = String(error)
    if (status === 403) return { state: "forbidden", message: "You can't add people to this team space." }
    if (/already a member/i.test(text)) return { state: "already", message: "Already in this team space" }
    if (/another organization/i.test(text)) return { state: "other_org", message: "In another organization, so not invited" }
    if (status === 429 || /rate limit|too many/i.test(text)) return { state: "rate_limited", message: "Email limit reached. Try again later." }
    return { state: "failed", message: text || "Couldn't invite them." }
}

/** States that ended well, and those worth trying again */
export const DONE_STATES = new Set(["added", "invited", "already"])
export const RETRY_STATES = new Set(["failed", "rate_limited"])

/** One line for the results: "3 added, 2 invited, 1 not sent" */
export function resultsLine(results) {
    const count = (states) => results.filter((r) => states.includes(r.state)).length
    const parts = [
        [count(["added"]), "added"],
        [count(["invited"]), "invited by email"],
        [count(["already"]), "already in the team space"],
        [count(["other_org", "rate_limited", "forbidden", "failed", "skipped"]), "not sent"],
    ].filter(([n]) => n > 0).map(([n, label]) => `${n} ${label}`)
    return parts.join(", ")
}
