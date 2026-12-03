import { useState } from "react"
import PlanetLoader from "../../components/PlanetLoader"
import { Button, Dialog, EmptyState, InfoTip } from "../../components/ui"
import { recordTypeOf } from "../templateEngine"
import { valueText } from "../templateFormat"
import { barClass } from "../templateClasses"
import useWorkspaceRows from "../useWorkspaceRows"
import useRecordRoute from "../useRecordRoute"
import { useRecordRefs } from "../bi/recordRefsContext"
import { FieldValue } from "../components/TemplateParts"
import { qaSummary } from "./qaMetrics"
import { addStarterSet } from "./qaData"
import { missingCases, missingLists } from "./starterPlan"
import { STARTER_TEST_CASES } from "./fintechStarterSet"

const TILE_STATUSES = ["approved", "ready", "draft"]
const TILE_ICONS = { approved: "verified", ready: "rate_review", draft: "edit_note" }
const TILE_TONES = { approved: "text-success bg-success/10", ready: "text-info bg-info/10", draft: "text-muted bg-line/60" }

function Tile({ icon, value, label, tone = "text-accent-ink bg-accent/10" }) {
    return (
        <div className="flex items-center gap-3 rounded-xl border border-line bg-panel px-4 py-3.5 min-w-0">
            <span className={`w-10 h-10 shrink-0 rounded-lg flex items-center justify-center ${tone}`}>
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{icon}</span>
            </span>
            <span className="min-w-0">
                <span className="block text-title font-semibold text-white leading-tight tabular-nums">{value}</span>
                <span className="block text-small text-muted truncate">{label}</span>
            </span>
        </div>
    )
}

function Panel({ title, help = null, action = null, children }) {
    return (
        <section aria-label={title} className="rounded-xl border border-line bg-panel p-5 min-w-0">
            <div className="flex items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-1.5 min-w-0">
                    <h3 className="text-large font-semibold text-white">{title}</h3>
                    {help && <InfoTip topic={help} />}
                </div>
                {action}
            </div>
            {children}
        </section>
    )
}

// One hue per list: a single series needs no legend. A row at 0 says so in words.
// isCompact: a narrow column (coverage), where the label takes the room and the bar is short
function Bars({ rows, total, isCompact = false, isGapShown = false }) {
    const max = Math.max(1, ...rows.map((r) => r.count))
    return (
        <ul className="space-y-2.5">
            {rows.map((row) => (
                <li key={row.value ?? row.id ?? row.label} className="flex items-center gap-3 text-ui" title={`${row.label}: ${row.count}`}>
                    <span className={`${isCompact ? "flex-1 min-w-0" : "w-36 sm:w-48 shrink-0"} truncate text-soft`}>{row.label}</span>
                    <span className={`${isCompact ? "w-16 sm:w-20 shrink-0" : "flex-1"} h-2 rounded-full bg-line/60 overflow-hidden`} aria-hidden="true">
                        <span className="block h-full rounded-full bg-info" style={{ width: `${(row.count / max) * 100}%` }} />
                    </span>
                    <span className={`${isGapShown ? "w-16" : "w-8"} shrink-0 text-right tabular-nums text-white`}>
                        {isGapShown && row.count === 0 ? <span className="text-caption text-warning">None yet</span> : row.count}
                    </span>
                </li>
            ))}
            {total !== undefined && <li className="text-caption text-faint pt-1">{total} in all</li>}
        </ul>
    )
}

function StatusBreakdown({ byStatus, total }) {
    return (
        <div className="space-y-4">
            <div className="flex h-2.5 gap-0.5 rounded-full overflow-hidden bg-line/60" role="img" aria-label={byStatus.map((s) => `${s.label} ${s.count}`).join(", ")}>
                {byStatus.filter((s) => s.count > 0).map((s) => <span key={s.value} className={`${barClass(s.tone)} h-full`} style={{ width: `${(s.count / total) * 100}%` }} />)}
            </div>
            <ul className="divide-y divide-line/60">
                {byStatus.map((s) => (
                    <li key={s.value} className="flex items-center gap-3 py-2 text-ui">
                        <span className={`w-2.5 h-2.5 rounded-full ${barClass(s.tone)}`} aria-hidden="true" />
                        <span className="flex-1 text-soft">{s.label}</span>
                        <span className="tabular-nums text-white">{s.count}</span>
                        <span className="w-12 text-right text-caption text-muted tabular-nums">{s.percent}%</span>
                    </li>
                ))}
            </ul>
        </div>
    )
}

function StarterSetDialog({ projectId, caseType, rows, onClose, onAdded }) {
    const [state, setState] = useState({ isSaving: false, error: null })
    const cases = missingCases(rows)
    const lists = missingLists(rows)
    const add = async () => {
        setState({ isSaving: true, error: null })
        const { data, error } = await addStarterSet(projectId, caseType, rows)
        if (error) { setState({ isSaving: false, error }); return }
        onAdded(data)
    }
    return (
        <Dialog
            title="Add the fintech starter set"
            size="md"
            onClose={onClose}
            isDismissable={!state.isSaving}
            footer={(
                <>
                    <Button variant="ghost" onClick={onClose} disabled={state.isSaving}>{cases.length === 0 ? "Close" : "Cancel"}</Button>
                    {cases.length > 0 && (
                        <Button variant="primary" icon="playlist_add" isLoading={state.isSaving} onClick={add}>
                            Add {cases.length} test case{cases.length === 1 ? "" : "s"}
                        </Button>
                    )}
                </>
            )}
        >
            <div className="space-y-3 text-ui text-soft">
                <p>
                    {cases.length === 0
                        ? "This workspace already has every test case of the starter set."
                        : `Adds ${cases.length} of the ${STARTER_TEST_CASES.length} starter test cases${lists.categories.length + lists.modules.length > 0 ? `, ${lists.categories.length} categories and ${lists.modules.length} modules` : ""}, all as Draft in this workspace's Team Space.`}
                </p>
                <p>They cover sign-in, onboarding, payments, statements, cards, security and APIs, written with the ISTQB techniques, with positive, negative, edge-case and end-to-end scenarios.</p>
                <p className="text-small text-muted">Limits your product decides (such as the minimum transfer amount) are written as names in angle brackets. Fill them in from your requirements before approving a case. Cases whose titles are already here are skipped.</p>
                {state.error && <p role="alert" className="text-small text-danger">{state.error}</p>}
            </div>
        </Dialog>
    )
}

function RecentCases({ cases, caseType, peopleById, onOpen }) {
    const field = (key) => caseType.fields.find((f) => f.key === key)
    return (
        <div className="overflow-x-auto -mx-5">
            <table className="w-full text-left text-ui">
                <thead className="text-caption text-muted">
                    <tr>
                        {["ID", "Title", "Category", "Priority", "Status", "Last updated", "Assigned to"].map((h) => <th key={h} scope="col" className="px-5 py-2 font-medium whitespace-nowrap">{h}</th>)}
                    </tr>
                </thead>
                <tbody>
                    {cases.map((c) => (
                        <tr key={c.id} className="border-t border-line/60 text-soft hover:bg-raised/60">
                            <td className="px-5 py-2.5 text-caption text-muted whitespace-nowrap">{c.record_key}</td>
                            <td className="px-5 py-2.5 max-w-[280px] truncate">
                                <button type="button" className="text-white font-medium hover:underline underline-offset-2 cursor-pointer text-left" onClick={() => onOpen(c.id)}>{c.title}</button>
                            </td>
                            <td className="px-5 py-2.5 whitespace-nowrap"><FieldValue field={field("category")} value={c.fields?.category} /></td>
                            <td className="px-5 py-2.5 whitespace-nowrap"><FieldValue field={field("priority")} value={c.fields?.priority} /></td>
                            <td className="px-5 py-2.5 whitespace-nowrap"><FieldValue field={field("status")} value={c.status} /></td>
                            <td className="px-5 py-2.5 whitespace-nowrap">{valueText({ type: "datetime" }, c.updated_at ?? c.created_at)}</td>
                            <td className="px-5 py-2.5 whitespace-nowrap">{c.owner_id ? peopleById.get(c.owner_id)?.name ?? "Someone outside the workspace" : <span className="text-faint">—</span>}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    )
}

/**
 * The Test Case Management Overview (the designed dashboard): status counts,
 * the status breakdown, cases by category, ISTQB design coverage with its
 * gaps, and the most recently changed cases; Create test case and the fintech
 * starter set. Numbers from qaMetrics.js.
 */
export default function QaOverview({ projectId, definition, people, canEdit, onOpenTab }) {
    const route = useRecordRoute()
    const refs = useRecordRefs()
    const { isLoading, rows, error, reload, isCapped } = useWorkspaceRows(projectId)
    const [isAddingSet, setIsAddingSet] = useState(false)
    const [notice, setNotice] = useState(null)
    const caseType = recordTypeOf(definition, "testcase")
    const peopleById = new Map(people.map((p) => [p.id, p]))

    if (isLoading) return <div className="flex items-center justify-center py-16 text-small text-muted"><PlanetLoader className="text-[16px] mr-2" />Loading…</div>
    if (error) return <EmptyState isFramed isError icon="error" title={error} action={<Button size="sm" icon="refresh" onClick={reload}>Try again</Button>} />

    // Category names from the full list (archived ones too), not only the newest rows the Overview loads
    const summaryRows = refs.isLoaded
        ? [...rows.filter((r) => r.record_type !== "category"), ...refs.records.filter((r) => r.record_type === "category")]
        : rows
    const summary = qaSummary(definition, summaryRows)
    const createCase = () => route.openNew("testcase")
    const afterStarterSet = (result) => {
        setIsAddingSet(false)
        setNotice(`Added ${result.added} test case${result.added === 1 ? "" : "s"}${result.lists ? ` and ${result.lists} categories and modules` : ""}. They're Draft: review them against your requirements.`)
        reload()
        refs.reload()
    }
    const actions = canEdit && (
        <div className="flex flex-wrap items-center gap-2">
            <Button icon="playlist_add" onClick={() => setIsAddingSet(true)}>Fintech starter set</Button>
            <InfoTip topic="qa-starter-set" />
            <Button variant="primary" icon="add" onClick={createCase}>Create test case</Button>
        </div>
    )

    return (
        <div className="space-y-5">
            {(actions || notice) && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                    {notice ? <p role="status" className="text-small text-success">{notice}</p> : <span />}
                    {actions}
                </div>
            )}
            {isCapped && <p className="text-small text-warning">These numbers cover the newest 2,000 records only.</p>}

            {summary.total === 0 ? (
                <EmptyState
                    isFramed
                    icon="fact_check"
                    title="No test cases yet."
                    description="Write your first test case, or add the fintech starter set to begin with reviewed examples."
                    action={canEdit && <Button size="sm" variant="primary" icon="add" onClick={createCase}>Create test case</Button>}
                />
            ) : (
                <>
                    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                        <Tile icon="fact_check" value={summary.total} label="Test cases" />
                        {TILE_STATUSES.map((value) => {
                            const status = summary.byStatus.find((s) => s.value === value)
                            return <Tile key={value} icon={TILE_ICONS[value]} value={status.count} label={status.label} tone={TILE_TONES[value]} />
                        })}
                    </div>

                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
                        <Panel title="Status breakdown" help="qa-status">
                            <StatusBreakdown byStatus={summary.byStatus} total={summary.total} />
                        </Panel>
                        <Panel title="Test cases by category" action={onOpenTab && <Button size="sm" variant="ghost" trailingIcon="arrow_forward" onClick={() => onOpenTab("tpl:categories")}>Categories</Button>}>
                            <Bars rows={summary.byCategory} />
                        </Panel>
                    </div>

                    <Panel title="ISTQB design coverage" help="qa-coverage">
                        {summary.coverage.gaps.length > 0 && (
                            <p className="mb-4 text-small text-warning">Not covered yet: {summary.coverage.gaps.join(", ")}.</p>
                        )}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            <div className="min-w-0">
                                <h4 className="flex items-center gap-1 text-small font-semibold text-white mb-3">Scenario types<InfoTip topic="qa-scenario-types" size="sm" /></h4>
                                <Bars rows={summary.coverage.scenarios} isCompact isGapShown />
                            </div>
                            <div className="min-w-0">
                                <h4 className="flex items-center gap-1 text-small font-semibold text-white mb-3">Design techniques<InfoTip topic="qa-techniques" size="sm" /></h4>
                                <Bars rows={summary.coverage.techniques} isCompact isGapShown />
                                {summary.coverage.techniquesNone > 0 && <p className="mt-2 text-caption text-muted">{summary.coverage.techniquesNone} without a technique recorded</p>}
                            </div>
                            <div className="min-w-0">
                                <h4 className="flex items-center gap-1 text-small font-semibold text-white mb-3">Test types<InfoTip topic="qa-test-types" size="sm" /></h4>
                                <Bars rows={summary.coverage.testTypes} isCompact />
                            </div>
                        </div>
                    </Panel>

                    <Panel title="Recently changed" action={onOpenTab && <Button size="sm" variant="ghost" trailingIcon="arrow_forward" onClick={() => onOpenTab("tpl:test_cases")}>All test cases</Button>}>
                        <RecentCases cases={summary.recent} caseType={caseType} peopleById={peopleById} onOpen={route.open} />
                    </Panel>
                </>
            )}

            {isAddingSet && <StarterSetDialog projectId={projectId} caseType={caseType} rows={rows} onClose={() => setIsAddingSet(false)} onAdded={afterStarterSet} />}
        </div>
    )
}
