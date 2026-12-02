import { useState } from "react"
import Select from "../../components/Select"
import { useBiData, filterClass, PERIOD_TYPES } from "./biScreen"
import { BiScreenState, BiPanel, UnitSelect, KpiStatusChip } from "./BiParts"
import { GroupedBars, AchievementLine } from "./BiCharts"
import { statusOf } from "./kpiMetrics"
import { formatKpiValue, formatVariance, formatPercent, formatCompact } from "./kpiTable"
import { achievementTrend, kpiSeries, withAchievementChange } from "./biAnalysis"

const ALL = ""
const th = "px-3 py-2 font-medium whitespace-nowrap"
const td = "px-3 py-2.5 whitespace-nowrap"
const signed = (n, text) => (n === null ? "—" : `${n < 0 ? "−" : n > 0 ? "+" : ""}${text}`)

function AllKpisView({ bi, periodType, unit }) {
    const rows = withAchievementChange(achievementTrend({ ...bi, periodType, unit }))
    return (
        <BiPanel title="Average achievement by period" description="Percentages: the average achievement of the KPIs reported in each period. Change is in percentage points from the period before.">
            <AchievementLine label="Average achievement by period" points={rows.map((r) => ({ key: r.periodId, label: r.label, value: r.achievement }))} />
            <div className="overflow-x-auto mt-3">
                <table className="w-full text-left text-ui">
                    <thead className="text-caption text-muted"><tr><th scope="col" className={th}>Period</th><th scope="col" className={`${th} text-right`}>KPIs with data</th><th scope="col" className={`${th} text-right`}>Average achievement</th><th scope="col" className={`${th} text-right`}>Change</th><th scope="col" className={`${th} text-right`}>On Track</th><th scope="col" className={`${th} text-right`}>At Risk</th><th scope="col" className={`${th} text-right`}>Below</th><th scope="col" className={th}>Status</th></tr></thead>
                    <tbody>
                        {[...rows].reverse().map((r) => (
                            <tr key={r.periodId} className="border-t border-line/60 text-soft">
                                <td className={`${td} text-white`}>{r.label}</td>
                                <td className={`${td} text-right tabular-nums`}>{r.kpiCount}</td>
                                <td className={`${td} text-right tabular-nums text-white`}>{formatPercent(r.achievement)}</td>
                                <td className={`${td} text-right tabular-nums`}>{signed(r.change, `${Math.abs(Math.round(r.change * 10) / 10)} pts`)}</td>
                                <td className={`${td} text-right tabular-nums`}>{r.counts.on_track}</td>
                                <td className={`${td} text-right tabular-nums`}>{r.counts.at_risk}</td>
                                <td className={`${td} text-right tabular-nums`}>{r.counts.below_target}</td>
                                <td className={td}><KpiStatusChip status={statusOf(r.achievement)} /></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </BiPanel>
    )
}

function OneKpiView({ bi, kpi }) {
    const series = kpiSeries(kpi, bi)
    return (
        <BiPanel title={`${kpi.title} by period`} description="Absolute values in the KPI's unit. Change is the actual's difference from the period before, and as a percentage of it.">
            <GroupedBars label={`${kpi.title}: target and actual by period`} series={[{ label: "Target" }, { label: "Actual" }]} format={(v) => formatKpiValue(kpi, v)} axisFormat={(v) => formatCompact(kpi, v)}
                items={series.map((s) => ({ key: s.periodId, label: s.label, values: [s.target, s.actual] }))} />
            <div className="overflow-x-auto mt-3">
                <table className="w-full text-left text-ui">
                    <thead className="text-caption text-muted"><tr><th scope="col" className={th}>Period</th><th scope="col" className={`${th} text-right`}>Target</th><th scope="col" className={`${th} text-right`}>Actual</th><th scope="col" className={`${th} text-right`}>Variance</th><th scope="col" className={`${th} text-right`}>Achievement</th><th scope="col" className={`${th} text-right`}>Change</th><th scope="col" className={th}>Status</th></tr></thead>
                    <tbody>
                        {[...series].reverse().map((s) => (
                            <tr key={s.periodId} className="border-t border-line/60 text-soft">
                                <td className={`${td} text-white`}>{s.label}</td>
                                <td className={`${td} text-right tabular-nums`}>{formatKpiValue(kpi, s.target)}</td>
                                <td className={`${td} text-right tabular-nums text-white`}>{formatKpiValue(kpi, s.actual)}</td>
                                <td className={`${td} text-right tabular-nums ${s.isGood === null ? "" : s.isGood ? "text-success" : "text-danger"}`}>{formatVariance(kpi, s.variance)}</td>
                                <td className={`${td} text-right tabular-nums`}>{formatPercent(s.achievement)}</td>
                                <td className={`${td} text-right tabular-nums`}>{s.change === null ? "—" : `${formatVariance(kpi, s.change)}${s.changePercent === null ? "" : ` (${signed(s.changePercent, `${Math.abs(Math.round(s.changePercent * 10) / 10)}%`)})`}`}</td>
                                <td className={td}><KpiStatusChip status={s.status} /></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </BiPanel>
    )
}

/**
 * Performance by Period (BI spec screen 6): period-over-period results for
 * all KPIs (average achievement) or one KPI (target and actual), by
 * reporting cadence.
 */
export default function PerformanceByPeriod({ projectId }) {
    const bi = useBiData(projectId)
    const [periodType, setPeriodType] = useState("month")
    const [kpiId, setKpiId] = useState(ALL)
    const [unit, setUnit] = useState("")
    const state = <BiScreenState bi={bi} />
    if (!bi.isReady || bi.error || bi.kpis.length === 0) return state

    const kpis = bi.kpis.filter((k) => k.fields?.frequency === periodType && (!unit || k.fields?.business_unit === unit)).sort((a, b) => a.title.localeCompare(b.title))
    const kpi = kpis.find((k) => k.id === kpiId) ?? null

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
                <Select aria-label="Reporting cadence" className={filterClass} value={periodType} onChange={(e) => { setPeriodType(e.target.value); setKpiId(ALL) }}>
                    {PERIOD_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </Select>
                <UnitSelect refs={bi.refs} value={unit} onChange={(value) => { setUnit(value); setKpiId(ALL) }} />
                <Select aria-label="KPI" className={filterClass} value={kpi ? kpi.id : ALL} onChange={(e) => setKpiId(e.target.value)}>
                    <option value={ALL}>All KPIs: average achievement</option>
                    {kpis.map((k) => <option key={k.id} value={k.id}>{k.title}</option>)}
                </Select>
            </div>
            {kpi ? <OneKpiView bi={bi} kpi={kpi} /> : <AllKpisView bi={bi} periodType={periodType} unit={unit} />}
        </div>
    )
}
