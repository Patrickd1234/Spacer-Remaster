import { useEffect, useRef, useState } from "react"
import { readCache, writeCache } from "./dataCache"

// How long a change settles before it's saved (a drag can change tasks many times)
const SAVE_DELAY_MS = 400

/**
 * useState that starts from the copy remembered under `key` (dataCache.js) and
 * saves later changes back, so the next visit shows the data at once while the
 * page loads it fresh. Returns [value, setValue, wasCached]. A null `key`
 * makes it a plain useState. `persist: false` remembers for this tab only
 * (e.g. signed file links, which expire).
 */
export default function useCachedState(key, fallback, { persist = true } = {}) {
    const [initial] = useState(() => {
        const hit = key ? readCache(key) : null
        if (hit) return { value: hit.value, wasCached: true }
        return { value: typeof fallback === "function" ? fallback() : fallback, wasCached: false }
    })
    const [value, setValue] = useState(initial.value)
    // The starting value is either the cached copy or a placeholder: neither is saved
    const startValue = useRef(initial.value)
    // A change not saved yet, saved when the page closes
    const pending = useRef(null)

    useEffect(() => {
        if (!key || value === startValue.current) return undefined
        pending.current = { key, value, persist }
        const timer = setTimeout(() => {
            writeCache(key, value, { persist })
            pending.current = null
        }, SAVE_DELAY_MS)
        return () => clearTimeout(timer)
    }, [key, value, persist])

    useEffect(() => () => {
        const last = pending.current
        if (last) writeCache(last.key, last.value, { persist: last.persist })
    }, [])

    return [value, setValue, initial.wasCached]
}
