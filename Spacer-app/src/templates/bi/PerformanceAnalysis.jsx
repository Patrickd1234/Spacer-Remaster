import { useState } from "react"
import Select from "../../components/Select"
import { recordTypeOf } from "../templateEngine"
import useRecordRoute from "../useRecordRoute"
import { useBiData, filterClass, PERIOD_TYPES } from "./biScreen"
import { BiScreenState, BiStat, BiPanel, PeriodSelect, UnitSelect, KpiResultsTable } from "./BiParts"
import { AchievementLine } from "./BiCharts"
import { summarize } from "./kpiMetrics"
import { kpiRows, filterKpiRows, sortKpiRows, formatPercent } from "./kpiTable"
import { achievementTrend } from "./biAnalysis"

/**
 * Performance Analysis (BI spec screen 4): achievement against targets
 * across KPIs, positive and negative variances, the achievement trend, and
 * the KPI table. Selecting a KPI opens KPI Details.
 */
export default function PerformanceAnalysis({ projectId, definition }) {
    const bi = useBiData(projectId)
    const route = useRecordRoute()
    const [periodId, setPeriodId] = useState("")
    const [unit, setUnit] = useState("")
    const [trendType, setTrendType] = useState("month")
    const state = <BiScreenState bi={bi} />
    if (!bi.isReady || bi.error || bi.kpis.length === 0) return state

    const kpiType = recordTypeOf(definition, "kpi")
    const rows = sortKpiRows(filterKpiRows(kpiRows({ ...bi, periodId }), { unit }), { key: "achievement", ascending: true })
    const summary = summarize(rows)
    const positive = rows.filter((r) => r.isGood === true).length
    const negative = rows.filter((r) => r.isGood === false).length
    const trend = achievementTrend({ ...bi, periodType: trendType, unit })

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
                <PeriodSelect periods={bi.openPeriods} value={periodId} onChange={setPeriodId} />
                <UnitSelect refs={bi.refs} value={unit} onChange={setUnit} />
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                <BiStat label="Average achievement" value={formatPercent(summary.achievement)} note={`${summary.total - summary.counts.no_data} of ${summary.total} KPIs with data`} />
                <BiStat label="On Track" value={summary.counts.on_track} tone="text-success" />
                <BiStat label="At Risk" value={summary.counts.at_risk} tone="text-warning" />
                <BiStat label="Below Target" value={summary.counts.below_target} tone="text-danger" />
                <BiStat label="Variances" value={`${positive} good · ${negative} bad`} note="Against target, by which way is good" />
            </div>
            <BiPanel
                title="Achievement trend"
                description="Average achievement of the KPIs reported in each period. The dashed line is the target."
                action={(
                    <Select aria-label="Periods shown" className={filterClass} value={trendType} onChange={(e) => setTrendType(e.target.value)}>
                        {PERIOD_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </Select>
                )}
            >
                {trend.length === 0
                    ? <p className="text-small text-muted py-6 text-center">No {PERIOD_TYPES.find((t) => t.value === trendType).label.toLowerCase()} periods yet.</p>
                    : <AchievementLine label="Average achievement by period" points={trend.map((t) => ({ key: t.periodId, label: t.label, value: t.achievement, note: t.kpiCount ? `${t.kpiCount} KPI${t.kpiCount === 1 ? "" : "s"} with data` : null }))} />}
            </BiPanel>
            <BiPanel title="KPIs" description="Lowest achievement first.">
                <KpiResultsTable rows={rows} kpiType={kpiType} labels={bi.labels} onOpen={(kpi) => route.open(kpi.id)} />
            </BiPanel>
        </div>
    )
}
