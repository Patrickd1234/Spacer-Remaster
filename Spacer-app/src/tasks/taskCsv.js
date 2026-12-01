// CSV export of a project's tasks (roadmap phase 2): the tasks the list view
// shows, in its order. Opens in Excel, Google Sheets or Numbers.

const STATUS = { todo: "To do", in_progress: "In progress", waiting: "Waiting", in_review: "In review", done: "Done" }
const PRIORITY = { low: "Low", medium: "Normal", high: "High", urgent: "Urgent" }
const TYPE = { task: "Task", bug: "Bug", story: "Story", epic: "Epic" }

const HEADERS = ["Key", "Type", "Title", "Description", "Status", "Priority", "Assignee", "Due date", "Labels", "Story points", "Created"]

// Quote what needs it, and stop a spreadsheet from running a cell as a formula
// (a title like "=HYPERLINK(...)" would otherwise execute when opened)
export function csvCell(value) {
    let text = value == null ? "" : String(value)
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

// ctx: { keyOf(task), nameOf(userId), labelNamesOf(task) -> [name] }
export function tasksToCsv(tasks, ctx = {}) {
    const rows = tasks.map((t) => [
        ctx.keyOf?.(t) || "",
        TYPE[t.type || "task"] || t.type,
        t.title,
        t.description || "",
        STATUS[t.status] || t.status,
        PRIORITY[t.priority || "medium"] || t.priority,
        t.assignee_id ? ctx.nameOf?.(t.assignee_id) || "" : "",
        t.due_date ? String(t.due_date).slice(0, 10) : "",
        (ctx.labelNamesOf?.(t) || []).join("; "),
        t.story_points ?? "",
        t.created_at ? String(t.created_at).slice(0, 10) : "",
    ])
    // Windows line endings: what Excel expects
    return [HEADERS, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n")
}

// "Website Redesign" on 27 Nov -> "website-redesign-tasks-2026-11-27.csv"
export function csvFileName(projectName, today) {
    const slug = String(projectName || "project").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "project"
    return `${slug}-tasks-${today}.csv`
}
