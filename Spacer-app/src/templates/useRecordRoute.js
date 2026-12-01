import { useSearchParams } from "react-router-dom"
import { parseRecordRoute, withRecordRoute } from "./recordRoute"

/** The open record page (recordRoute.js) and the ways to move between pages */
export default function useRecordRoute() {
    const [searchParams, setSearchParams] = useSearchParams()
    const go = (route, options) => setSearchParams((prev) => withRecordRoute(prev, route), options)
    return {
        route: parseRecordRoute(searchParams),
        open: (id, options) => go({ kind: "profile", id }, options),
        openNew: (type) => go({ kind: "new", type }),
        edit: (id) => go({ kind: "edit", id }),
        log: (id, type) => go({ kind: "log", id, type }),
        close: () => go(null),
        // The task panel opens over whatever page is showing (?task_id=)
        openTask: (taskId) => setSearchParams((prev) => {
            const next = new URLSearchParams(prev)
            next.set("task_id", taskId)
            return next
        }),
    }
}
