import { useEffect, useState } from "react"
import PlanetLoader from "../../components/PlanetLoader"
import { Button, EmptyState } from "../../components/ui"
import { timeAgo } from "../../activityLabels"
import { isOpenStatus } from "../../taskStatuses"
import { fetchWorkspaceSummary, SUMMARY_LIMIT } from "../templatesData"
import { countByOption, overviewCounts } from "../templateFormat"
import { recordTypeOf } from "../templateEngine"
import { barClass } from "../templateClasses"
import useRecordRoute from "../useRecordRoute"

const DAY_MS = 24 * 60 * 60 * 1000

// Every open record of the workspace, for the Overview and Reports tabs
function useWorkspaceRows(projectId) {
    const [reloadKey, setReloadKey] = useState(0)
    const requestKey = `${projectId}|${reloadKey}`
    const [state, setState] = useState({ key: null, rows: [], error: null })
    useEffect(() => {
        let active = true
        fetchWorkspaceSummary(projectId).then(({ data, error }) => { if (active) setState({ key: `${projectId}|${reloadKey}`, rows: data, error }) })
        return () => { active = false }
    }, [projectId, reloadKey])
    // Loading until the answer for this request arrives
    return {
        isLoading: state.key !== requestKey,
        rows: state.rows,
        error: state.error,
        // Counts then cover only the newest records; say so rather than show a wrong total
        isCapped: state.rows.length >= SUMMARY_LIMIT,
        reload: () => setReloadKey((k) => k + 1),
    }
}

function CappedNote({ isCapped }) {
    if (!isCapped) return null
    return <p className="text-small text-warning">These counts cover the newest {SUMMARY_LIMIT.toLocaleString()} records only.</p>
}

function Loading() {
    return <div className="flex items-center justify-center py-16 text-sm text-muted"><PlanetLoader className="text-[16px] mr-2" />Loading…</div>
}

function Stat({ icon, value, label, note = null }) {
    return (
        <div className="flex items-center gap-3 rounded-xl border border-line bg-panel p-4">
            <span className="w-10 h-10 rounded-lg bg-accent/10 text-accent-ink flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{icon}</span>
            </span>
            <div className="min-w-0">
                <p className="text-hero font-semibold text-white leading-none">{value}</p>
                <p className="text-small text-muted mt-1">{label}</p>
                {note && <p className="text-caption text-faint mt-0.5">{note}</p>}
            </div>
        </div>
    )
}

/** Bars for how many records have each option; each row also says the number */
function OptionBars({ title, counts }) {
    const max = Math.max(1, ...counts.map((c) => c.count))
    const total = counts.reduce((sum, c) => sum + c.count, 0)
    return (
        <section className="rounded-xl border border-line bg-panel p-5">
            <h3 className="text-large font-semibold text-white mb-4">{title}</h3>
            <ul className="space-y-2.5">
                {counts.map((c) => (
                    <li key={c.value ?? "unset"} className="grid grid-cols-[minmax(0,9rem)_1fr_2.5rem] items-center gap-3 text-small">
                        <span className="text-soft truncate">{c.label}</span>
                        <span className="h-2 rounded-full bg-line overflow-hidden" aria-hidden="true">
                            <span className={`block h-full rounded-full ${barClass(c.tone ?? "blue")}`} style={{ width: `${(c.count / max) * 100}%` }} />
                        </span>
                        <span className="text-right text-white tabular-nums">{c.count}</span>
                    </li>
                ))}
            </ul>
            <p className="text-caption text-faint mt-3">{total} in all</p>
        </section>
    )
}

/** Overview: counts per record type, follow-ups due, a status breakdown and the newest records */
export function WorkspaceOverview({ projectId, definition, tasks = [], tasksLabel = "Tasks", now = new Date() }) {
    const route = useRecordRoute()
    const { isLoading, rows, error, reload, isCapped } = useWorkspaceRows(projectId)
    if (isLoading) return <Loading />
    if (error) return <EmptyState isFramed isError icon="error" title={error} action={<Button size="sm" icon="refresh" onClick={reload}>Try again</Button>} />

    const counts = overviewCounts(definition, rows, now)
    const openTasks = tasks.filter((t) => isOpenStatus(t.status))
    const weekEnd = new Date(now.getTime() + 7 * DAY_MS)
    const dueThisWeek = openTasks.filter((t) => t.due_date && new Date(t.due_date) <= weekEnd).length
    const statusType = definition.recordTypes.find((t) => t.statusField)
    const titleOf = (key) => recordTypeOf(definition, key)?.label ?? key
    // A record with its own page opens it; a child record (an interaction) opens its parent's
    const pageOf = (r) => (recordTypeOf(definition, r.record_type)?.page ? r.id : r.parent_record_id)

    return (
        <div className="space-y-6">
            <CappedNote isCapped={isCapped} />
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                {counts.map((c) => <Stat key={c.key} icon={c.icon} value={c.total} label={c.label} note={`${c.thisMonth} added this month`} />)}
                <Stat icon="event_upcoming" value={openTasks.length} label={`Open ${tasksLabel.toLowerCase()}`} note={`${dueThisWeek} due within a week or overdue`} />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {statusType && <OptionBars title={`${statusType.plural} by status`} counts={countByOption(statusType, statusType.statusField, rows.filter((r) => r.record_type === statusType.key))} />}
                <section className="rounded-xl border border-line bg-panel p-5">
                    <h3 className="text-large font-semibold text-white mb-4">Recently added</h3>
                    {rows.length === 0 ? (
                        <p className="text-small text-muted">Nothing added yet.</p>
                    ) : (
                        <ul className="divide-y divide-line/60">
                            {rows.slice(0, 6).map((r) => (
                                <li key={r.id} className="flex items-center gap-3 py-2 text-small">
                                    <span className="text-caption text-muted w-16 shrink-0">{r.record_key}</span>
                                    {pageOf(r)
                                        ? <button type="button" className="text-white truncate flex-1 text-left hover:underline underline-offset-2 cursor-pointer" onClick={() => route.open(pageOf(r))}>{r.title}</button>
                                        : <span className="text-white truncate flex-1">{r.title}</span>}
                                    <span className="text-muted shrink-0">{titleOf(r.record_type)} · {timeAgo(r.created_at)}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </div>
    )
}

/** Reports (first pass): for each record type, how many have each option of its filterable choices */
export function WorkspaceReports({ projectId, definition }) {
    const { isLoading, rows, error, reload, isCapped } = useWorkspaceRows(projectId)
    if (isLoading) return <Loading />
    if (error) return <EmptyState isFramed isError icon="error" title={error} action={<Button size="sm" icon="refresh" onClick={reload}>Try again</Button>} />
    if (rows.length === 0) return <EmptyState isFramed icon="bar_chart" title="Nothing to report yet." description="Reports fill in as records are added." />

    return (
        <div className="space-y-8">
            <CappedNote isCapped={isCapped} />
            {definition.recordTypes.map((type) => {
                const ofType = rows.filter((r) => r.record_type === type.key)
                const choiceFields = (type.filterFields ?? []).map((k) => type.fields.find((f) => f.key === k)).filter((f) => f?.type === "choice")
                return (
                    <section key={type.key} aria-label={type.plural}>
                        <h2 className="text-heading font-semibold text-white mb-3">{type.plural} <span className="text-muted font-normal">({ofType.length})</span></h2>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            {choiceFields.map((f) => <OptionBars key={f.key} title={`By ${f.label.toLowerCase()}`} counts={countByOption(type, f.key, ofType)} />)}
                        </div>
                    </section>
                )
            })}
        </div>
    )
}
