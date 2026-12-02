import { useMemo, useState } from "react"
import PlanetLoader from "../../components/PlanetLoader"
import Select from "../../components/Select"
import { Button, EmptyState } from "../../components/ui"
import { recordTypeOf } from "../templateEngine"
import { PAGE_SIZE } from "../recordQuery"
import useRecordRoute from "../useRecordRoute"
import RecordFormPanel from "../components/RecordFormPanel"
import { useRecordRefs } from "./recordRefsContext"
import { PeriodTypeScope } from "./RecordRefs"
import useKpiData from "./useKpiData"
import { KPI_STATUSES, targetFor } from "./kpiMetrics"
import { kpiRows, filterKpiRows, sortKpiRows } from "./kpiTable"
import KpiRegisterTable from "./KpiRegisterTable"
import { exportKpiRows } from "./biExport"
import PeriodsDialog from "./PeriodsDialog"
import UnitsDialog from "./UnitsDialog"
import UploadActualsDialog from "./UploadActualsDialog"

const filterClass = "h-8 rounded-lg border border-line bg-canvas px-2.5 text-small text-white focus:outline-none focus:border-accent-ink/50"
const CLEARED = { search: "", unit: "", category: "", status: "", owner: "" }

/**
 * KPI Management (BI spec screen 2): the KPI register with each KPI's target,
 * actual, variance, achievement and status for a period, filters, CSV
 * export, and the ways in: Add KPI, set a target, record an actual, upload
 * actuals, reporting periods and business units.
 */
export default function KpiManagement({ projectId, definition, people, currentUserId, canEdit, canManage }) {
    const refs = useRecordRefs()
    const route = useRecordRoute()
    // Reloads when a record page (Add KPI, a KPI) opens or closes over the tab
    const data = useKpiData(projectId, route.route ? `page:${route.route.id ?? route.route.type}` : "tabs")
    const peopleById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people])
    const [periodId, setPeriodId] = useState("")
    const [filters, setFilters] = useState(CLEARED)
    const [sort, setSort] = useState({ key: "name", ascending: true })
    const [page, setPage] = useState(0)
    const [dialog, setDialog] = useState(null) // periods | units | upload
    const [panel, setPanel] = useState(null) // { kind: target|actual, kpi, record }
    const [notice, setNotice] = useState(null)

    const kpiType = recordTypeOf(definition, "kpi")
    const category = kpiType.fields.find((f) => f.key === "category")
    const all = kpiRows({ kpis: data.kpis, targets: data.targets, actuals: data.actuals, periods: refs.periods, periodId })
    const shown = sortKpiRows(filterKpiRows(all, filters), sort)
    const lastPage = Math.max(0, Math.ceil(shown.length / PAGE_SIZE) - 1)
    const pageRows = shown.slice(Math.min(page, lastPage) * PAGE_SIZE, (Math.min(page, lastPage) + 1) * PAGE_SIZE)
    const isFiltered = Object.values(filters).some(Boolean) || Boolean(periodId)

    const change = (key, value) => { setFilters((f) => ({ ...f, [key]: value })); setPage(0) }
    const toggleSort = (key) => setSort((s) => (s.key === key ? { key, ascending: !s.ascending } : { key, ascending: true }))
    const canRecord = (kpi) => kpi.owner_id === currentUserId || canManage
    const afterSave = (message) => { setPanel(null); setNotice(message); data.reload() }
    const openTarget = (row) => setPanel({ kind: "target", kpi: row.kpi, record: row.period ? targetFor(data.targets, row.kpi.id, row.period.id) : null })

    const toolbar = (
        <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-b border-line">
            <label className="relative flex-1 min-w-[180px] max-w-xs">
                <span className="sr-only">Search KPIs</span>
                <span className="material-symbols-outlined text-[18px] text-muted absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true">search</span>
                <input type="search" value={filters.search} onChange={(e) => change("search", e.target.value)} placeholder="Search KPIs…"
                    className="w-full h-8 pl-8 pr-3 rounded-lg border border-line bg-canvas text-small text-white placeholder:text-muted/70 focus:outline-none focus:border-accent-ink/50" />
            </label>
            <Select aria-label="Reporting period" className={filterClass} value={periodId} onChange={(e) => { setPeriodId(e.target.value); setPage(0) }}>
                <option value="">Period: newest with data</option>
                {refs.openPeriods.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </Select>
            <Select aria-label="Business unit" className={filterClass} value={filters.unit} onChange={(e) => change("unit", e.target.value)}>
                <option value="">Business unit: all</option>
                {refs.optionsFor({ type: "businessUnit" }).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
            <Select aria-label="Category" className={filterClass} value={filters.category} onChange={(e) => change("category", e.target.value)}>
                <option value="">Category: all</option>
                {category.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
            <Select aria-label="Status" className={filterClass} value={filters.status} onChange={(e) => change("status", e.target.value)}>
                <option value="">Status: all</option>
                {KPI_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </Select>
            {isFiltered && <Button size="sm" variant="ghost" onClick={() => { setFilters(CLEARED); setPeriodId(""); setPage(0) }}>Clear</Button>}
            <span className="flex-1" />
            <Button size="sm" variant="ghost" icon="date_range" onClick={() => setDialog("periods")}>Periods</Button>
            <Button size="sm" variant="ghost" icon="corporate_fare" onClick={() => setDialog("units")}>Business units</Button>
            <Button size="sm" variant="ghost" icon="download" disabled={shown.length === 0} onClick={() => exportKpiRows("kpis", shown, refs.labels, peopleById)}>Export</Button>
            {canEdit && <Button size="sm" icon="upload" disabled={data.kpis.length === 0} onClick={() => setDialog("upload")}>Upload actuals</Button>}
            {canEdit && <Button size="sm" variant="primary" icon="add" onClick={() => route.openNew("kpi")}>Add KPI</Button>}
        </div>
    )

    let body
    if (data.error || refs.error) {
        body = <EmptyState isError icon="error" title={data.error || refs.error} action={<Button size="sm" icon="refresh" onClick={() => { data.reload(); refs.reload() }}>Try again</Button>} />
    } else if (!data.hasLoaded || !refs.isLoaded) {
        body = <div className="flex items-center justify-center py-10 text-small text-muted"><PlanetLoader className="text-[16px] mr-2" />Loading…</div>
    } else if (refs.openPeriods.length === 0 && data.kpis.length === 0) {
        body = <EmptyState icon="date_range" title="Start with your reporting periods." description="Targets and actuals are recorded per period. Make a year of months or quarters in one go." action={canEdit && <Button size="sm" variant="primary" icon="date_range" onClick={() => setDialog("periods")}>Set up periods</Button>} />
    } else if (data.kpis.length === 0) {
        body = <EmptyState icon="monitoring" title="No KPIs yet." action={canEdit && <Button size="sm" variant="primary" icon="add" onClick={() => route.openNew("kpi")}>Add KPI</Button>} />
    } else if (shown.length === 0) {
        body = <EmptyState icon="search_off" title={periodId && all.length === 0 ? "No KPI is reported in this kind of period." : "No KPIs match."} action={<Button size="sm" onClick={() => { setFilters(CLEARED); setPeriodId("") }}>Clear filters</Button>} />
    } else {
        body = (
            <div className="overflow-x-auto" aria-busy={data.isLoading}>
                <KpiRegisterTable rows={pageRows} kpiType={kpiType} labels={refs.labels} peopleById={peopleById} sort={sort} onSort={toggleSort}
                    onOpen={(kpi) => route.open(kpi.id)} onSetTarget={openTarget} onRecordActual={(row) => setPanel({ kind: "actual", kpi: row.kpi, record: null })}
                    canEdit={canEdit} canRecord={canRecord} />
            </div>
        )
    }

    return (
        <section aria-label="KPI Management" className="rounded-xl border border-line bg-panel">
            {toolbar}
            {notice && <p role="status" className="px-4 pt-3 text-small text-success">{notice}</p>}
            {data.isCapped && <p role="status" className="px-4 pt-3 text-small text-warning">Showing the newest 5,000 KPI records; older actuals aren't counted here.</p>}
            {body}
            {shown.length > PAGE_SIZE && (
                <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-t border-line text-small text-muted">
                    <span>Showing {Math.min(page, lastPage) * PAGE_SIZE + 1}–{Math.min((Math.min(page, lastPage) + 1) * PAGE_SIZE, shown.length)} of {shown.length}</span>
                    <span className="flex gap-1">
                        <Button size="sm" variant="ghost" icon="chevron_left" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                        <Button size="sm" variant="ghost" trailingIcon="chevron_right" disabled={page >= lastPage} onClick={() => setPage((p) => p + 1)}>Next</Button>
                    </span>
                </div>
            )}

            {panel && (
                <PeriodTypeScope periodType={panel.kpi.fields?.frequency}>
                    <RecordFormPanel
                        key={`${panel.kind}-${panel.kpi.id}-${panel.record?.id ?? "new"}`}
                        projectId={projectId}
                        recordType={recordTypeOf(definition, panel.kind)}
                        fixedParentId={panel.kpi.id}
                        record={panel.record}
                        people={people}
                        currentUserId={currentUserId}
                        canEdit={panel.kind === "target" ? canEdit : canRecord(panel.kpi)}
                        canManage={canManage}
                        addVerb={panel.kind === "target" ? "Set" : "Record"}
                        subtitle={`${panel.kpi.record_key} · ${panel.kpi.title}`}
                        onClose={() => setPanel(null)}
                        onSaved={() => afterSave(panel.kind === "target" ? `Saved ${panel.kpi.title}'s target.` : `Recorded ${panel.kpi.title}'s actual. Evidence files can be attached on the KPI's page, under Activity Log.`)}
                        onOpenRecord={() => {}}
                    />
                </PeriodTypeScope>
            )}
            {dialog === "periods" && <PeriodsDialog projectId={projectId} definition={definition} people={people} currentUserId={currentUserId} canEdit={canEdit} canManage={canManage} onClose={() => setDialog(null)} />}
            {dialog === "units" && <UnitsDialog projectId={projectId} definition={definition} people={people} currentUserId={currentUserId} canEdit={canEdit} canManage={canManage} onClose={() => setDialog(null)} />}
            {dialog === "upload" && (
                <UploadActualsDialog projectId={projectId} kpis={data.kpis} currentUserId={currentUserId} canManage={canManage}
                    onClose={() => setDialog(null)} onSaved={(n) => { setDialog(null); setNotice(`Recorded ${n} actual${n === 1 ? "" : "s"}.`); data.reload() }} />
            )}
        </section>
    )
}
