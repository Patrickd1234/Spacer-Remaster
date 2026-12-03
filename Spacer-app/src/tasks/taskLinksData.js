import { supabase } from "../supabase"

// Reads and writes for links between tasks (migration 20261127110000).
// Row-level security shows a link only when both tasks are visible, and lets
// people link from tasks they can edit. Every function returns { data, error }.

const TASK_FIELDS = "id, title, status, type, task_key_scope, task_number, project_id"
const LINK_FIELDS = `id, kind, from_task_id, to_task_id, from_task:tasks!task_links_from_task_id_fkey(${TASK_FIELDS}), to_task:tasks!task_links_to_task_id_fkey(${TASK_FIELDS})`

const isMissingTable = (error) => error?.code === "42P01" || error?.code === "PGRST205"

// Links on either side of the task. available: false until the migration runs.
export async function fetchTaskLinks(taskId) {
    const { data, error } = await supabase
        .from("task_links")
        .select(LINK_FIELDS)
        .or(`from_task_id.eq.${taskId},to_task_id.eq.${taskId}`)
        .order("created_at")
    if (error && !isMissingTable(error)) console.error("Loading linked tasks failed:", error)
    return { data: data || [], error: isMissingTable(error) ? null : error, available: !isMissingTable(error) }
}

// row: { from_task_id, to_task_id, kind } from linkRow()
export async function createTaskLink(row) {
    const { data, error } = await supabase.from("task_links").insert(row).select(LINK_FIELDS).single()
    if (error) console.error("Linking tasks failed:", error)
    return { data, error }
}

export async function deleteTaskLink(linkId) {
    const { data, error } = await supabase.from("task_links").delete().eq("id", linkId).select("id")
    if (error) console.error("Removing link failed:", error)
    return { data, error: error || (data?.length ? null : new Error("Link not removed")) }
}
