import { useMemo, useState } from "react"
import PlanetLoader from "../../components/PlanetLoader"
import Select from "../../components/Select"
import { Button, EmptyState } from "../../components/ui"
import { recordTypeOf } from "../templateEngine"
import { valueText } from "../templateFormat"
import useRecordRoute from "../useRecordRoute"
import { FieldValue } from "../components/TemplateParts"
import { useRecordRefs } from "./recordRefsContext"
import { filterClass } from "./biScreen"
import useReports from "./useReports"

const th = "px-3 py-2 font-medium whitespace-nowrap"
const td = "px-3 py-2.5 whitespace-nowrap"

/**
 * Reports (BI spec screen 7): saved reports with their type, period,
 * business unit and status; search and filters; New report. A report opens
 * as a printable page that keeps its period and filters.
 */
export default function BiReports({ projectId, definition, people, canEdit }) {
    const refs = useRecordRefs()
    const route = useRecordRoute()
    const reports = useReports(projectId, route.route ? `page:${route.route.id ?? route.route.type}` : "tabs")
    const peopleById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people])
    const [filters, setFilters] = useState({ search: "", type: "", status: "", period: "", unit: "" })
    const reportType = recordTypeOf(definition, "report")
    const field = (key) => reportType.fields.find((f) => f.key === key)
    const change = (key, value) => setFilters((f) => ({ ...f, [key]: value }))
    const search = filters.search.trim().toLowerCase()
    const shown = reports.rows.filter((r) => (!search || r.title.toLowerCase().includes(search) || r.record_key.toLowerCase().includes(search))
        && (!filters.type || r.fields?.report_type === filters.type)
        && (!filters.status || r.status === filters.status)
        && (!filters.period || r.fields?.period === filters.period)
        && (!filters.unit || r.fields?.business_unit === filters.unit))
    const isFiltered = Object.values(filters).some(Boolean)

    let body
    if (reports.error) body = <EmptyState isError icon="error" title={reports.error} action={<Button size="sm" icon="refresh" onClick={reports.reload}>Try again</Button>} />
    else if (reports.isLoading && reports.rows.length === 0) body = <div className="flex items-center justify-center py-10 text-small text-muted"><PlanetLoader className="text-[16px] mr-2" />Loading…</div>
    else if (reports.rows.length === 0) body = <EmptyState icon="summarize" title="No reports yet." description="A report keeps a period and filters, and opens as a page you can print or export." action={canEdit && <Button size="sm" variant="primary" icon="add" onClick={() => route.openNew("report")}>New report</Button>} />
    else if (shown.length === 0) body = <EmptyState icon="search_off" title="No reports match." action={<Button size="sm" onClick={() => setFilters({ search: "", type: "", status: "", period: "", unit: "" })}>Clear filters</Button>} />
    else {
        body = (
            <div className="overflow-x-auto">
                <table className="w-full text-left text-ui">
                    <thead className="text-caption text-muted">
                        <tr>{["Report", "Type", "Period", "Business unit", "Status", "Created by", "Created", "Last updated"].map((h) => <th key={h} scope="col" className={th}>{h}</th>)}</tr>
                    </thead>
                    <tbody>
                        {shown.map((r) => (
                            <tr key={r.id} className="border-t border-line/60 text-soft hover:bg-raised/60">
                                <td className={`${td} max-w-[260px] truncate`}>
                                    <button type="button" className="text-white font-medium hover:underline underline-offset-2 cursor-pointer" onClick={() => route.open(r.id)}>{r.title}</button>
                                    <span className="block text-caption text-muted">{r.record_key}</span>
                                </td>
                                <td className={td}><FieldValue field={field("report_type")} value={r.fields?.report_type} /></td>
                                <td className={td}>{refs.labels.get(r.fields?.period) ?? "—"}</td>
                                <td className={`${td} max-w-[160px] truncate`}>{r.fields?.business_unit ? refs.labels.get(r.fields.business_unit) ?? "—" : "All"}</td>
                                <td className={td}><FieldValue field={field("status")} value={r.status} /></td>
                                <td className={td}>{peopleById.get(r.created_by)?.name ?? "—"}</td>
                                <td className={td}>{valueText({ type: "date" }, String(r.created_at).slice(0, 10))}</td>
                                <td className={td}>{valueText({ type: "date" }, String(r.updated_at).slice(0, 10))}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        )
    }

    return (
        <section aria-label="Reports" className="rounded-xl border border-line bg-panel">
            <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-b border-line">
                <label className="relative flex-1 min-w-[180px] max-w-xs">
                    <span className="sr-only">Search reports</span>
                    <span className="material-symbols-outlined text-[18px] text-muted absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true">search</span>
                    <input type="search" value={filters.search} onChange={(e) => change("search", e.target.value)} placeholder="Search reports…"
                        className="w-full h-8 pl-8 pr-3 rounded-lg border border-line bg-canvas text-small text-white placeholder:text-muted/70 focus:outline-none focus:border-accent-ink/50" />
                </label>
                <Select aria-label="Report type" className={filterClass} value={filters.type} onChange={(e) => change("type", e.target.value)}>
                    <option value="">Type: all</option>
                    {field("report_type").options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </Select>
                <Select aria-label="Reporting period" className={filterClass} value={filters.period} onChange={(e) => change("period", e.target.value)}>
                    <option value="">Period: all</option>
                    {refs.openPeriods.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                </Select>
                <Select aria-label="Business unit" className={filterClass} value={filters.unit} onChange={(e) => change("unit", e.target.value)}>
                    <option value="">Business unit: all</option>
                    {refs.optionsFor({ type: "businessUnit" }).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </Select>
                <Select aria-label="Status" className={filterClass} value={filters.status} onChange={(e) => change("status", e.target.value)}>
                    <option value="">Status: all</option>
                    {field("status").options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </Select>
                {isFiltered && <Button size="sm" variant="ghost" onClick={() => setFilters({ search: "", type: "", status: "", period: "", unit: "" })}>Clear</Button>}
                <span className="flex-1" />
                {canEdit && <Button size="sm" variant="primary" icon="add" onClick={() => route.openNew("report")}>New report</Button>}
            </div>
            {body}
        </section>
    )
}
