// KPI rows as a CSV download (KPI Management, Overview, saved reports)
import { csvCell } from "../templateRecordView"
import { downloadCsv } from "../downloadCsv"
import { KPI_STATUSES } from "./kpiMetrics"
import { formatPercent } from "./kpiTable"

/** Values are plain numbers so spreadsheets can sum them; achievement reads "92%" or "N/A" */
export function kpiRowsCsv(rows, labels, peopleById = new Map()) {
    const header = ["Key", "KPI", "Business unit", "Category", "Period", "Target", "Actual", "Variance", "Achievement", "Status", "Owner"]
    const lines = rows.map((r) => [
        r.kpi.record_key, r.kpi.title, labels.get(r.kpi.fields?.business_unit) ?? "", r.kpi.fields?.category ?? "", r.period?.title ?? "",
        r.target ?? "", r.actual ?? "", r.variance ?? "", formatPercent(r.achievement),
        KPI_STATUSES.find((s) => s.value === r.status)?.label ?? "", peopleById.get(r.kpi.owner_id)?.name ?? "",
    ])
    return [header, ...lines].map((l) => l.map(csvCell).join(",")).join("\r\n")
}

export function exportKpiRows(name, rows, labels, peopleById = new Map()) {
    downloadCsv(`${name}-${new Date().toISOString().slice(0, 10)}.csv`, kpiRowsCsv(rows, labels, peopleById))
}
