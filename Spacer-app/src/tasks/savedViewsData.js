import { supabase } from "../supabase"

// Reads and writes for saved views (migration 20261127110000). Row-level
// security shows people their own views plus the project's shared ones, and
// only lets project managers share. Every function returns { data, error }.

const VIEW_FIELDS = "id, project_id, owner_id, name, settings, is_shared, created_at"

const isMissingTable = (error) => error?.code === "42P01" || error?.code === "PGRST205"

// available: false until the migration has been applied
export async function fetchSavedViews(projectId) {
    const { data, error } = await supabase.from("saved_views").select(VIEW_FIELDS).eq("project_id", projectId).order("name")
    if (error && !isMissingTable(error)) console.error("Loading saved views failed:", error)
    return { data: data || [], error: isMissingTable(error) ? null : error, available: !isMissingTable(error) }
}

export async function createSavedView(projectId, { name, settings, isShared }) {
    const { data, error } = await supabase
        .from("saved_views")
        .insert({ project_id: projectId, name: name.trim(), settings, is_shared: Boolean(isShared) })
        .select(VIEW_FIELDS)
        .single()
    if (error) console.error("Saving view failed:", error)
    return { data, error }
}

export async function deleteSavedView(viewId) {
    const { data, error } = await supabase.from("saved_views").delete().eq("id", viewId).select("id")
    if (error) console.error("Deleting view failed:", error)
    return { data, error: error || (data?.length ? null : new Error("View not deleted")) }
}
