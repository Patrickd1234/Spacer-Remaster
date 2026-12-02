import { useCallback, useEffect, useState } from "react"
import { loadFresh, readCache } from "../dataCache"

// Runs `load` (a stable async () => ({ data, error })) and tracks
// { status: "loading" | "error" | "ready", data }. Returns [state, reload, refresh]:
// reload shows the loading state again; refresh swaps in new data quietly and
// keeps what is shown if the request fails (for live updates).
// With a `cacheKey` (dataCache.js), the last copy shows at once ("ready") and
// the load replaces it quietly; a failed load then keeps the copy shown.
export function useResource(load, cacheKey = null) {
    const [state, setState] = useState(() => {
        const hit = cacheKey ? readCache(cacheKey) : null
        return hit ? { status: "ready", data: hit.value } : { status: "loading", data: null }
    })

    // Through the cache when there's a key: shared requests, and saved on success
    const run = useCallback(() => (cacheKey ? loadFresh(cacheKey, load) : load()), [cacheKey, load])

    const settle = useCallback((result) =>
        setState((current) => {
            if (!result.error) return { status: "ready", data: result.data }
            // Keep a copy already shown rather than replace it with an error
            return current.status === "ready" && cacheKey ? current : { status: "error", data: null }
        }), [cacheKey])

    useEffect(() => {
        let active = true
        run().then((result) => { if (active) settle(result) })
        return () => { active = false }
    }, [run, settle])

    const reload = useCallback(() => {
        setState({ status: "loading", data: null })
        run().then(settle)
    }, [run, settle])

    const refresh = useCallback(() => {
        run().then((result) => { if (!result.error) settle(result) })
    }, [run, settle])

    return [state, reload, refresh]
}
