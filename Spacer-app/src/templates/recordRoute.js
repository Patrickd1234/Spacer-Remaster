// Which record page a template workspace shows, read from and written to the
// project page's address, so a record can be linked to and Back works:
//   ?record=new&type=customer          add a customer (full page)
//   ?record=<id>                       the record's page (profile)
//   ?record=<id>&view=edit             change it (full page)
//   ?record=<id>&view=log&type=<child> add a child record to it (Log Interaction)
// No imports, so `npm test` can load it.

const RECORD_PARAMS = ["record", "view", "type"]
const ID = /^[0-9a-f-]{36}$/i
const TYPE = /^[a-z_]{1,40}$/

/** { kind: "new" | "profile" | "edit" | "log", id?, type? }, or null when no record page is open */
export function parseRecordRoute(searchParams) {
    const record = searchParams.get("record")
    const view = searchParams.get("view")
    const type = searchParams.get("type")
    if (!record) return null
    if (record === "new") return TYPE.test(type ?? "") ? { kind: "new", type } : null
    if (!ID.test(record)) return null
    if (view === "edit") return { kind: "edit", id: record }
    if (view === "log") return TYPE.test(type ?? "") ? { kind: "log", id: record, type } : null
    return { kind: "profile", id: record }
}

/** The address's parameters with `route` in place of any record page (null closes it) */
export function withRecordRoute(searchParams, route) {
    const next = new URLSearchParams(searchParams)
    for (const key of RECORD_PARAMS) next.delete(key)
    if (!route) return next
    next.set("record", route.kind === "new" ? "new" : route.id)
    if (route.kind === "edit" || route.kind === "log") next.set("view", route.kind)
    if (route.kind === "new" || route.kind === "log") next.set("type", route.type)
    return next
}
