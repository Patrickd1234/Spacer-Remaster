// In-app notifications: who sees which activity, and per-user read state.
//
// Scope rules (the user's own actions are never notified):
// - Members: activity that concerns them — tasks assigned to them, being added
//   to a project, invitations sent to their email.
// - Admins: everything in the projects of the departments (team spaces) they
//   are attached to, plus everything that concerns them.
// - Super admins: everything.
import { supabase } from "./supabase"

const NOTIFICATION_LIMIT = 20
const MAX_STORED_READ_IDS = 200
const ACTIVITY_COLUMNS = "id, action, entity_type, entity_id, actor_id, new_state, created_at, actor:users(name, email)"

// PostgREST filter values containing reserved characters must be quoted
const quote = (value) => `"${String(value).replace(/"/g, '\\"')}"`
const inList = (ids) => `(${ids.map(quote).join(",")})`

const fetchIds = async (query, label) => {
    const { data, error } = await query
    if (error) {
        console.warn(`Notification scope: unable to load ${label}`, error)
        return []
    }
    return (data || []).map((row) => row.id ?? row.team_space_id).filter(Boolean)
}

// OR conditions describing which activity concerns this user (and, for admins,
// their departments). Returns null when nothing can match.
const buildScopeConditions = async ({ userId, email, isAdmin }) => {
    const [taskIds, teamIds] = await Promise.all([
        fetchIds(supabase.from("tasks").select("id").eq("assignee_id", userId), "assigned tasks"),
        isAdmin
            ? fetchIds(supabase.from("memberships").select("team_space_id").eq("user_id", userId), "departments")
            : Promise.resolve([]),
    ])

    const projectIds = teamIds.length > 0
        ? await fetchIds(supabase.from("project_spaces").select("id").in("team_space_id", teamIds), "department projects")
        : []

    const conditions = [
        `entity_id.eq.${quote(userId)}`,                 // e.g. member_added for this user
        `new_state->>assignee_id.eq.${quote(userId)}`,   // task created for this user
    ]
    if (email) conditions.push(`new_state->>email.eq.${quote(email)}`) // invitations
    if (taskIds.length > 0) conditions.push(`entity_id.in.${inList(taskIds)}`)
    if (projectIds.length > 0) conditions.push(`new_state->>project_id.in.${inList(projectIds)}`)
    if (teamIds.length > 0) conditions.push(`new_state->>team_space_id.in.${inList(teamIds)}`)
    return conditions
}

// Activity for the header notification bell
export const fetchNotificationActivities = async ({ userId, email, isSuperAdmin, isAdmin, limit = NOTIFICATION_LIMIT }) => {
    if (!userId) return { data: [], error: null }

    let query = supabase
        .from("activity_log")
        .select(ACTIVITY_COLUMNS)
        .or(`actor_id.is.null,actor_id.neq.${quote(userId)}`)
        // A task created for this user already arrives as "X assigned you to …" (fetchPersonalNotifications)
        .or(`action.neq.created,new_state->>assignee_id.is.null,new_state->>assignee_id.neq.${quote(userId)}`)
        .order("created_at", { ascending: false })
        .limit(limit)

    if (!isSuperAdmin) {
        const conditions = await buildScopeConditions({ userId, email, isAdmin })
        query = query.or(conditions.join(",")).not("action", "in", "(login,signup)")
    }

    const { data, error } = await query
    return { data: data || [], error }
}

// Notifications the database wrote for this user: assigned a task, added to a
// project, a status change on a task they created, invited to a meeting
// (tasks_notify, project_members_notify, calendar_event_attendees_notify)
const PERSONAL_COLUMNS = "id, type, reference_type, reference_id, body, read_at, created_at"

export const fetchPersonalNotifications = async (userId, limit = NOTIFICATION_LIMIT) => {
    if (!userId) return { data: [], error: null }
    const { data, error } = await supabase
        .from("notifications")
        .select(PERSONAL_COLUMNS)
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(limit)
    return { data: data || [], error }
}

// ── The Notifications page (read state per account, since 20261128130000) ──
export const NOTIFICATIONS_PAGE_SIZE = 50
const UNREAD_COUNT_LIMIT = 1000

// A page of the user's notifications, newest first; `after` (the last row
// shown, { id, created_at }) continues behind it. Rows written in the same
// instant are ordered by id, so none is skipped between pages.
export const fetchNotificationsPage = async (userId, { after = null, limit = NOTIFICATIONS_PAGE_SIZE } = {}) => {
    if (!userId) return { data: [], error: null }
    let query = supabase
        .from("notifications")
        .select(PERSONAL_COLUMNS)
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(limit)
    if (after) {
        const at = quote(after.created_at)
        query = query.or(`created_at.lt.${at},and(created_at.eq.${at},id.lt.${quote(after.id)})`)
    }
    const { data, error } = await query
    return { data: data || [], error: error ? "Couldn't load your notifications. Try again." : null }
}

// The types of all unread notifications, for the per-category counts
export const fetchUnreadTypes = async (userId) => {
    if (!userId) return { data: [], error: null }
    const { data, error } = await supabase
        .from("notifications")
        .select("id, type")
        .eq("user_id", userId)
        .is("read_at", null)
        .limit(UNREAD_COUNT_LIMIT)
    if (error) console.warn("Unable to count unread notifications", error)
    return { data: data || [], error }
}

// Mark the given notifications read (or unread with { isRead: false }).
// Returns { readAt, error }.
export const setNotificationsRead = async (ids, { isRead = true } = {}) => {
    const readAt = isRead ? new Date().toISOString() : null
    if (!ids.length) return { readAt, error: null }
    const { error } = await supabase.from("notifications").update({ read_at: readAt }).in("id", ids)
    if (error) console.warn("Unable to update notifications", error)
    return { readAt, error: error ? "Couldn't update that. Try again." : null }
}

// Mark every unread notification of the user read
export const markAllNotificationsRead = async (userId) => {
    const readAt = new Date().toISOString()
    if (!userId) return { readAt, error: null }
    const { error } = await supabase.from("notifications").update({ read_at: readAt }).eq("user_id", userId).is("read_at", null)
    if (error) console.warn("Unable to mark notifications read", error)
    return { readAt, error: error ? "Couldn't mark them as read. Try again." : null }
}

// New notifications for the user as they're written; returns an unsubscribe
export const subscribeToNotifications = (userId, onInsert) => {
    if (!userId) return () => {}
    const channel = supabase
        .channel(`notifications_${userId}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
            (payload) => { if (payload.new) onInsert(payload.new) })
        .subscribe()
    return () => { supabase.removeChannel(channel) }
}

// Read state changed in the bell ("bell") or on the page ("page"), so the
// other one reloads; detail is { source }
export const NOTIFICATIONS_READ_EVENT = "notifications_read"
export const announceNotificationsRead = (source) =>
    window.dispatchEvent(new CustomEvent(NOTIFICATIONS_READ_EVENT, { detail: { source } }))

// Where a personal notification leads; tasks need their project, and comments
// their task, looked up on click
export const personalNotificationPath = async (notification) => {
    // An invited department can't open the project yet; the invite is answered on Home
    if (notification.type === "department_invite") return "/"
    // A nudge is about what's holding the project up: its Resolve tab
    if (notification.type === "department_nudge") return `/project_page/${notification.reference_id}?tab=resolve`
    if (notification.reference_type === "project") return `/project_page/${notification.reference_id}`
    if (notification.reference_type === "event") return "/calendar"
    let taskId = notification.reference_type === "task" ? notification.reference_id : null
    if (notification.reference_type === "comment") {
        const { data, error } = await supabase.from("comments").select("task_id").eq("id", notification.reference_id).maybeSingle()
        if (error) console.warn("Unable to find the comment's task", error)
        // A deleted comment: fall back to the task list
        taskId = data?.task_id ?? null
        if (!taskId) return "/tasks"
    }
    if (!taskId) return null
    const { data, error } = await supabase.from("tasks").select("project_id").eq("id", taskId).maybeSingle()
    if (error) console.warn("Unable to find the task's project", error)
    return data?.project_id ? `/project_page/${data.project_id}?task_id=${taskId}` : "/tasks"
}

// Open tasks assigned to the user, for the daily and deadline reminders (taskReminders.js)
export const fetchOpenAssignedTasks = async (userId) => {
    if (!userId) return { data: [], error: null }
    const query = (columns) => supabase.from("tasks").select(columns).eq("assignee_id", userId).neq("status", "done")
    let { data, error } = await query("id, title, due_date, status, remind_at")
    // Before migration 20261201100000 there's no remind_at: reminders still work without it
    if (error?.code === "42703") ({ data, error } = await query("id, title, due_date, status"))
    return { data: data || [], error }
}

// ── Read state (per user, per browser) ──────────────────────────────────────
// Everything up to lastReadAt counts as read ("Mark all read"); ids holds
// notifications read individually after that.
const readKey = (userId) => `notifications_read:${userId}`

export const loadReadState = (userId) => {
    try {
        const parsed = JSON.parse(localStorage.getItem(readKey(userId)) || "null")
        return {
            lastReadAt: typeof parsed?.lastReadAt === "string" ? parsed.lastReadAt : null,
            ids: Array.isArray(parsed?.ids) ? parsed.ids : [],
        }
    } catch {
        return { lastReadAt: null, ids: [] }
    }
}

const saveReadState = (userId, state) => {
    try {
        localStorage.setItem(readKey(userId), JSON.stringify(state))
    } catch (err) {
        console.warn("Unable to save notification read state", err)
    }
}

export const isActivityRead = (readState, activity) =>
    readState.ids.includes(String(activity.id)) ||
    Boolean(readState.lastReadAt && activity.created_at &&
        new Date(activity.created_at).getTime() <= new Date(readState.lastReadAt).getTime())

export const markActivityRead = (userId, readState, activityId) => {
    const id = String(activityId)
    if (readState.ids.includes(id)) return readState
    const next = { ...readState, ids: [...readState.ids, id].slice(-MAX_STORED_READ_IDS) }
    saveReadState(userId, next)
    return next
}

export const markAllActivitiesRead = (userId, newestCreatedAt) => {
    const next = { lastReadAt: newestCreatedAt || new Date().toISOString(), ids: [] }
    saveReadState(userId, next)
    return next
}
