import PlanetLoader from "../../components/PlanetLoader"
import Select from "../../components/Select"
import { Button, EmptyState } from "../../components/ui"
import { optionOf } from "../templateEngine"
import { ToneChip } from "../components/TemplateParts"
import { filterClass } from "./biScreen"
import { statusMeta } from "./kpiMetrics"
import { formatKpiValue, formatVariance, formatPercent } from "./kpiTable"

/** Loading, error or "nothing yet" for a BI screen; null when the screen can show its data */
export function BiScreenState({ bi, emptyTitle = "No KPIs yet.", emptyText = "Add KPIs, targets and actuals in KPI Management." }) {
    if (bi.error) return <EmptyState isFramed isError icon="error" title={bi.error} action={<Button size="sm" icon="refresh" onClick={bi.reloadAll}>Try again</Button>} />
    if (!bi.isReady) return <div className="flex items-center justify-center py-16 text-small text-muted"><PlanetLoader className="text-[16px] mr-2" />Loading…</div>
    if (bi.kpis.length === 0) return <EmptyState isFramed icon="monitoring" title={emptyTitle} description={emptyText} />
    return null
}

export function KpiStatusChip({ status }) {
    const meta = statusMeta(status)
    return <ToneChip tone={meta.tone}>{meta.label}</ToneChip>
}

/** A number with its label, for the summary rows */
export function BiStat({ label, value, note = null, tone = "text-white" }) {
    return (
        <div className="rounded-xl border border-line bg-panel px-4 py-3 min-w-0">
            <p className="text-caption text-muted">{label}</p>
            <p className={`text-title font-semibold mt-1 tabular-nums ${tone}`}>{value}</p>
            {note && <p className="text-caption text-muted mt-0.5 truncate">{note}</p>}
        </div>
    )
}

/** A titled panel around a chart or table */
export function BiPanel({ title, description = null, action = null, children }) {
    return (
        <section className="rounded-xl border border-line bg-panel">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 pb-2">
                <div>
                    <h2 className="text-ui font-semibold text-white">{title}</h2>
                    {description && <p className="text-caption text-muted mt-0.5">{description}</p>}
                </div>
                {action}
            </div>
            <div className="px-4 pb-4">{children}</div>
        </section>
    )
}

/** "Period: newest with data" or one period */
export function PeriodSelect({ periods, value, onChange, allLabel = "Period: newest with data" }) {
    return (
        <Select aria-label="Reporting period" className={filterClass} value={value} onChange={(e) => onChange(e.target.value)}>
            {allLabel && <option value="">{allLabel}</option>}
            {periods.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </Select>
    )
}

export function UnitSelect({ refs, value, onChange }) {
    return (
        <Select aria-label="Business unit" className={filterClass} value={value} onChange={(e) => onChange(e.target.value)}>
            <option value="">Business unit: all</option>
            {refs.optionsFor({ type: "businessUnit" }).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
    )
}

const varianceTone = (isGood) => (isGood === null ? "text-soft" : isGood ? "text-success" : "text-danger")

/** A read-only KPI table (analysis, reports): KPI, unit, category, period, target, actual, variance, achievement, status */
export function KpiResultsTable({ rows, kpiType, labels, onOpen = null, showPeriod = true }) {
    const category = kpiType.fields.find((f) => f.key === "category")
    const th = "px-3 py-2 font-medium whitespace-nowrap"
    const td = "px-3 py-2.5 whitespace-nowrap"
    return (
        <div className="overflow-x-auto">
            <table className="w-full text-left text-ui">
                <thead className="text-caption text-muted">
                    <tr>
                        <th scope="col" className={th}>KPI</th>
                        <th scope="col" className={th}>Business unit</th>
                        <th scope="col" className={th}>Category</th>
                        {showPeriod && <th scope="col" className={th}>Period</th>}
                        <th scope="col" className={`${th} text-right`}>Target</th>
                        <th scope="col" className={`${th} text-right`}>Actual</th>
                        <th scope="col" className={`${th} text-right`}>Variance</th>
                        <th scope="col" className={`${th} text-right`}>Achievement</th>
                        <th scope="col" className={th}>Status</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row) => {
                        const option = optionOf(category, row.kpi.fields?.category)
                        return (
                            <tr key={`${row.kpi.id}-${row.periodId ?? ""}`} className="border-t border-line/60 text-soft">
                                <td className={`${td} max-w-[240px] truncate`}>
                                    {onOpen
                                        ? <button type="button" className="text-white font-medium hover:underline underline-offset-2 cursor-pointer" onClick={() => onOpen(row.kpi)}>{row.kpi.title}</button>
                                        : <span className="text-white font-medium">{row.kpi.title}</span>}
                                </td>
                                <td className={`${td} max-w-[160px] truncate`}>{labels.get(row.kpi.fields?.business_unit) ?? "—"}</td>
                                <td className={td}>{option ? <ToneChip tone={option.tone}>{option.label}</ToneChip> : "—"}</td>
                                {showPeriod && <td className={td}>{row.period?.title ?? <span className="text-faint">No data yet</span>}</td>}
                                <td className={`${td} text-right tabular-nums`}>{formatKpiValue(row.kpi, row.target)}</td>
                                <td className={`${td} text-right tabular-nums text-white`}>{formatKpiValue(row.kpi, row.actual)}</td>
                                <td className={`${td} text-right tabular-nums ${varianceTone(row.isGood)}`}>{formatVariance(row.kpi, row.variance)}</td>
                                <td className={`${td} text-right tabular-nums`}>{formatPercent(row.achievement)}</td>
                                <td className={td}><KpiStatusChip status={row.status} /></td>
                            </tr>
                        )
                    })}
                </tbody>
            </table>
        </div>
    )
}
