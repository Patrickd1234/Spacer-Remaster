import { useState } from "react"
import Select from "../../components/Select"
import { Button } from "../../components/ui"
import { recordTypeOf } from "../templateEngine"
import useRecordRoute from "../useRecordRoute"
import { useBiData, filterClass } from "./biScreen"
import { BiScreenState, BiStat, BiPanel, PeriodSelect, KpiResultsTable, KpiStatusChip } from "./BiParts"
import { GroupedBars } from "./BiCharts"
import { kpiRows, formatKpiValue, formatVariance, formatPercent, formatCompact } from "./kpiTable"
import { unitSummary, measureNames, unitMeasure } from "./biAnalysis"

const ACHIEVEMENT = ""
const th = "px-3 py-2 font-medium whitespace-nowrap"
const td = "px-3 py-2.5 whitespace-nowrap"

function UnitRowButton({ name, isOpen, onClick }) {
    return (
        <button type="button" aria-expanded={isOpen} onClick={onClick} className="inline-flex items-center gap-1 text-white font-medium hover:underline underline-offset-2 cursor-pointer">
            <span className="material-symbols-outlined text-[16px] text-muted" aria-hidden="true">{isOpen ? "expand_more" : "chevron_right"}</span>{name}
        </button>
    )
}

/**
 * Department Performance (BI spec screen 5): business units side by side,
 * either by average achievement over all their KPIs, or by one measure (a
 * KPI name several units track) with target, actual and variance. Opening a
 * unit lists its KPIs underneath.
 */
export default function DepartmentPerformance({ projectId, definition }) {
    const bi = useBiData(projectId)
    const route = useRecordRoute()
    const [periodId, setPeriodId] = useState("")
    const [measure, setMeasure] = useState(ACHIEVEMENT)
    const [openUnit, setOpenUnit] = useState(null)
    const state = <BiScreenState bi={bi} />
    if (!bi.isReady || bi.error || bi.kpis.length === 0) return state

    const kpiType = recordTypeOf(definition, "kpi")
    const rows = kpiRows({ ...bi, periodId })
    const units = unitSummary(rows, bi.labels)
    const compared = measure ? unitMeasure(rows, measure, bi.labels) : []
    const currencies = new Set(compared.map((c) => c.currency))
    const canChartMoney = currencies.size <= 1
    const unitRows = openUnit === null ? [] : rows.filter((r) => (r.kpi.fields?.business_unit ?? "") === openUnit)
    const toggle = (id) => setOpenUnit((current) => (current === id ? null : id))

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
                <PeriodSelect periods={bi.openPeriods} value={periodId} onChange={setPeriodId} />
                <Select aria-label="Compare by" className={filterClass} value={measure} onChange={(e) => { setMeasure(e.target.value); setOpenUnit(null) }}>
                    <option value={ACHIEVEMENT}>Compare: achievement (all KPIs)</option>
                    {measureNames(bi.kpis).map((m) => <option key={m.name} value={m.name}>Compare: {m.name} ({m.unitCount} unit{m.unitCount === 1 ? "" : "s"})</option>)}
                </Select>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <BiStat label="Business units" value={units.length} />
                <BiStat label="Units On Track" value={units.filter((u) => u.status === "on_track").length} tone="text-success" note="By average achievement, 95% and up" />
                <BiStat label="Units At Risk" value={units.filter((u) => u.status === "at_risk").length} tone="text-warning" />
                <BiStat label="Units Below Target" value={units.filter((u) => u.status === "below_target").length} tone="text-danger" />
            </div>

            {measure === ACHIEVEMENT ? (
                <BiPanel title="Achievement by business unit" description="Average achievement of each unit's KPIs. A unit's status uses 95% and 85%.">
                    <GroupedBars label="Average achievement by business unit" series={[{ label: "Achievement" }]} isPercent format={(v) => `${Math.round(v)}%`}
                        items={units.map((u) => ({ key: u.unitId, label: u.name, values: [u.achievement] }))} />
                    <div className="overflow-x-auto mt-3">
                        <table className="w-full text-left text-ui">
                            <thead className="text-caption text-muted"><tr><th scope="col" className={th}>Business unit</th><th scope="col" className={`${th} text-right`}>KPIs</th><th scope="col" className={`${th} text-right`}>Achievement</th><th scope="col" className={`${th} text-right`}>On Track</th><th scope="col" className={`${th} text-right`}>At Risk</th><th scope="col" className={`${th} text-right`}>Below</th><th scope="col" className={th}>Status</th></tr></thead>
                            <tbody>
                                {units.map((u) => (
                                    <tr key={u.unitId} className="border-t border-line/60 text-soft">
                                        <td className={td}><UnitRowButton name={u.name} isOpen={openUnit === u.unitId} onClick={() => toggle(u.unitId)} /></td>
                                        <td className={`${td} text-right tabular-nums`}>{u.kpiCount}</td>
                                        <td className={`${td} text-right tabular-nums text-white`}>{formatPercent(u.achievement)}</td>
                                        <td className={`${td} text-right tabular-nums`}>{u.counts.on_track}</td>
                                        <td className={`${td} text-right tabular-nums`}>{u.counts.at_risk}</td>
                                        <td className={`${td} text-right tabular-nums`}>{u.counts.below_target}</td>
                                        <td className={td}><KpiStatusChip status={u.status} /></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </BiPanel>
            ) : (
                <BiPanel title={`${measure} by business unit`} description="Target and actual of the KPIs with this name, per unit. Different currencies are never added together.">
                    {canChartMoney
                        ? <GroupedBars label={`${measure}: target and actual by business unit`} series={[{ label: "Target" }, { label: "Actual" }]} format={(v) => formatKpiValue(compared[0]?.kpi, v)} axisFormat={(v) => formatCompact(compared[0]?.kpi, v)}
                            items={compared.map((c) => ({ key: `${c.unitId}${c.currency}`, label: c.name, values: [c.target, c.actual] }))} />
                        : <p className="text-small text-warning mb-2">These KPIs use different currencies, so there's no shared chart; the table shows each in its own.</p>}
                    <div className="overflow-x-auto mt-3">
                        <table className="w-full text-left text-ui">
                            <thead className="text-caption text-muted"><tr><th scope="col" className={th}>Business unit</th><th scope="col" className={`${th} text-right`}>Target</th><th scope="col" className={`${th} text-right`}>Actual</th><th scope="col" className={`${th} text-right`}>Achievement</th><th scope="col" className={`${th} text-right`}>Variance</th><th scope="col" className={th}>Status</th></tr></thead>
                            <tbody>
                                {compared.map((c) => (
                                    <tr key={`${c.unitId}${c.currency}`} className="border-t border-line/60 text-soft">
                                        <td className={td}><UnitRowButton name={c.name} isOpen={openUnit === c.unitId} onClick={() => toggle(c.unitId)} /></td>
                                        <td className={`${td} text-right tabular-nums`}>{formatKpiValue(c.kpi, c.target)}</td>
                                        <td className={`${td} text-right tabular-nums text-white`}>{formatKpiValue(c.kpi, c.actual)}</td>
                                        <td className={`${td} text-right tabular-nums`}>{formatPercent(c.achievement)}</td>
                                        <td className={`${td} text-right tabular-nums`}>{formatVariance(c.kpi, c.variance)}</td>
                                        <td className={td}><KpiStatusChip status={c.status} /></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </BiPanel>
            )}

            {openUnit !== null && (
                <BiPanel title={`${bi.labels.get(openUnit) ?? "Business unit"}: KPIs`} action={<Button size="sm" variant="ghost" icon="close" onClick={() => setOpenUnit(null)}>Close</Button>}>
                    <KpiResultsTable rows={unitRows} kpiType={kpiType} labels={bi.labels} onOpen={(kpi) => route.open(kpi.id)} />
                </BiPanel>
            )}
        </div>
    )
}
