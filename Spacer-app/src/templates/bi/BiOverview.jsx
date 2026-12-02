import { useState } from "react"
import { Button } from "../../components/ui"
import { recordTypeOf } from "../templateEngine"
import useRecordRoute from "../useRecordRoute"
import { useBiData } from "./biScreen"
import { BiScreenState, BiPanel, PeriodSelect, KpiResultsTable, KpiStatusChip } from "./BiParts"
import { AchievementLine } from "./BiCharts"
import { summarize } from "./kpiMetrics"
import { kpiRows, formatKpiValue, formatPercent } from "./kpiTable"
import { achievementTrend, priorityRows } from "./biAnalysis"
import { exportKpiRows } from "./biExport"

const PINNED_MAX = 4

function OverallCard({ summary }) {
    const withData = summary.total - summary.counts.no_data
    return (
        <div className="rounded-xl border border-line bg-panel p-4 min-w-0">
            <p className="text-caption text-muted">Overall performance</p>
            <p className="text-hero font-semibold text-white tabular-nums mt-1">{formatPercent(summary.achievement)}</p>
            <p className="text-caption text-muted">Average achievement of {withData} KPI{withData === 1 ? "" : "s"} with data</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-small">
                <span className="text-success">{summary.counts.on_track} On Track</span>
                <span className="text-warning">{summary.counts.at_risk} At Risk</span>
                <span className="text-danger">{summary.counts.below_target} Below</span>
                {summary.counts.no_data > 0 && <span className="text-muted">{summary.counts.no_data} no data</span>}
            </div>
        </div>
    )
}

function PinnedCard({ row, onOpen }) {
    return (
        <button type="button" onClick={() => onOpen(row.kpi)} className="text-left rounded-xl border border-line bg-panel p-4 min-w-0 hover:border-line-strong cursor-pointer">
            <div className="flex items-start justify-between gap-2">
                <p className="text-caption text-muted truncate">{row.kpi.title}</p>
                <KpiStatusChip status={row.status} />
            </div>
            <p className="text-title font-semibold text-white tabular-nums mt-1 truncate">{formatKpiValue(row.kpi, row.actual)}</p>
            <p className="text-caption text-muted truncate">Target {formatKpiValue(row.kpi, row.target)} · {formatPercent(row.achievement)}</p>
            <p className="text-caption text-faint truncate mt-0.5">{row.period?.title ?? "No data yet"}</p>
        </button>
    )
}

/**
 * Overview (BI spec screen 1): overall achievement with status counts, the
 * pinned KPIs (up to 4), the achievement trend and the KPIs that need
 * attention first. Never adds up KPIs in different units or currencies.
 */
export default function BiOverview({ projectId, definition, canEdit }) {
    const bi = useBiData(projectId)
    const route = useRecordRoute()
    const [periodId, setPeriodId] = useState("")
    const state = <BiScreenState bi={bi} emptyText="Start in KPI Management: set up reporting periods, add KPIs, then targets and actuals." />
    if (!bi.isReady || bi.error || bi.kpis.length === 0) {
        return (
            <div className="space-y-4">
                {canEdit && bi.isReady && !bi.error && <div className="flex justify-end"><Button size="sm" variant="primary" icon="add" onClick={() => route.openNew("kpi")}>Add KPI</Button></div>}
                {state}
            </div>
        )
    }

    const kpiType = recordTypeOf(definition, "kpi")
    const rows = kpiRows({ ...bi, periodId })
    const summary = summarize(rows)
    const pinned = rows.filter((r) => r.kpi.fields?.pinned).slice(0, PINNED_MAX)
    const chosen = bi.openPeriods.find((p) => p.id === periodId)
    const trendType = chosen ? chosen.fields?.period_type : "month"
    const trend = achievementTrend({ ...bi, periodType: trendType })
    const openKpi = (kpi) => route.open(kpi.id)

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
                <PeriodSelect periods={bi.openPeriods} value={periodId} onChange={setPeriodId} />
                <span className="flex-1" />
                <Button size="sm" variant="ghost" icon="download" onClick={() => exportKpiRows("kpi-overview", rows, bi.labels)}>Export</Button>
                {canEdit && <Button size="sm" variant="primary" icon="add" onClick={() => route.openNew("kpi")}>Add KPI</Button>}
            </div>
            <div className={`grid grid-cols-1 sm:grid-cols-2 gap-3 ${pinned.length >= 3 ? "xl:grid-cols-5" : "lg:grid-cols-3"}`}>
                <OverallCard summary={summary} />
                {pinned.map((row) => <PinnedCard key={row.kpi.id} row={row} onOpen={openKpi} />)}
                {pinned.length === 0 && (
                    <div className="rounded-xl border border-dashed border-line p-4 text-small text-muted flex items-center">
                        Pin up to 4 KPIs (Edit a KPI, then Pin to the Overview) to show them here.
                    </div>
                )}
            </div>
            <BiPanel title="Achievement trend" description={`Average achievement of the KPIs reported ${trendType === "month" ? "monthly" : `per ${trendType}`}. The dashed line is the target.`}>
                {trend.length === 0
                    ? <p className="text-small text-muted py-6 text-center">No periods of this type yet.</p>
                    : <AchievementLine label="Average achievement by period" points={trend.map((t) => ({ key: t.periodId, label: t.label, value: t.achievement }))} />}
            </BiPanel>
            <BiPanel title="Needs attention" description="Below Target first, then At Risk, lowest achievement first.">
                <KpiResultsTable rows={priorityRows(rows, 8)} kpiType={kpiType} labels={bi.labels} onOpen={openKpi} />
            </BiPanel>
        </div>
    )
}
