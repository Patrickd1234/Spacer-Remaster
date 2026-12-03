// Reads and writes for the Business Performance Dashboard (milestone T4,
// docs/TEMPLATES.md). Everything is a template record; each call returns
// { data, error } with error a sentence for the person.
import { supabase } from "../../supabase"
import { RECORD_FIELDS, failed } from "../templatesData"

// A workspace holds a few hundred KPIs at most; actuals grow with every
// update, so they're capped and the screens say so when the cap is reached
export const BI_LIMIT = 5000

/**
 * The workspace's records that fields point at (periods and units for BI,
 * categories and modules for QA; archived ones too, so old values keep their
 * names) and the organization's team spaces
 */
export async function fetchRecordRefs(projectId, organizationId, recordTypes = ["period", "unit"]) {
    const [records, teams] = await Promise.all([
        recordTypes.length
            ? supabase.from("template_records").select(RECORD_FIELDS)
                .eq("project_id", projectId).in("record_type", recordTypes).limit(BI_LIMIT)
            : Promise.resolve({ data: [], error: null }),
        organizationId
            ? supabase.from("team_spaces").select("id, name").eq("organization_id", organizationId).order("name")
            : Promise.resolve({ data: [], error: null }),
    ])
    const error = records.error || teams.error
    if (error) return { data: { periods: [], units: [], records: [], teamSpaces: [] }, error: failed(error, "Loading the lists to pick from", "Couldn't load the lists to pick from.") }
    const rows = records.data ?? []
    return {
        data: { periods: rows.filter((r) => r.record_type === "period"), units: rows.filter((r) => r.record_type === "unit"), records: rows, teamSpaces: teams.data ?? [] },
        error: null,
    }
}

/** Open KPIs, their targets, and every actual (history included): { kpis, targets, actuals, isCapped } */
export async function fetchKpiData(projectId) {
    const { data, error } = await supabase.from("template_records").select(RECORD_FIELDS)
        .eq("project_id", projectId).in("record_type", ["kpi", "target", "actual"])
        .order("created_at", { ascending: false }).limit(BI_LIMIT)
    if (error) return { data: { kpis: [], targets: [], actuals: [], isCapped: false }, error: failed(error, "Loading KPIs", "Couldn't load the KPIs.") }
    const rows = data ?? []
    return {
        data: {
            kpis: rows.filter((r) => r.record_type === "kpi" && !r.archived_at),
            targets: rows.filter((r) => r.record_type === "target" && !r.archived_at),
            actuals: rows.filter((r) => r.record_type === "actual"),
            isCapped: rows.length >= BI_LIMIT,
        },
        error: null,
    }
}

/**
 * Many actuals in one statement, so either all are saved or none is (the
 * CSV upload). rows: [{ kpiId, periodId, value, date, note }]
 */
export async function createActuals(projectId, rows) {
    const { data, error } = await supabase.from("template_records").insert(rows.map((r) => ({
        project_id: projectId,
        record_type: "actual",
        parent_record_id: r.kpiId,
        title: r.periodId,
        fields: { actual_value: r.value, update_date: r.date, ...(r.note ? { note: r.note } : {}) },
    }))).select("id")
    if (error) return { data: null, error: failed(error, "Saving the actuals", "Couldn't save the actuals. Nothing was saved.") }
    return { data: data ?? [], error: null }
}

/** Many periods in one statement (the Make periods shortcut): all or none */
export async function createPeriods(projectId, periods) {
    const { data, error } = await supabase.from("template_records").insert(periods.map((p) => ({
        project_id: projectId,
        record_type: "period",
        title: p.name,
        fields: { period_type: p.period_type, start_date: p.start_date, end_date: p.end_date },
    }))).select("id")
    if (error) return { data: null, error: failed(error, "Saving the periods", "Couldn't save the periods. Nothing was saved.") }
    return { data: data ?? [], error: null }
}

/** The workspace's open saved reports, newest first */
export async function fetchReports(projectId) {
    const { data, error } = await supabase.from("template_records").select(RECORD_FIELDS)
        .eq("project_id", projectId).eq("record_type", "report").is("archived_at", null)
        .order("updated_at", { ascending: false }).limit(500)
    if (error) return { data: [], error: failed(error, "Loading reports", "Couldn't load the reports.") }
    return { data: data ?? [], error: null }
}

/** Evidence files attached to actuals: Map of actual id -> files, newest first */
export async function fetchEvidence(actualIds) {
    if (actualIds.length === 0) return { data: new Map(), error: null }
    const { data, error } = await supabase.from("project_files").select("id, record_id, name, type, size, path, created_at, uploaded_by_id")
        .in("record_id", actualIds).order("created_at", { ascending: false }).limit(1000)
    if (error) return { data: new Map(), error: failed(error, "Loading evidence", "Couldn't load the evidence files.") }
    const byActual = new Map()
    for (const file of data ?? []) byActual.set(file.record_id, [...(byActual.get(file.record_id) ?? []), file])
    return { data: byActual, error: null }
}
