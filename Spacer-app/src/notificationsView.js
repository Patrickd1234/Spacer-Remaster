// The Notifications page (design screen 8): categories, titles, icons and
// date groups for rows of the notifications table ({ id, type, reference_type,
// reference_id, body, read_at, created_at }). The rows are written by the
// database (notify_user), so every entry comes from something that happened.
// Kept free of Supabase so `npm test` can load it.
import { statusLabel, STATUS_VALUES } from "./taskStatuses.js"

export const NOTIFICATION_CATEGORIES = [
    { id: "all", label: "All", icon: "inbox" },
    { id: "blocking", label: "Blocking", icon: "schedule" },
    { id: "updates", label: "Updates", icon: "stacks" },
    { id: "assignments", label: "Assignments", icon: "group" },
    { id: "mentions", label: "Mentions", icon: "alternate_email" },
]

// type → category, title (design: short, with a full stop) and icon
const TYPES = {
    task_blocked: { category: "blocking", title: "A dependency was added.", icon: "link" },
    department_holdup: { category: "blocking", title: "Your task is holding up other work.", icon: "schedule" },
    department_nudge: { category: "blocking", title: "Your department was nudged.", icon: "campaign" },
    assignment: { category: "assignments", title: "You were assigned a task.", icon: "assignment_ind" },
    project_added: { category: "assignments", title: "You were added to a project.", icon: "group_add" },
    department_invite: { category: "assignments", title: "Your department was invited to a project.", icon: "handshake" },
    mention: { category: "mentions", title: "You were mentioned.", icon: "alternate_email" },
    comment: { category: "mentions", title: "New comment on your task.", icon: "chat_bubble" },
    task_unblocked: { category: "updates", title: "Task unblocked.", icon: "lock_open" },
    status_change: { category: "updates", title: "A task changed status.", icon: "sync" },
    deadline_changed: { category: "updates", title: "A deadline was updated.", icon: "calendar_month" },
    department_invite_reply: { category: "updates", title: "A department answered your invite.", icon: "handshake" },
    meeting_invite: { category: "updates", title: "You were invited to a meeting.", icon: "event" },
}
const FALLBACK = { category: "updates", title: "Something changed.", icon: "notifications" }

const typeInfo = (type) => TYPES[type] || FALLBACK

// status_change bodies end in the raw status ('"X" moved to in_review')
const STATUS_TAIL = new RegExp(` moved to (${STATUS_VALUES.join("|")})$`)
const completedStatus = (notification) =>
    notification.type === "status_change" && STATUS_TAIL.exec(notification.body || "")?.[1] === "done"

export const categoryOf = (notification) => typeInfo(notification.type).category

export const isBlocking = (notification) => categoryOf(notification) === "blocking"

export function notificationTitle(notification) {
    if (completedStatus(notification)) return "A task was completed."
    return typeInfo(notification.type).title
}

export function notificationIcon(notification) {
    if (completedStatus(notification)) return "check_circle"
    return typeInfo(notification.type).icon
}

// The body, with a status name as people read it ("moved to In review")
export function notificationDetail(notification) {
    const body = notification.body || ""
    return body.replace(STATUS_TAIL, (_, status) => ` moved to ${statusLabel(status)}`)
}

export const isUnread = (notification) => !notification.read_at

export function filterByCategory(notifications, category, { isUnreadOnly = false } = {}) {
    return notifications.filter((n) =>
        (category === "all" || categoryOf(n) === category) && (!isUnreadOnly || isUnread(n)))
}

// Unread per category ({ all, blocking, updates, assignments, mentions }) from
// rows carrying at least `type`
export function unreadCounts(unreadRows) {
    const counts = Object.fromEntries(NOTIFICATION_CATEGORIES.map((c) => [c.id, 0]))
    for (const row of unreadRows) {
        counts.all += 1
        counts[categoryOf(row)] += 1
    }
    return counts
}

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
const DAY_MS = 24 * 60 * 60 * 1000
// Whole calendar days between the two dates' days (DST-safe by rounding)
const daysBetween = (earlier, later) => Math.round((startOfDay(later) - startOfDay(earlier)) / DAY_MS)

// Some ICU versions put a narrow no-break space before AM/PM
const NARROW_SPACE = String.fromCharCode(0x202f)
const clock = (date) => date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replaceAll(NARROW_SPACE, " ")

// "10:24 AM" today, "Yesterday, 4:28 PM", then "24 Nov, 4:28 PM"
export function timeLabel(value, now = new Date()) {
    const date = new Date(value)
    const days = daysBetween(date, now)
    if (days <= 0) return clock(date)
    if (days === 1) return `Yesterday, ${clock(date)}`
    const day = date.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(date.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}) })
    return `${day}, ${clock(date)}`
}

// "Today", "Yesterday", a weekday within the week ("Monday"), then a date
export function dayHeading(value, now = new Date()) {
    const date = new Date(value)
    const days = daysBetween(date, now)
    if (days <= 0) return "Today"
    if (days === 1) return "Yesterday"
    if (days < 7) return date.toLocaleDateString("en-GB", { weekday: "long" })
    return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", ...(date.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}) })
}

// Newest-first rows into [{ key, heading, items }] by local day
export function groupByDay(notifications, now = new Date()) {
    const groups = []
    for (const notification of notifications) {
        const date = new Date(notification.created_at)
        const key = startOfDay(date).toISOString()
        const last = groups[groups.length - 1]
        if (last?.key === key) last.items.push(notification)
        else groups.push({ key, heading: dayHeading(date, now), items: [notification] })
    }
    return groups
}

// Rows in the list after marking `ids` read (readAt) or unread (null)
export function withReadState(notifications, ids, readAt) {
    const idSet = new Set(ids.map(String))
    return notifications.map((n) => (idSet.has(String(n.id)) ? { ...n, read_at: readAt } : n))
}

// Rows after "Mark all as read" at `readAt`: unread rows up to then become
// read; rows already read keep their time, and later arrivals stay unread
export function withAllRead(notifications, readAt) {
    const cutoff = new Date(readAt).getTime()
    return notifications.map((n) => (!n.read_at && new Date(n.created_at).getTime() <= cutoff ? { ...n, read_at: readAt } : n))
}

// Newest first; rows written in the same instant by id, as the database pages them
export const newestFirst = (a, b) =>
    new Date(b.created_at) - new Date(a.created_at) || (String(a.id) < String(b.id) ? 1 : String(a.id) > String(b.id) ? -1 : 0)

// Merge newly arrived rows (realtime, an older page) into the list without duplicates
export function mergeNewest(notifications, incoming) {
    const seen = new Set(notifications.map((n) => String(n.id)))
    const fresh = incoming.filter((n) => !seen.has(String(n.id)))
    return [...fresh, ...notifications].sort(newestFirst)
}
