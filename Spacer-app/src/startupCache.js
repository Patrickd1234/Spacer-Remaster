// The three startup answers App.jsx waits for (is two-factor setup required,
// does the account have a password, which organization), remembered from the
// last visit so a repeat visit opens without waiting on them. They're asked
// again in the background; the database still enforces each rule.

const isBool = (value) => typeof value === "boolean"

/**
 * The remembered answers as App's state, marked `isCached`, or null when
 * nothing usable is saved.
 * @param {string} userId the signed-in user
 * @param {unknown} saved what writeCache("startup") stored
 */
export function startupFromCache(userId, saved) {
    if (!userId || !saved || typeof saved !== "object") return null
    const { mfaSetupRequired, hasPassword, orgId } = saved
    if (!isBool(mfaSetupRequired) || !isBool(hasPassword) || !(orgId === null || typeof orgId === "string")) return null
    return {
        mfaSetupCheck: { userId, required: mfaSetupRequired, isCached: true },
        passwordStatus: { userId, hasPassword, isCached: true },
        orgStatus: { userId, orgId, isCached: true },
    }
}

/**
 * What to remember, once the password and organization answers are fresh
 * (not remembered ones) and loaded without errors; otherwise null.
 * `mfaSetupCheck` may be missing: accounts with an authenticator aren't asked.
 */
export function startupToCache({ userId, mfaSetupCheck, passwordStatus, orgStatus }) {
    if (!userId) return null
    const isFresh = (status) => status?.userId === userId && !status.isCached
    if (!isFresh(passwordStatus) || !isFresh(orgStatus)) return null
    if (orgStatus.failed || !isBool(passwordStatus.hasPassword)) return null
    const mfaSetupRequired = isFresh(mfaSetupCheck) ? Boolean(mfaSetupCheck.required) : false
    return { mfaSetupRequired, hasPassword: passwordStatus.hasPassword, orgId: orgStatus.orgId ?? null }
}
