// Reads and writes for department templates (migration
// 20261201090000_templates_foundation, docs/TEMPLATES.md). Each call returns
// { data, error } with error a sentence for the person, never a raw code.
import { supabase } from "../supabase"
import { recordQueryPlan, pageRange } from "./recordQuery"
import { groupChildRecords } from "./childRecords"

const TEMPLATE_FIELDS = "id, key, team, name, summary, icon, state, current_version, sort_order"
export const RECORD_FIELDS = "id, organization_id, project_id, record_type, record_key, title, status, owner_id, parent_record_id, occurred_at, fields, version, archived_at, created_by, created_at, updated_at"
// Errors that mean the migration hasn't been run on this database yet
const MISSING_CODES = new Set(["42P01", "PGRST205", "PGRST202", "42703"])
const MISSING_MESSAGE = "Templates need a database update: run the 20261201090000_templates_foundation migration."
// Codes whose message the database wrote for people to read
const READABLE_CODES = new Set(["42501", "23514", "22023", "23502", "40001", "P0001"])

export function failed(error, action, fallback) {
    console.error(`${action} failed:`, error)
    if (MISSING_CODES.has(error?.code)) return MISSING_MESSAGE
    return READABLE_CODES.has(error?.code) && error.message ? error.message : fallback
}

/** Every template in the catalogue, available and planned, in gallery order */
export async function fetchTemplates() {
    const { data, error } = await supabase.from("templates").select(TEMPLATE_FIELDS).order("sort_order")
    if (error) return { data: [], error: failed(error, "Loading templates", "Couldn't load the templates.") }
    return { data: data ?? [], error: null }
}

/** One template and its current definition (null definition while planned) */
export async function fetchTemplate(key) {
    const { data: template, error } = await supabase.from("templates").select(TEMPLATE_FIELDS).eq("key", key).maybeSingle()
    if (error) return { data: null, error: failed(error, "Loading the template", "Couldn't load the template.") }
    if (!template) return { data: null, error: null }
    if (!template.current_version) return { data: { template, definition: null }, error: null }
    const { data: version, error: versionError } = await supabase
        .from("template_versions").select("definition")
        .eq("template_id", template.id).eq("version", template.current_version).maybeSingle()
    if (versionError) return { data: null, error: failed(versionError, "Loading the template", "Couldn't load the template.") }
    return { data: { template, definition: version?.definition ?? null }, error: null }
}

/** The definition a workspace was made from; null data for an ordinary project */
export async function fetchWorkspaceDefinition(projectId) {
    const { data: project, error } = await supabase
        .from("project_spaces").select("template_id, template_version").eq("id", projectId).maybeSingle()
    if (error) {
        // Before the migration the columns don't exist: every project is ordinary
        if (MISSING_CODES.has(error.code)) return { data: null, error: null }
        return { data: null, error: failed(error, "Loading the workspace's template", "Couldn't load this workspace's template.") }
    }
    if (!project?.template_id) return { data: null, error: null }
    const { data: version, error: versionError } = await supabase
        .from("template_versions").select("version, definition")
        .eq("template_id", project.template_id).eq("version", project.template_version).maybeSingle()
    if (versionError || !version) {
        return { data: null, error: failed(versionError, "Loading the workspace's template", "Couldn't load this workspace's template.") }
    }
    return { data: version.definition, error: null }
}

/** create_project() with a template: arguments as createProjectArgs() makes them */
export async function createWorkspace(templateKey, args) {
    const { data, error } = await supabase.rpc("create_project_from_template", { p_template_key: templateKey, ...args })
    if (error) return { data: null, error: failed(error, "Creating the workspace", "Couldn't create the workspace. Please try again.") }
    return { data: { project: data?.project, invitedDepartmentIds: data?.invited_department_ids || [] }, error: null }
}

/** One page of a workspace's records of one type: { rows, total } */
export async function fetchRecords(projectId, recordType, options = {}) {
    const plan = recordQueryPlan(recordType, options)
    const [from, to] = pageRange(options.page ?? 0)
    let query = supabase.from("template_records").select(RECORD_FIELDS, { count: "exact" })
        .eq("project_id", projectId).eq("record_type", recordType.key)
    query = plan.isArchived ? query.not("archived_at", "is", null) : query.is("archived_at", null)
    if (options.parentId) query = query.eq("parent_record_id", options.parentId)
    if (plan.or) query = query.or(plan.or)
    for (const [path, value] of plan.eq) query = query.eq(path, value)
    const { data, error, count } = await query
        .order(plan.order.column, { ascending: plan.order.ascending, nullsFirst: false })
        .order("created_at", { ascending: false })
        .range(from, to)
    if (error) return { data: { rows: [], total: 0 }, error: failed(error, "Loading records", "Couldn't load the records.") }
    return { data: { rows: data ?? [], total: count ?? 0 }, error: null }
}

/** Titles of a workspace's open records of one type, for a parent picker */
export async function fetchRecordChoices(projectId, recordTypeKey) {
    const { data, error } = await supabase.from("template_records").select("id, record_key, title")
        .eq("project_id", projectId).eq("record_type", recordTypeKey).is("archived_at", null)
        .order("title").limit(500)
    if (error) return { data: [], error: failed(error, "Loading records", "Couldn't load the list.") }
    return { data: data ?? [], error: null }
}

export const SUMMARY_LIMIT = 2000

/** The newest open records (at most SUMMARY_LIMIT), for the Overview and Reports counts */
export async function fetchWorkspaceSummary(projectId) {
    const { data, error } = await supabase.from("template_records")
        .select("id, record_type, record_key, title, status, owner_id, parent_record_id, fields, created_at, updated_at, archived_at")
        .eq("project_id", projectId).is("archived_at", null)
        .order("created_at", { ascending: false }).limit(SUMMARY_LIMIT)
    if (error) return { data: [], error: failed(error, "Loading the overview", "Couldn't load the overview.") }
    return { data: data ?? [], error: null }
}

/** Another open record of the type with the same value in `fieldKey` (a duplicate email) */
export async function findDuplicate(projectId, recordTypeKey, path, value, exceptId = null) {
    if (!value) return { data: null, error: null }
    let query = supabase.from("template_records").select("id, record_key, title")
        .eq("project_id", projectId).eq("record_type", recordTypeKey).is("archived_at", null)
        // Same value, any case: % and _ are wildcards in ilike, so they're escaped
        .ilike(path, String(value).trim().replace(/[%_\\]/g, "\\$&"))
    if (exceptId) query = query.neq("id", exceptId)
    const { data, error } = await query.limit(1).maybeSingle()
    if (error) {
        console.error("Checking for a duplicate failed:", error)
        return { data: null, error: null }
    }
    return { data, error: null }
}

export async function createRecord(projectId, recordTypeKey, row, parentId = null) {
    const { data, error } = await supabase.from("template_records")
        .insert({ ...row, project_id: projectId, record_type: recordTypeKey, parent_record_id: parentId })
        .select(RECORD_FIELDS).single()
    if (error) return { data: null, error: failed(error, "Saving the record", "Couldn't save. Please try again."), field: error.details || null }
    return { data, error: null }
}

/**
 * Saves changes based on the version that was loaded. When someone else saved
 * first, nothing changes and `isStale` is true.
 */
export async function updateRecord(record, changes) {
    const { data, error } = await supabase.from("template_records")
        .update({ ...changes, version: record.version + 1 })
        .eq("id", record.id).eq("version", record.version)
        .select(RECORD_FIELDS).maybeSingle()
    if (error) {
        return { data: null, error: failed(error, "Saving the record", "Couldn't save. Please try again."), field: error.details || null, isStale: error.code === "40001" }
    }
    if (!data) return { data: null, error: "Someone else changed this record since you opened it. Reload to see their changes.", isStale: true }
    return { data, error: null }
}

export const archiveRecord = (record) => updateRecord(record, { archived_at: new Date().toISOString() })
export const restoreRecord = (record) => updateRecord(record, { archived_at: null })

export async function fetchRecord(recordId) {
    const { data, error } = await supabase.from("template_records").select(RECORD_FIELDS).eq("id", recordId).maybeSingle()
    if (error) return { data: null, error: failed(error, "Loading the record", "Couldn't load the record.") }
    return { data, error: null }
}

/**
 * A record and, when `followUp` is given ({ title, due_date, assignee_id }),
 * its follow-up task, in one transaction (create_record_with_follow_up(),
 * migration 20261201100000). Resolves to { data: { record, task }, error, field }.
 */
export async function createRecordWithFollowUp(projectId, recordTypeKey, row, parentId = null, followUp = null) {
    const { data, error } = await supabase.rpc("create_record_with_follow_up", {
        p_project_id: projectId,
        p_record_type: recordTypeKey,
        p_record: { ...row, parent_record_id: parentId },
        p_follow_up: followUp,
    })
    if (error) {
        const message = error.code === "PGRST202"
            ? "Follow-ups need a database update: run the 20261201100000_customer_log_v2 migration."
            : failed(error, "Saving the record", "Couldn't save. Please try again.")
        return { data: null, error: message, field: error.details || null }
    }
    return { data: { record: data?.record ?? null, task: data?.task ?? null }, error: null }
}

/** A record's child records of one type (a customer's interactions), newest first */
export async function fetchChildRecords(projectId, parentId, recordTypeKey, limit = 200) {
    const { data, error } = await supabase.from("template_records").select(RECORD_FIELDS)
        .eq("project_id", projectId).eq("parent_record_id", parentId).eq("record_type", recordTypeKey)
        .is("archived_at", null)
        .order("occurred_at", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false })
        .limit(limit)
    if (error) return { data: [], error: failed(error, "Loading records", "Couldn't load them.") }
    return { data: data ?? [], error: null }
}

/**
 * A record's child records of several types in one query (not one per type).
 * Resolves to { data: { [typeKey]: rows }, error }, at most `limit` rows per type.
 */
export async function fetchChildRecordsOfTypes(projectId, parentId, typeKeys, limit = 200) {
    if (typeKeys.length === 0) return { data: {}, error: null }
    const { data, error } = await supabase.from("template_records").select(RECORD_FIELDS)
        .eq("project_id", projectId).eq("parent_record_id", parentId).in("record_type", typeKeys)
        .is("archived_at", null)
        .order("occurred_at", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false })
        .limit(limit * typeKeys.length)
    if (error) return { data: groupChildRecords([], typeKeys, limit), error: failed(error, "Loading records", "Couldn't load them.") }
    return { data: groupChildRecords(data, typeKeys, limit), error: null }
}

/** When each of these records last had a child record (interaction): [{ parent_record_id, occurred_at }] */
export async function fetchChildDates(projectId, recordTypeKey, parentIds) {
    if (parentIds.length === 0) return { data: [], error: null }
    const { data, error } = await supabase.from("template_records").select("parent_record_id, occurred_at")
        .eq("project_id", projectId).eq("record_type", recordTypeKey).in("parent_record_id", parentIds)
        .is("archived_at", null)
    if (error) return { data: [], error: failed(error, "Loading the last interactions", "Couldn't load the last interactions.") }
    return { data: data ?? [], error: null }
}

/** A record's history, newest first: activity_log rows with who did it */
/**
 * How many open records of a type point at each of the given records through
 * one field (a category's test cases): a Map of record id -> count. Reads only
 * that field of the matching records.
 */
export async function fetchLinkedCounts(projectId, recordTypeKey, fieldKey, ids) {
    const { data, error } = await supabase.from("template_records")
        .select(`linked:fields->>${fieldKey}`)
        .eq("project_id", projectId).eq("record_type", recordTypeKey).is("archived_at", null)
        .in(`fields->>${fieldKey}`, ids).limit(SUMMARY_LIMIT)
    if (error) return { data: new Map(), error: failed(error, "Counting linked records", "Couldn't count the linked records.") }
    const counts = new Map()
    for (const row of data ?? []) counts.set(row.linked, (counts.get(row.linked) ?? 0) + 1)
    return { data: counts, error: null }
}

export async function fetchRecordHistory(recordId) {
    const { data, error } = await supabase.from("activity_log")
        .select("id, action, prior_state, new_state, created_at, actor:users(name)")
        .eq("entity_type", "template_record").eq("entity_id", recordId)
        .order("created_at", { ascending: false }).limit(100)
    if (error) return { data: [], error: failed(error, "Loading the history", "Couldn't load the history.") }
    return { data: data ?? [], error: null }
}

const EXPORT_LIMIT = 5000
const EXPORT_PAGE = 1000

/** Every record the table's search and filters match (up to 5,000), for a CSV export */
export async function fetchRecordsForExport(projectId, recordType, options = {}) {
    const plan = recordQueryPlan(recordType, options)
    const rows = []
    for (let from = 0; from < EXPORT_LIMIT; from += EXPORT_PAGE) {
        let query = supabase.from("template_records").select(RECORD_FIELDS)
            .eq("project_id", projectId).eq("record_type", recordType.key)
        query = plan.isArchived ? query.not("archived_at", "is", null) : query.is("archived_at", null)
        if (plan.or) query = query.or(plan.or)
        for (const [path, value] of plan.eq) query = query.eq(path, value)
        const { data, error } = await query
            .order(plan.order.column, { ascending: plan.order.ascending, nullsFirst: false })
            .order("id").range(from, from + EXPORT_PAGE - 1)
        if (error) return { data: [], error: failed(error, "Exporting", "Couldn't export the records."), isCapped: false }
        rows.push(...(data ?? []))
        if (!data || data.length < EXPORT_PAGE) return { data: rows, error: null, isCapped: false }
    }
    return { data: rows, error: null, isCapped: true }
}
