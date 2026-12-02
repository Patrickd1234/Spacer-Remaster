import { useState } from "react"
import { Button, Menu, Tabs } from "../../components/ui"
import { recordTypeOf } from "../templateEngine"
import { valueText } from "../templateFormat"
import { archiveRecord, restoreRecord } from "../templatesData"
import { RecordPageTop, PageCard, DetailList } from "../components/RecordPageParts"
import { FieldValue, ToneChip } from "../components/TemplateParts"
import { RecordHistory } from "../components/ProfileTabs"
import RecordFormPanel from "../components/RecordFormPanel"
import { PeriodTypeScope } from "./RecordRefs"
import { useBiData } from "./biScreen"
import { BiStat, BiPanel, KpiStatusChip } from "./BiParts"
import { GroupedBars, AchievementLine } from "./BiCharts"
import { kpiHistory, targetFor, thresholdsOf, statusMeta } from "./kpiMetrics"
import { formatKpiValue, formatVariance, formatPercent, formatCompact } from "./kpiTable"
import { relatedReports } from "./biAnalysis"
import useReports from "./useReports"

const TABS = [
    { id: "overview", label: "Overview", icon: "dashboard" },
    { id: "trend", label: "Trend Analysis", icon: "show_chart" },
    { id: "reports", label: "Related Reports", icon: "summarize" },
    { id: "activity", label: "Activity Log", icon: "history" },
]
const NO_DATA = { periodId: null, periodName: null, target: null, actual: null, variance: null, achievement: null, status: "no_data", isGood: null }
const th = "px-3 py-2 font-medium whitespace-nowrap"
const td = "px-3 py-2.5 whitespace-nowrap"

function HistoryTable({ kpi, rows, peopleById }) {
    if (rows.length === 0) return <p className="text-small text-muted py-4">No targets or actuals yet.</p>
    return (
        <div className="overflow-x-auto">
            <table className="w-full text-left text-ui">
                <thead className="text-caption text-muted"><tr><th scope="col" className={th}>Period</th><th scope="col" className={`${th} text-right`}>Target</th><th scope="col" className={`${th} text-right`}>Actual</th><th scope="col" className={`${th} text-right`}>Variance</th><th scope="col" className={`${th} text-right`}>Achievement</th><th scope="col" className={th}>Status</th><th scope="col" className={th}>Updated by</th><th scope="col" className={th}>Update date</th></tr></thead>
                <tbody>
                    {rows.map((r) => (
                        <tr key={r.periodId} className="border-t border-line/60 text-soft">
                            <td className={`${td} text-white`}>{r.periodName}</td>
                            <td className={`${td} text-right tabular-nums`}>{formatKpiValue(kpi, r.target)}</td>
                            <td className={`${td} text-right tabular-nums text-white`}>{formatKpiValue(kpi, r.actual)}</td>
                            <td className={`${td} text-right tabular-nums ${r.isGood === null ? "" : r.isGood ? "text-success" : "text-danger"}`}>{formatVariance(kpi, r.variance)}</td>
                            <td className={`${td} text-right tabular-nums`}>{formatPercent(r.achievement)}</td>
                            <td className={td}><KpiStatusChip status={r.status} /></td>
                            <td className={td}>{r.updatedBy ? peopleById.get(r.updatedBy)?.name ?? "Someone outside the workspace" : "—"}</td>
                            <td className={td}>{r.updateDate ? valueText({ type: "date" }, r.updateDate) : "—"}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    )
}

// Every actual ever recorded for the KPI, newest first: corrections stay visible
function ActualsLog({ kpi, actuals, labels, peopleById }) {
    const rows = actuals.filter((a) => a.parent_record_id === kpi.id).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    if (rows.length === 0) return <p className="text-small text-muted">No actuals recorded yet.</p>
    return (
        <ul className="divide-y divide-line/60">
            {rows.map((a) => (
                <li key={a.id} className="py-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-small">
                    <span className="text-white font-medium tabular-nums">{formatKpiValue(kpi, a.fields?.actual_value)}</span>
                    <span className="text-soft">{labels.get(a.title) ?? "—"}</span>
                    <span className="text-muted">{peopleById.get(a.created_by)?.name ?? "Someone"} · {valueText({ type: "datetime" }, a.created_at)}</span>
                    {a.fields?.note && <span className="basis-full text-soft">{a.fields.note}</span>}
                </li>
            ))}
        </ul>
    )
}

/**
 * KPI Details (BI spec screen 3): the KPI's latest target, actual, variance,
 * achievement and status; Overview (key information and the performance
 * history), Trend Analysis, Related Reports and the Activity Log; Edit, Set
 * target and Record actual.
 */
export default function KpiDetails({ projectId, definition, record, people, peopleById, currentUserId, canEdit, canManage, route, onRecordChange }) {
    const bi = useBiData(projectId)
    const reports = useReports(projectId)
    const [tab, setTab] = useState("overview")
    const [panel, setPanel] = useState(null) // { kind, record }
    const [message, setMessage] = useState(null)
    const kpiType = recordTypeOf(definition, "kpi")
    const field = (key) => kpiType.fields.find((f) => f.key === key)
    const kpi = record
    const isArchived = Boolean(kpi.archived_at)
    const history = kpiHistory(kpi, bi.periods, bi.targets, bi.actuals)
    // Never null: the React Compiler checks these properties on every render
    const latest = history[0] ?? NO_DATA
    const trend = [...history].reverse()
    const thresholds = thresholdsOf(kpi)
    const canRecord = !isArchived && (kpi.owner_id === currentUserId || canManage)
    const related = relatedReports(reports.rows, kpi, bi.periods)

    const save = async (action) => {
        setMessage(null)
        const { data, error } = await action()
        if (error) setMessage(error)
        else if (data) onRecordChange(data)
    }
    const info = [
        { key: "description", label: "Definition", value: kpi.fields?.description || "—", isWide: true },
        ...["business_unit", "category", "measure", "direction", "frequency"].map((key) => ({ key, label: field(key).label, value: <FieldValue field={field(key)} value={kpi.fields?.[key]} peopleById={peopleById} /> })),
        { key: "owner", label: "Owner", value: <FieldValue field={field("owner")} value={kpi.owner_id} peopleById={peopleById} /> },
        { key: "thresholds", label: "Status thresholds", value: `On Track from ${thresholds.onTrack}%, At Risk from ${thresholds.atRisk}%` },
    ]

    return (
        <div className="space-y-5 pb-4">
            <RecordPageTop
                icon={kpiType.icon}
                title={kpi.title}
                description={`${bi.labels.get(kpi.fields?.business_unit) ?? "KPI"} · ${valueText(field("frequency"), kpi.fields?.frequency)}`}
                meta={(
                    <>
                        {latest.periodId && <KpiStatusChip status={latest.status} />}
                        {kpi.status === "inactive" && <ToneChip tone="muted">Inactive</ToneChip>}
                        {isArchived && <ToneChip tone="muted">Archived</ToneChip>}
                        <span className="text-caption text-muted">{kpi.record_key}</span>
                    </>
                )}
                onBack={route.close}
                backLabel="Back to KPIs"
                actions={(
                    <>
                        {canEdit && !isArchived && <Button icon="edit" onClick={() => route.edit(kpi.id)}>Edit</Button>}
                        {canEdit && !isArchived && <Button icon="flag" onClick={() => setPanel({ kind: "target", record: latest.periodId ? targetFor(bi.targets, kpi.id, latest.periodId) : null })}>Set target</Button>}
                        {canRecord && <Button variant="primary" icon="edit_note" onClick={() => setPanel({ kind: "actual", record: null })}>Record actual</Button>}
                        {canManage && <Menu label="More actions" items={[isArchived
                            ? { label: "Restore", icon: "unarchive", onClick: () => save(() => restoreRecord(kpi)) }
                            : { label: "Archive", icon: "archive", onClick: () => save(() => archiveRecord(kpi)) }]} />}
                    </>
                )}
            />
            {message && <p role="alert" className="text-small text-danger">{message}</p>}
            {isArchived && <p className="text-small text-warning">This KPI is archived: it's left out of the dashboards and takes no new actuals{canManage ? "; restore it from More actions." : "."}</p>}

            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                <BiStat label="Target" value={formatKpiValue(kpi, latest.target)} note={latest.periodName ?? "No period with data yet"} />
                <BiStat label="Actual" value={formatKpiValue(kpi, latest.actual)} />
                <BiStat label="Variance" value={formatVariance(kpi, latest.variance)} tone={latest.isGood === false ? "text-danger" : latest.isGood ? "text-success" : "text-white"} />
                <BiStat label="Achievement" value={formatPercent(latest.achievement)} />
                <BiStat label="Status" value={statusMeta(latest.status).label} />
            </div>

            <Tabs label="KPI sections" value={tab} onChange={setTab} items={TABS.map((t) => (t.id === "reports" ? { ...t, label: `Related Reports (${related.length})` } : t))} />

            {tab === "overview" && (
                <div className="space-y-4">
                    <PageCard icon="info" title="Key information"><DetailList items={info} /></PageCard>
                    <BiPanel title="Performance history" description="The newest actual for each period counts; earlier ones are in the Activity Log.">
                        <HistoryTable kpi={kpi} rows={history} peopleById={peopleById} />
                    </BiPanel>
                </div>
            )}
            {tab === "trend" && (
                trend.length === 0
                    ? <BiPanel title="Performance trend"><p className="text-small text-muted py-4">Set targets and record actuals to see the trend.</p></BiPanel>
                    : (
                        <div className="space-y-4">
                            <BiPanel title="Target and actual" description={`In the KPI's unit, ${valueText(field("direction"), kpi.fields?.direction).toLowerCase()}.`}>
                                <GroupedBars label={`${kpi.title}: target and actual by period`} series={[{ label: "Target" }, { label: "Actual" }]} format={(v) => formatKpiValue(kpi, v)} axisFormat={(v) => formatCompact(kpi, v)}
                                    items={trend.map((r) => ({ key: r.periodId, label: r.periodName, values: [r.target, r.actual] }))} />
                            </BiPanel>
                            <BiPanel title="Achievement" description={`On Track from ${thresholds.onTrack}%, At Risk from ${thresholds.atRisk}%.`}>
                                <AchievementLine label={`${kpi.title}: achievement by period`} points={trend.map((r) => ({ key: r.periodId, label: r.periodName, value: r.achievement }))} />
                            </BiPanel>
                        </div>
                    )
            )}
            {tab === "reports" && (
                <BiPanel title="Related reports" description="Saved reports this KPI appears in.">
                    {related.length === 0 ? <p className="text-small text-muted py-4">None yet. Reports are saved from the Reports tab.</p> : (
                        <ul className="divide-y divide-line/60">
                            {related.map((r) => (
                                <li key={r.id}>
                                    <button type="button" onClick={() => route.open(r.id)} className="w-full flex items-center gap-3 py-2.5 text-left hover:bg-raised/60 cursor-pointer">
                                        <span className="material-symbols-outlined text-[18px] text-muted" aria-hidden="true">summarize</span>
                                        <span className="flex-1 min-w-0 truncate text-ui text-white">{r.title}</span>
                                        <span className="text-caption text-muted">{bi.labels.get(r.fields?.period) ?? ""}</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </BiPanel>
            )}
            {tab === "activity" && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                    <BiPanel title="Actuals recorded" description="Every update, including corrections.">
                        <ActualsLog kpi={kpi} actuals={bi.actuals} labels={bi.labels} peopleById={peopleById} />
                    </BiPanel>
                    <PageCard className="!p-0 overflow-hidden" title={null}>
                        <RecordHistory recordId={kpi.id} recordType={kpiType} peopleById={peopleById} version={kpi.version} />
                    </PageCard>
                </div>
            )}

            {panel && (
                <PeriodTypeScope periodType={kpi.fields?.frequency}>
                    <RecordFormPanel
                        key={`${panel.kind}-${panel.record?.id ?? "new"}`}
                        projectId={projectId}
                        recordType={recordTypeOf(definition, panel.kind)}
                        fixedParentId={kpi.id}
                        record={panel.record}
                        people={people}
                        currentUserId={currentUserId}
                        canEdit={panel.kind === "target" ? canEdit : canRecord}
                        canManage={canManage}
                        addVerb={panel.kind === "target" ? "Set" : "Record"}
                        subtitle={`${kpi.record_key} · ${kpi.title}`}
                        onClose={() => setPanel(null)}
                        onSaved={() => { setPanel(null); bi.reload() }}
                        onOpenRecord={() => {}}
                    />
                </PeriodTypeScope>
            )}
        </div>
    )
}
