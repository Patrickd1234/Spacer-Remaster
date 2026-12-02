import { test } from "node:test"
import assert from "node:assert/strict"
import { startupFromCache, startupToCache } from "./startupCache.js"

const fresh = (userId, extra) => ({ userId, ...extra })

test("fresh, error-free answers are remembered", () => {
    const saved = startupToCache({
        userId: "u1",
        mfaSetupCheck: fresh("u1", { required: false }),
        passwordStatus: fresh("u1", { hasPassword: true }),
        orgStatus: fresh("u1", { orgId: "org-1" }),
    })
    assert.deepEqual(saved, { mfaSetupRequired: false, hasPassword: true, orgId: "org-1" })
})

test("an account with an authenticator, never asked about setup, is remembered as not required", () => {
    const saved = startupToCache({
        userId: "u1",
        mfaSetupCheck: null,
        passwordStatus: fresh("u1", { hasPassword: true }),
        orgStatus: fresh("u1", { orgId: null }),
    })
    assert.deepEqual(saved, { mfaSetupRequired: false, hasPassword: true, orgId: null })
})

test("nothing is remembered from remembered, failed, missing or other users' answers", () => {
    const base = {
        userId: "u1",
        mfaSetupCheck: fresh("u1", { required: false }),
        passwordStatus: fresh("u1", { hasPassword: true }),
        orgStatus: fresh("u1", { orgId: "org-1" }),
    }
    assert.equal(startupToCache({ ...base, orgStatus: { ...base.orgStatus, isCached: true } }), null)
    assert.equal(startupToCache({ ...base, orgStatus: { ...base.orgStatus, failed: true } }), null)
    assert.equal(startupToCache({ ...base, passwordStatus: fresh("u1", { hasPassword: null }) }), null)
    assert.equal(startupToCache({ ...base, orgStatus: fresh("u2", { orgId: "org-1" }) }), null)
    assert.equal(startupToCache({ ...base, userId: null }), null)
})

test("remembered answers come back as App state, marked as remembered", () => {
    const state = startupFromCache("u1", { mfaSetupRequired: false, hasPassword: true, orgId: "org-1" })
    assert.deepEqual(state, {
        mfaSetupCheck: { userId: "u1", required: false, isCached: true },
        passwordStatus: { userId: "u1", hasPassword: true, isCached: true },
        orgStatus: { userId: "u1", orgId: "org-1", isCached: true },
    })
})

test("a malformed or empty saved value is ignored", () => {
    assert.equal(startupFromCache("u1", null), null)
    assert.equal(startupFromCache("u1", { mfaSetupRequired: "no", hasPassword: true, orgId: null }), null)
    assert.equal(startupFromCache("u1", { mfaSetupRequired: false, hasPassword: true, orgId: 5 }), null)
    assert.equal(startupFromCache(null, { mfaSetupRequired: false, hasPassword: true, orgId: null }), null)
})
