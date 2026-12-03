import { test, beforeEach } from "node:test"
import assert from "node:assert/strict"

// A small in-memory localStorage for node
class FakeStorage {
    constructor() { this.map = new Map(); this.isFull = false }
    get length() { return this.map.size }
    key(i) { return [...this.map.keys()][i] ?? null }
    getItem(k) { return this.map.has(k) ? this.map.get(k) : null }
    setItem(k, v) {
        if (this.isFull && !this.map.has(k)) throw new Error("QuotaExceededError")
        this.map.set(k, String(v))
    }
    removeItem(k) { this.map.delete(k) }
}
globalThis.localStorage = new FakeStorage()

const {
    readCache, writeCache, isStale, loadFresh, invalidateCache, invalidateCachePrefix, clearUserCache, resetMemoryCacheForTests,
} = await import("./dataCache.js")

const signIn = (id) => globalThis.localStorage.setItem("userId", id)

beforeEach(() => {
    globalThis.localStorage = new FakeStorage()
    resetMemoryCacheForTests()
    signIn("user-a")
})

test("a written entry reads back, from memory and from storage after a reload", () => {
    writeCache("project:1:tasks", [{ id: 1 }], { now: 1000 })
    assert.deepEqual(readCache("project:1:tasks"), { value: [{ id: 1 }], at: 1000 })
    resetMemoryCacheForTests() // a new page load
    assert.deepEqual(readCache("project:1:tasks"), { value: [{ id: 1 }], at: 1000 })
})

test("persist: false keeps an entry in memory only", () => {
    writeCache("project:1:files", ["signed link"], { persist: false })
    assert.ok(readCache("project:1:files"))
    resetMemoryCacheForTests()
    assert.equal(readCache("project:1:files"), null)
})

test("each user only sees their own entries, and nothing is cached when signed out", () => {
    writeCache("roles", "a's roles")
    signIn("user-b")
    assert.equal(readCache("roles"), null)
    globalThis.localStorage.removeItem("userId")
    writeCache("roles", "nobody's")
    assert.equal(readCache("roles"), null)
})

test("isStale compares the entry's age with the limit", () => {
    assert.equal(isStale(null, 1000), true)
    assert.equal(isStale({ at: 0 }, 1000, 500), false)
    assert.equal(isStale({ at: 0 }, 1000, 1500), true)
})

test("loadFresh caches a success, keeps the old copy on an error, and shares a request in flight", async () => {
    writeCache("org:9:users", ["old"])
    let calls = 0
    const loader = async () => { calls += 1; return { data: ["new"], error: null } }
    const [first, second] = await Promise.all([loadFresh("org:9:users", loader), loadFresh("org:9:users", loader)])
    assert.equal(calls, 1)
    assert.deepEqual(first, second)
    assert.deepEqual(readCache("org:9:users").value, ["new"])

    await loadFresh("org:9:users", async () => ({ data: null, error: "offline" }))
    assert.deepEqual(readCache("org:9:users").value, ["new"])
})

test("invalidating a prefix forgets only those entries", () => {
    writeCache("project:1:tasks", 1)
    writeCache("project:1:members", 2)
    writeCache("project:12:tasks", 3)
    writeCache("roles", 4)
    invalidateCachePrefix("project:1:")
    resetMemoryCacheForTests()
    assert.equal(readCache("project:1:tasks"), null)
    assert.equal(readCache("project:1:members"), null)
    assert.equal(readCache("project:12:tasks").value, 3)
    assert.equal(readCache("roles").value, 4)
})

test("invalidating one key leaves the rest", () => {
    writeCache("project:1:tasks", 1)
    writeCache("project:1:members", 2)
    invalidateCache("project:1:tasks")
    assert.equal(readCache("project:1:tasks"), null)
    assert.equal(readCache("project:1:members").value, 2)
})

test("signing out clears that user's entries only", () => {
    writeCache("roles", "a")
    signIn("user-b")
    writeCache("roles", "b")
    clearUserCache("user-a")
    resetMemoryCacheForTests()
    assert.equal(readCache("roles").value, "b")
    signIn("user-a")
    assert.equal(readCache("roles"), null)
})

test("when storage is full the oldest entries make room", () => {
    writeCache("old", 1, { now: 1 })
    writeCache("newer", 2, { now: 2 })
    globalThis.localStorage.isFull = true
    // A full store refuses new keys until room is made; dropping old ones frees it
    const store = globalThis.localStorage
    const original = store.removeItem.bind(store)
    store.removeItem = (k) => { original(k); store.isFull = false }
    writeCache("newest", 3, { now: 3 })
    resetMemoryCacheForTests()
    assert.equal(readCache("old"), null)
    assert.equal(readCache("newest").value, 3)
})

test("an unreadable saved entry is ignored", () => {
    globalThis.localStorage.setItem("spacers.cache.v1.user-a.broken", "{not json")
    assert.equal(readCache("broken"), null)
})
