import { useState } from "react"
import { Button, Menu } from "../../components/ui"
import { recordTypeOf, optionOf } from "../templateEngine"
import { valueText } from "../templateFormat"
import { archiveRecord, restoreRecord } from "../templatesData"
import { RecordPageTop } from "../components/RecordPageParts"
import { FieldValue, ToneChip } from "../components/TemplateParts"
import { useBiData } from "./biScreen"
import { BiScreenState, BiStat, BiPanel, KpiResultsTable, KpiStatusChip } from "./BiParts"
import { summarize } from "./kpiMetrics"
import { formatKpiValue, formatVariance, formatPercent } from "./kpiTable"
import { reportRows, unitSummary } from "./biAnalysis"
import { exportKpiRows } from "./biExport"

const th = "px-3 py-2 font-medium whitespace-nowrap"
const td = "px-3 py-2.5 whitespace-nowrap"
const PRINT_CLASS = "printing-report"

// Only the report prints (index.css hides the rest while this class is on <html>)
function printReport() {
    document.documentElement.classList.add(PRINT_CLASS)
    const done = () => { document.documentElement.classList.remove(PRINT_CLASS); window.removeEventListener("afterprint", done) }
    window.addEventListener("afterprint", done)
    window.print()
}

function DepartmentTable({ rows, labels }) {
    const units = unitSummary(rows, labels)
    return (
        <div className="overflow-x-auto">
            <table className="w-full text-left text-ui">
                <thead className="text-caption text-muted"><tr><th scope="col" className={th}>Business unit</th><th scope="col" className={`${th} text-right`}>KPIs</th><th scope="col" className={`${th} text-right`}>Achievement</th><th scope="col" className={`${th} text-right`}>On Track</th><th scope="col" className={`${th} text-right`}>At Risk</th><th scope="col" className={`${th} text-right`}>Below</th><th scope="col" className={th}>Status</th></tr></thead>
                <tbody>
                    {units.map((u) => (
                        <tr key={u.unitId} className="border-t border-line/60 text-soft">
                            <td className={`${td} text-white`}>{u.name}</td>
                            <td className={`${td} text-right tabular-nums`}>{u.kpiCount}</td>
                            <td className={`${td} text-right tabular-nums`}>{formatPercent(u.achievement)}</td>
                            <td className={`${td} text-right tabular-nums`}>{u.counts.on_track}</td>
                            <td className={`${td} text-right tabular-nums`}>{u.counts.at_risk}</td>
                            <td className={`${td} text-right tabular-nums`}>{u.counts.below_target}</td>
                            <td className={td}><KpiStatusChip status={u.status} /></td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    )
}

// Each KPI in the report's period next to the comparison period
function ComparisonTable({ rows, compareRows }) {
    const before = new Map(compareRows.map((r) => [r.kpi.id, r]))
    return (
        <div className="overflow-x-auto">
            <table className="w-full text-left text-ui">
                <thead className="text-caption text-muted"><tr><th scope="col" className={th}>KPI</th><th scope="col" className={`${th} text-right`}>Actual before</th><th scope="col" className={`${th} text-right`}>Actual now</th><th scope="col" className={`${th} text-right`}>Change</th><th scope="col" className={`${th} text-right`}>Achievement before</th><th scope="col" className={`${th} text-right`}>Achievement now</th><th scope="col" className={th}>Status now</th></tr></thead>
                <tbody>
                    {rows.map((r) => {
                        const old = before.get(r.kpi.id)
                        const oldActual = old ? old.actual : null
                        const change = r.actual !== null && oldActual !== null ? r.actual - oldActual : null
                        return (
                            <tr key={r.kpi.id} className="border-t border-line/60 text-soft">
                                <td className={`${td} text-white`}>{r.kpi.title}</td>
                                <td className={`${td} text-right tabular-nums`}>{formatKpiValue(r.kpi, oldActual)}</td>
                                <td className={`${td} text-right tabular-nums text-white`}>{formatKpiValue(r.kpi, r.actual)}</td>
                                <td className={`${td} text-right tabular-nums`}>{formatVariance(r.kpi, change)}</td>
                                <td className={`${td} text-right tabular-nums`}>{formatPercent(old ? old.achievement : null)}</td>
                                <td className={`${td} text-right tabular-nums`}>{formatPercent(r.achievement)}</td>
                                <td className={td}><KpiStatusChip status={r.status} /></td>
                            </tr>
                        )
                    })}
                </tbody>
            </table>
        </div>
    )
}

/**
 * A saved report (Reports, BI spec screen 7): the KPIs of its period and
 * filters, laid out by report type, printable (browser Print to PDF) and
 * exportable as CSV. The numbers are worked out when it opens.
 */
export default function ReportView({ projectId, definition, record, canEdit, canManage, route, onRecordChange }) {
    const bi = useBiData(projectId)
    const [message, setMessage] = useState(null)
    const reportType = recordTypeOf(definition, "report")
    const kpiType = recordTypeOf(definition, "kpi")
    const field = (key) => reportType.fields.find((f) => f.key === key)
    const f = record.fields ?? {}
    const isArchived = Boolean(record.archived_at)
    const save = async (action) => {
        setMessage(null)
        const { data, error } = await action()
        if (error) setMessage(error)
        else if (data) onRecordChange(data)
    }

    const state = <BiScreenState bi={bi} emptyText="This report has no KPIs to show yet." />
    const isLoaded = bi.isReady && !bi.error && bi.kpis.length > 0
    const rows = isLoaded ? reportRows(record, bi) : []
    const compareRows = isLoaded && f.compare_period ? reportRows({ fields: { ...f, period: f.compare_period, kpi_statuses: [] } }, bi) : []
    const summary = summarize(rows)
    const filtersText = [
        f.business_unit ? bi.labels.get(f.business_unit) ?? "One business unit" : "all business units",
        f.categories?.length ? f.categories.map((c) => optionOf(field("categories"), c)?.label ?? c).join(", ") : "all categories",
        f.kpi_statuses?.length ? f.kpi_statuses.map((s) => optionOf(field("kpi_statuses"), s)?.label ?? s).join(", ") : "every status",
    ].join(" · ")

    return (
        <div className="space-y-5 pb-4">
            <RecordPageTop
                icon={reportType.icon}
                title={record.title}
                description={`${valueText(field("report_type"), f.report_type)} · ${bi.labels.get(f.period) ?? "Period"}${f.compare_period ? ` compared with ${bi.labels.get(f.compare_period) ?? "another period"}` : ""}`}
                meta={(
                    <>
                        <FieldValue field={field("status")} value={record.status} />
                        {isArchived && <ToneChip tone="muted">Archived</ToneChip>}
                        <span className="text-caption text-muted">{record.record_key}</span>
                    </>
                )}
                onBack={route.close}
                backLabel="Back to reports"
                actions={(
                    <>
                        {canEdit && !isArchived && <Button icon="edit" onClick={() => route.edit(record.id)}>Edit</Button>}
                        <Button icon="download" disabled={rows.length === 0} onClick={() => exportKpiRows(record.title.replace(/[^\w-]+/g, "-").toLowerCase() || "report", rows, bi.labels)}>Export CSV</Button>
                        <Button variant="primary" icon="print" disabled={!isLoaded} onClick={printReport}>Print</Button>
                        {canManage && <Menu label="More actions" items={[isArchived
                            ? { label: "Restore", icon: "unarchive", onClick: () => save(() => restoreRecord(record)) }
                            : { label: "Archive", icon: "archive", onClick: () => save(() => archiveRecord(record)) }]} />}
                    </>
                )}
            />
            {message && <p role="alert" className="text-small text-danger">{message}</p>}

            {!isLoaded ? state : (
                <div id="report-print" className="space-y-4">
                    <div className="hidden print:block">
                        <h1 className="text-display font-semibold">{record.title}</h1>
                        <p>{valueText(field("report_type"), f.report_type)} · {bi.labels.get(f.period)} · printed {new Date().toLocaleDateString()}</p>
                    </div>
                    <p className="text-small text-muted">Showing {filtersText}. Worked out from the latest targets and actuals when the report opens.</p>
                    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                        <BiStat label="Average achievement" value={formatPercent(summary.achievement)} note={`${summary.total} KPI${summary.total === 1 ? "" : "s"}`} />
                        <BiStat label="On Track" value={summary.counts.on_track} tone="text-success" />
                        <BiStat label="At Risk" value={summary.counts.at_risk} tone="text-warning" />
                        <BiStat label="Below Target" value={summary.counts.below_target} tone="text-danger" />
                        <BiStat label="No data" value={summary.counts.no_data} />
                    </div>
                    {f.report_type === "department" && <BiPanel title="By business unit"><DepartmentTable rows={rows} labels={bi.labels} /></BiPanel>}
                    {f.report_type === "period" && f.compare_period && <BiPanel title={`${bi.labels.get(f.period)} compared with ${bi.labels.get(f.compare_period)}`}><ComparisonTable rows={rows} compareRows={compareRows} /></BiPanel>}
                    {f.report_type === "period" && !f.compare_period && <p className="text-small text-warning">Pick a period to compare with (Edit) to see the change.</p>}
                    <BiPanel title="KPIs">
                        {rows.length === 0
                            ? <p className="text-small text-muted py-4">No KPI matches this report's period and filters.</p>
                            : <KpiResultsTable rows={f.report_type === "analysis" ? [...rows].sort((a, b) => (a.achievement ?? Infinity) - (b.achievement ?? Infinity)) : rows} kpiType={kpiType} labels={bi.labels} onOpen={(kpi) => route.open(kpi.id)} showPeriod={false} />}
                    </BiPanel>
                    {f.notes && <BiPanel title="Notes"><p className="text-ui text-soft whitespace-pre-line">{f.notes}</p></BiPanel>}
                </div>
            )}
        </div>
    )
}
