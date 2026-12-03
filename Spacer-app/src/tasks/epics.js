// Epics (tasks.epic_id, migration 20261127120000): an epic is a task of type
// "epic" that groups the tasks working towards one bigger goal.

// The project's epics, alphabetical
export function epicsIn(tasks = []) {
    return tasks
        .filter((t) => t.type === "epic")
        .sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: "base" }))
}

// The tasks in an epic, unfinished first, then by title
export function tasksInEpic(epicId, tasks = []) {
    return tasks
        .filter((t) => t.epic_id != null && String(t.epic_id) === String(epicId))
        .sort((a, b) => (a.status === "done") - (b.status === "done") || a.title.localeCompare(b.title))
}

// { done, total, percent } for an epic; percent is 0 for an empty epic
export function epicProgress(epicId, tasks = []) {
    const inEpic = tasksInEpic(epicId, tasks)
    const done = inEpic.filter((t) => t.status === "done").length
    return { done, total: inEpic.length, percent: inEpic.length ? Math.round((done / inEpic.length) * 100) : 0 }
}

// The epic a task belongs to, if it's among these tasks
export function epicOf(task, tasks = []) {
    if (task?.epic_id == null) return null
    return tasks.find((t) => String(t.id) === String(task.epic_id) && t.type === "epic") || null
}
