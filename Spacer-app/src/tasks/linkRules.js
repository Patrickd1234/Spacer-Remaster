// Links between tasks (task_links, migration 20261127110000). A link is stored
// once, from one task to another; each side reads it in its own words.

// What people pick when adding a link from the task they're looking at.
// Blocking is a dependency (task_dependencies, the panel's Dependencies
// section), so it isn't offered here; older "blocks" links still show.
export const LINK_CHOICES = [
    { value: "relates", label: "Relates to" },
    { value: "duplicates", label: "Duplicates" },
    { value: "duplicated_by", label: "Is duplicated by" },
]

// The row to store for a choice made on task `taskId` about task `otherId`
export function linkRow(choice, taskId, otherId) {
    switch (choice) {
        case "blocks": return { from_task_id: taskId, to_task_id: otherId, kind: "blocks" }
        case "blocked_by": return { from_task_id: otherId, to_task_id: taskId, kind: "blocks" }
        case "relates": return { from_task_id: taskId, to_task_id: otherId, kind: "relates" }
        case "duplicates": return { from_task_id: taskId, to_task_id: otherId, kind: "duplicates" }
        case "duplicated_by": return { from_task_id: otherId, to_task_id: taskId, kind: "duplicates" }
        default: return null
    }
}

const PHRASES = {
    blocks: ["Blocks", "Is blocked by"],
    relates: ["Relates to", "Relates to"],
    duplicates: ["Duplicates", "Is duplicated by"],
}

// How a stored link reads from task `taskId`: { phrase, otherId }
export function describeLink(link, taskId) {
    const isFrom = String(link.from_task_id) === String(taskId)
    const [outgoing, incoming] = PHRASES[link.kind] || ["Linked to", "Linked to"]
    return { phrase: isFrom ? outgoing : incoming, otherId: isFrom ? link.to_task_id : link.from_task_id }
}

// The task's links grouped by phrase, blockers first, in a stable order
export function groupLinks(links, taskId) {
    const order = ["Is blocked by", "Blocks", "Duplicates", "Is duplicated by", "Relates to", "Linked to"]
    const groups = new Map()
    for (const link of links) {
        const { phrase } = describeLink(link, taskId)
        groups.set(phrase, [...(groups.get(phrase) || []), link])
    }
    return [...groups.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))
}

// Whether two tasks already have this kind of link, either way round
export function hasLink(links, row) {
    return links.some((l) => l.kind === row.kind && (
        (String(l.from_task_id) === String(row.from_task_id) && String(l.to_task_id) === String(row.to_task_id))
        || (String(l.from_task_id) === String(row.to_task_id) && String(l.to_task_id) === String(row.from_task_id))
    ))
}
