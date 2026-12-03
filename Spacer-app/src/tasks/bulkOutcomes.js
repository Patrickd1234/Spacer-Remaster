// Changes to several tasks at once (taskViewsData.js) are sent as one request
// per batch instead of one per task. Row-level security quietly skips tasks
// the person can't change, so the rows a request returns say which went
// through. These are the pure parts of that, tested in bulkOutcomes.test.js.

// Ids per request: keeps the request's address (?id=in.(…)) a safe length
export const BULK_BATCH_SIZE = 100

/** `ids` split into batches of at most `size`. */
export function batches(ids, size = BULK_BATCH_SIZE) {
    const out = []
    for (let i = 0; i < ids.length; i += size) out.push(ids.slice(i, i + size))
    return out
}

/**
 * One outcome per id, in order: no error when the request returned its row,
 * `refusedMessage` when it didn't (the person may not change that task).
 * @returns {{ id: unknown, error: string | null }[]}
 */
export function outcomesFor(ids, returnedRows, refusedMessage) {
    const changed = new Set((returnedRows || []).map((row) => String(row.id)))
    return ids.map((id) => ({ id, error: changed.has(String(id)) ? null : refusedMessage }))
}

// The same values written the same way, whatever the order of their keys
const valuesKey = (values) => JSON.stringify(Object.keys(values).sort().map((key) => [key, values[key] ?? null]))

/**
 * Tasks that get the same values, grouped so each group is one request
 * (e.g. putting back a bulk change: everything that was "Normal" goes back
 * together). `entries`: [[id, values]]. Returns [{ ids, values }], in first-seen order.
 */
export function groupBySameValues(entries) {
    const groups = new Map()
    for (const [id, values] of entries) {
        const key = valuesKey(values)
        if (!groups.has(key)) groups.set(key, { ids: [], values })
        groups.get(key).ids.push(id)
    }
    return [...groups.values()]
}
