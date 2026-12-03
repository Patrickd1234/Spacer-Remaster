// Department invites go to invite-department-member as one call with every
// person (createDepartment.js). These read its answer; tested in inviteBatch.test.js.

// What the function answers when it predates lists (it only reads `email`)
const OLD_FUNCTION_ERROR = "email and team_space_id are required"

/** Whether a failed call came from the function version that takes one email per call. */
export function isOldInviteFunction(error, status) {
    return status === 400 && error === OLD_FUNCTION_ERROR
}

/**
 * The emails that weren't added or invited: those with an error in the
 * reply's `results`, or with no result at all (a reply that doesn't cover them).
 * @param {{ email: string }[]} people what was sent, in order
 * @param {{ results?: { email: string, error?: string }[] } | null} data the reply
 */
export function failedInviteEmails(people, data) {
    const byEmail = new Map((data?.results || []).map((r) => [String(r.email).toLowerCase(), r]))
    return people
        .filter(({ email }) => {
            const result = byEmail.get(email.trim().toLowerCase())
            return !result || Boolean(result.error)
        })
        .map(({ email }) => email)
}
