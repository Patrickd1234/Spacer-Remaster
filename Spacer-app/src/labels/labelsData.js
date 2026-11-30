import { supabase } from "../supabase"

// Reads and writes for labels (migration 20261127090000). Labels belong to the
// organization; task_labels says which tasks carry them. Row-level security
// decides who may label a task (whoever may edit it) and who may rename or
// delete a label. Every function returns { data, error } and never throws.

const LABEL_FIELDS = "id, name, color, created_by"

// The table doesn't exist until the migration runs; treat that as "no labels"
const isMissingTable = (error) => error?.code === "42P01" || error?.code === "PGRST205"

export async function fetchOrgLabels() {
    const { data, error } = await supabase.from("labels").select(LABEL_FIELDS).order("name")
    if (error && !isMissingTable(error)) console.error("Loading labels failed:", error)
    return { data: data || [], error: isMissingTable(error) ? null : error, available: !isMissingTable(error) }
}

// task_labels rows as Map(task id -> [label id])
function labelsByTask({ data, error }) {
    if (error && !isMissingTable(error)) console.error("Loading task labels failed:", error)
    const byTask = new Map()
    for (const row of data || []) byTask.set(row.task_id, [...(byTask.get(row.task_id) || []), row.label_id])
    return { data: byTask, error: isMissingTable(error) ? null : error }
}

// The labels on these tasks
export async function fetchTaskLabels(taskIds) {
    if (taskIds.length === 0) return { data: new Map(), error: null }
    return labelsByTask(await supabase.from("task_labels").select("task_id, label_id").in("task_id", taskIds))
}

// Every label on every task this person can see (the Tasks page, which spans
// projects; row-level security limits it to visible tasks)
export async function fetchAllTaskLabels() {
    return labelsByTask(await supabase.from("task_labels").select("task_id, label_id"))
}

export async function createLabel(organizationId, name, color) {
    const { data, error } = await supabase
        .from("labels")
        .insert({ organization_id: organizationId, name: name.trim(), color })
        .select(LABEL_FIELDS)
        .single()
    if (error) console.error("Creating label failed:", error)
    return { data, error }
}

export async function addLabelToTask(taskId, labelId) {
    const { error } = await supabase.from("task_labels").insert({ task_id: taskId, label_id: labelId })
    if (error) console.error("Adding label failed:", error)
    return { data: null, error }
}

// The same label on many tasks; tasks that already have it are left alone
export async function addLabelToTasks(taskIds, labelId) {
    const rows = taskIds.map((taskId) => ({ task_id: taskId, label_id: labelId }))
    const { error } = await supabase.from("task_labels").upsert(rows, { onConflict: "task_id,label_id", ignoreDuplicates: true })
    if (error) console.error("Adding label to tasks failed:", error)
    return { data: null, error }
}

export async function removeLabelFromTask(taskId, labelId) {
    const { data, error } = await supabase
        .from("task_labels")
        .delete()
        .eq("task_id", taskId)
        .eq("label_id", labelId)
        .select("task_id")
    if (error) console.error("Removing label failed:", error)
    // Row-level security can quietly remove nothing
    return { data, error: error || (data?.length ? null : new Error("Label not removed")) }
}
