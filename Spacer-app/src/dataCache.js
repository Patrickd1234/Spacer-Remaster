// A small stale-while-revalidate cache for data the app loads again and again
// (startup checks, roles, a project's tasks and people). A page shows the saved
// copy at once and loads a fresh one behind it, so a repeat visit doesn't wait
// on the network.
//
// - Kept in memory, and (unless `persist: false`) in this browser's storage,
//   per signed-in user, so another account on this browser never sees it.
// - Each entry has its own age. Invalidation is by key or key prefix (one
//   project's entries, say), never everything; only signing out clears a
//   user's entries, so their data doesn't stay on a shared computer.
// - The same request made twice at once is sent once (in-flight sharing).
// - Storage is best effort: blocked or full storage falls back to memory, and
//   the oldest entries make room when it's full.
// The database still decides every read and write; a cached copy only decides
// what shows first.

const STORAGE_PREFIX = "spacers.cache.v1."
// Entries larger than this stay in memory only (localStorage is ~5 MB per site)
const MAX_PERSISTED_CHARS = 400_000
// Saved entries per user; the oldest go first
const MAX_PERSISTED_ENTRIES = 80

const memory = new Map() // `${owner}|${key}` -> { value, at }
const inFlight = new Map() // `${owner}|${key}` -> Promise

const storage = () => {
    try {
        return globalThis.localStorage ?? null
    } catch {
        return null
    }
}

// The signed-in user (App.jsx keeps it in localStorage); "" when signed out
function ownerId() {
    try {
        return storage()?.getItem("userId") || ""
    } catch {
        return ""
    }
}

const memoryKey = (owner, key) => `${owner}|${key}`
const storageKey = (owner, key) => `${STORAGE_PREFIX}${owner}.${key}`

// This user's saved entries: [{ storageKey, at }]
function savedEntries(store, owner) {
    const prefix = `${STORAGE_PREFIX}${owner}.`
    const entries = []
    for (let i = 0; i < store.length; i++) {
        const name = store.key(i)
        if (!name?.startsWith(prefix)) continue
        let at = 0
        try {
            at = JSON.parse(store.getItem(name))?.at || 0
        } catch {
            // unreadable: oldest, so it goes first
        }
        entries.push({ storageKey: name, at })
    }
    return entries
}

function dropOldest(store, owner, count) {
    savedEntries(store, owner)
        .sort((a, b) => a.at - b.at)
        .slice(0, count)
        .forEach((entry) => store.removeItem(entry.storageKey))
}

function persist(owner, key, entry) {
    const store = storage()
    if (!store || !owner) return
    let text
    try {
        text = JSON.stringify(entry)
    } catch {
        return
    }
    if (text.length > MAX_PERSISTED_CHARS) return
    const name = storageKey(owner, key)
    try {
        if (store.getItem(name) === null) {
            const extra = savedEntries(store, owner).length + 1 - MAX_PERSISTED_ENTRIES
            if (extra > 0) dropOldest(store, owner, extra)
        }
        store.setItem(name, text)
    } catch {
        // Full: make room once, then give up (memory still has it)
        try {
            dropOldest(store, owner, 10)
            store.setItem(name, text)
        } catch {
            // storage unavailable
        }
    }
}

/**
 * The cached copy of `key`, or null. Memory first, then this browser's storage.
 * @returns {{ value: unknown, at: number } | null}
 */
export function readCache(key) {
    const owner = ownerId()
    if (!owner) return null
    const held = memory.get(memoryKey(owner, key))
    if (held) return held
    const store = storage()
    if (!store) return null
    try {
        const entry = JSON.parse(store.getItem(storageKey(owner, key)))
        if (!entry || typeof entry.at !== "number" || !("value" in entry)) return null
        memory.set(memoryKey(owner, key), entry)
        return entry
    } catch {
        return null
    }
}

/** Saves `value` as the current copy of `key`. `persist: false` keeps it in memory only. */
export function writeCache(key, value, { persist: shouldPersist = true, now = Date.now() } = {}) {
    const owner = ownerId()
    if (!owner) return
    const entry = { value, at: now }
    memory.set(memoryKey(owner, key), entry)
    if (shouldPersist) persist(owner, key, entry)
}

/** Whether the cached copy is older than `maxAgeMs` (or missing). */
export function isStale(entry, maxAgeMs, now = Date.now()) {
    return !entry || now - entry.at > maxAgeMs
}

/**
 * Loads `key` fresh with `loader` (a function resolving to { data, error }),
 * sharing a request already on its way. On success the result is cached; on
 * error the cached copy is kept. Resolves to the loader's { data, error }.
 */
export function loadFresh(key, loader, { persist: shouldPersist = true } = {}) {
    const owner = ownerId()
    const id = memoryKey(owner, key)
    const pending = inFlight.get(id)
    if (pending) return pending
    const request = Promise.resolve()
        .then(loader)
        .then((result) => {
            if (!result?.error && owner === ownerId()) writeCache(key, result.data, { persist: shouldPersist })
            return result
        })
        .finally(() => inFlight.delete(id))
    inFlight.set(id, request)
    return request
}

/** Forgets one entry, so the next read loads it fresh. */
export function invalidateCache(key) {
    const owner = ownerId()
    memory.delete(memoryKey(owner, key))
    try {
        storage()?.removeItem(storageKey(owner, key))
    } catch {
        // storage unavailable
    }
}

/** Forgets every entry whose key starts with `prefix` (e.g. "project:42:"), and only those. */
export function invalidateCachePrefix(prefix) {
    const owner = ownerId()
    for (const id of [...memory.keys()]) {
        if (id.startsWith(memoryKey(owner, prefix))) memory.delete(id)
    }
    const store = storage()
    if (!store) return
    try {
        const name = storageKey(owner, prefix)
        const names = []
        for (let i = 0; i < store.length; i++) {
            const candidate = store.key(i)
            if (candidate?.startsWith(name)) names.push(candidate)
        }
        names.forEach((n) => store.removeItem(n))
    } catch {
        // storage unavailable
    }
}

/**
 * Signing out: forgets that user's entries (memory and storage), so their data
 * doesn't stay on a shared computer. Other users' entries are left alone.
 */
export function clearUserCache(userId) {
    if (!userId) return
    for (const id of [...memory.keys()]) {
        if (id.startsWith(`${userId}|`)) memory.delete(id)
    }
    const store = storage()
    if (!store) return
    try {
        savedEntries(store, userId).forEach((entry) => store.removeItem(entry.storageKey))
    } catch {
        // storage unavailable
    }
}

// For tests: start from nothing in memory
export function resetMemoryCacheForTests() {
    memory.clear()
    inFlight.clear()
}
