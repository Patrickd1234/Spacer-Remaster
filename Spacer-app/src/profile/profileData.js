// Reads and saves the Profile page's data. The profile lives in public.users,
// the same row the Directory shows and edits (users_update_self lets people
// update their own row; users_guard_protected_columns keeps the email and
// organization out of reach, so the email changes through sign-in instead).

import { supabase } from "../supabase"
import { describeActivity, timeAgo } from "../activityLabels"

const PROFILE_COLUMNS = "id, name, email, job_title, location, timezone, description"
const ACTIVITY_LIMIT = 8

/**
 * The signed-in person's profile. `pendingEmail` is a new sign-in email
 * waiting for its confirmation links to be clicked.
 */
export async function loadProfile(authUser) {
    const { data, error } = await supabase.from("users").select(PROFILE_COLUMNS).eq("id", authUser.id).maybeSingle()
    if (error) console.error("Loading your profile failed:", error)

    // Only when the row is really missing, not when reading it failed
    if (!data && !error) await createMissingProfile(authUser)

    const meta = authUser.user_metadata || {}
    return {
        error,
        profile: {
            name: data?.name || meta.full_name || "",
            email: authUser.email || data?.email || "",
            pendingEmail: authUser.new_email || null,
            job_title: data?.job_title || "",
            location: data?.location || "",
            timezone: data?.timezone || "",
            // The bio used to be kept only in the sign-in details; the
            // Directory reads `description`, which wins once it's saved
            description: data ? (data.description ?? meta.bio ?? "") : (meta.bio || ""),
        },
    }
}

async function createMissingProfile(authUser) {
    const { error } = await supabase.from("users").insert({
        id: authUser.id,
        email: authUser.email,
        name: authUser.user_metadata?.full_name || "",
    })
    if (error) console.error("Creating your profile failed:", error)
}

/** Projects, open and finished tasks, account age and recent activity. */
export async function loadWorkSummary(authUser) {
    const [tasksRes, memberRes, activityRes] = await Promise.all([
        supabase.from("tasks").select("status, project_id").eq("assignee_id", authUser.id),
        supabase.from("project_members").select("project_id").eq("user_id", authUser.id),
        supabase
            .from("activity_log")
            .select("id, action, entity_type, new_state, created_at")
            .eq("actor_id", authUser.id)
            .neq("action", "login")
            .order("created_at", { ascending: false })
            .limit(ACTIVITY_LIMIT),
    ])
    for (const [what, res] of [["tasks", tasksRes], ["projects", memberRes], ["activity", activityRes]]) {
        if (res.error) console.error(`Loading your ${what} for the profile failed:`, res.error)
    }
    const tasks = tasksRes.data || []
    const projectIds = new Set([
        ...tasks.map((t) => t.project_id).filter(Boolean),
        ...(memberRes.data || []).map((m) => m.project_id),
    ])
    return {
        // null when it couldn't be counted, so the page shows a dash, not a wrong 0
        stats: {
            projects: tasksRes.error || memberRes.error ? null : projectIds.size,
            openTasks: tasksRes.error ? null : tasks.filter((t) => t.status !== "done").length,
            doneTasks: tasksRes.error ? null : tasks.filter((t) => t.status === "done").length,
            memberSince: new Date(authUser.created_at).toLocaleDateString(undefined, { month: "short", year: "numeric" }),
        },
        activity: (activityRes.data || []).map((row) => ({ ...describeActivity(row), id: row.id, time: timeAgo(row.created_at) })),
        activityError: activityRes.error || null,
    }
}

/**
 * Saves one profile field (already checked by normalizeProfileField).
 * Resolves to an error message, or null once saved.
 */
export async function saveProfileField(userId, key, value) {
    const { error } = await supabase.from("users").update({ [key]: value }).eq("id", userId)
    if (error) {
        console.error(`Saving your ${key} failed:`, error)
        return "Couldn't save. Please try again."
    }
    await syncSignInDetails(key, value)
    return null
}

// The name is also kept in the sign-in details (emails and the session read
// it), and the old bio there is cleared so it can't come back as a fallback.
// The profile itself is already saved, so a failure here is only logged.
async function syncSignInDetails(key, value) {
    const data = key === "name" ? { full_name: value } : key === "description" ? { bio: null } : null
    if (!data) return
    const { error } = await supabase.auth.updateUser({ data })
    if (error) console.error("Updating your sign-in details failed:", error)
}

/**
 * Asks to change the sign-in email: it changes once the links sent to the old
 * and new address are clicked. Resolves to an error message, or null.
 */
export async function requestEmailChange(email) {
    const { error } = await supabase.auth.updateUser({ email })
    if (error) {
        console.error("Changing your email failed:", error)
        return error.message || "Couldn't change your email. Please try again."
    }
    return null
}
