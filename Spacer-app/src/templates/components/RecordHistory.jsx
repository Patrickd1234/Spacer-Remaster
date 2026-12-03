import { useEffect, useState } from "react"
import Select from "../../components/Select"
import { Button, EmptyState } from "../../components/ui"
import { timeAgo } from "../../activityLabels"
import { EARLIEST_DATE, LATEST_DATE } from "../../dateLimits"
import { fetchRecordHistory } from "../templatesData"
import { fileChangeLine, historyKind, historyKinds, recordChanges, reviewNote } from "../templateRecordView"
import { valueText } from "../templateFormat"
import { ToneChip } from "./TemplateParts"
import { useRecordRefs } from "../bi/recordRefsContext"

const PAGE = 20
const KIND_TONES = { created: "green", status: "blue", steps: "purple", details: "amber", files: "blue", archived: "muted", restored: "muted" }
const filterClass = "h-8 rounded-lg border border-line bg-panel px-2.5 text-small text-soft [color-scheme:dark]"
// The local day an entry happened on, as yyyy-mm-dd (what a date input gives)
const dayOf = (instant) => {
    const d = new Date(instant)
    const pad = (n) => String(n).padStart(2, "0")
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function HistoryFilters({ kinds, kind, from, to, onChange }) {
    return (
        <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-b border-line">
            <Select aria-label="Action" className={filterClass} value={kind} onChange={(e) => onChange({ kind: e.target.value })}>
                <option value="">All actions</option>
                {kinds.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
            </Select>
            <label className="flex items-center gap-1.5 text-small text-muted">
                From
                <input type="date" min={EARLIEST_DATE} max={LATEST_DATE} className={filterClass} value={from} onChange={(e) => onChange({ from: e.target.value })} />
            </label>
            <label className="flex items-center gap-1.5 text-small text-muted">
                To
                <input type="date" min={EARLIEST_DATE} max={LATEST_DATE} className={filterClass} value={to} onChange={(e) => onChange({ to: e.target.value })} />
            </label>
            {(kind || from || to) && <Button size="sm" variant="ghost" onClick={() => onChange({ kind: "", from: "", to: "" })}>Clear</Button>}
        </div>
    )
}

/**
 * Who changed what and when, from the database's own log of the record (its
 * newest 100 changes): each entry's kind (created, status changed, steps
 * changed, details updated, files added or removed…), the changes line by
 * line, and filters by kind
 * and by day, 20 entries a page.
 */
export function RecordHistory({ recordId, recordType, peopleById, version }) {
    const { labels: refLabels } = useRecordRefs()
    const [state, setState] = useState({ key: null, rows: [], error: null })
    const [filter, setFilter] = useState({ kind: "", from: "", to: "" })
    const [page, setPage] = useState(0)
    const key = `${recordId}|${version}`
    useEffect(() => {
        let active = true
        fetchRecordHistory(recordId).then(({ data, error }) => { if (active) setState({ key: `${recordId}|${version}`, rows: data, error }) })
        return () => { active = false }
    }, [recordId, version])
    if (state.key !== key) return <p className="text-small text-muted p-4">Loading…</p>
    if (state.error) return <EmptyState isError icon="error" title={state.error} />
    if (state.rows.length === 0) return <EmptyState icon="history" title="No history yet." />

    const kinds = historyKinds(recordType)
    const entries = state.rows.map((row) => ({ row, kind: historyKind(recordType, row) }))
    const shown = entries.filter(({ row, kind }) => {
        const day = dayOf(row.created_at)
        return (!filter.kind || kind === filter.kind) && (!filter.from || day >= filter.from) && (!filter.to || day <= filter.to)
    })
    const lastPage = Math.max(0, Math.ceil(shown.length / PAGE) - 1)
    const current = Math.min(page, lastPage)
    const changeFilter = (change) => { setFilter((f) => ({ ...f, ...change })); setPage(0) }

    return (
        <div>
            <HistoryFilters kinds={kinds} {...filter} onChange={changeFilter} />
            {shown.length === 0 ? (
                <EmptyState icon="search_off" title="No changes match." />
            ) : (
                <ol className="divide-y divide-line/60">
                    {shown.slice(current * PAGE, (current + 1) * PAGE).map(({ row, kind }) => {
                        const fileLine = fileChangeLine(recordType, row)
                        const changes = row.action === "updated" ? recordChanges(recordType, row.prior_state, row.new_state, peopleById, refLabels) : fileLine ? [fileLine] : []
                        const note = reviewNote(recordType, row)
                        return (
                            <li key={row.id} className="px-4 py-3 text-ui">
                                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-soft">
                                    <ToneChip tone={KIND_TONES[kind]}>{kinds.find((k) => k.value === kind)?.label ?? kind}</ToneChip>
                                    <span className="text-white font-medium">{row.actor?.name ?? "Someone"}</span>
                                    <span className="text-muted" title={valueText({ type: "datetime" }, row.created_at)}>· {timeAgo(row.created_at)}</span>
                                </p>
                                {note && <p className="mt-1.5 text-small text-info">{note}</p>}
                                {changes.length > 0 && (
                                    <ul className="mt-1.5 space-y-0.5 text-small text-muted">
                                        {changes.map((line) => <li key={line}>{line}</li>)}
                                    </ul>
                                )}
                            </li>
                        )
                    })}
                </ol>
            )}
            {shown.length > PAGE && (
                <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-t border-line text-small text-muted">
                    <span>Showing {current * PAGE + 1}–{Math.min((current + 1) * PAGE, shown.length)} of {shown.length}</span>
                    <span className="flex gap-1">
                        <Button size="sm" variant="ghost" icon="chevron_left" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</Button>
                        <Button size="sm" variant="ghost" trailingIcon="chevron_right" disabled={current >= lastPage} onClick={() => setPage(current + 1)}>Next</Button>
                    </span>
                </div>
            )}
        </div>
    )
}
