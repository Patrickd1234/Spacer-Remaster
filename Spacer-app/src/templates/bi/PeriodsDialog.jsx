import { useState } from "react"
import Select from "../../components/Select"
import { Button, Dialog, EmptyState } from "../../components/ui"
import { recordTypeOf } from "../templateEngine"
import { valueText } from "../templateFormat"
import { inputClass } from "../templateClasses"
import RecordFormPanel from "../components/RecordFormPanel"
import { useRecordRefs } from "./recordRefsContext"
import { createPeriods } from "./biData"
import { makePeriods, planPeriods, MAKE_TYPES } from "./periodMaker"

const MONTHS = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: new Date(2000, i, 1).toLocaleDateString("en-GB", { month: "long" }) }))
const dateText = (value) => valueText({ type: "date" }, value)

// The shortcut: a year of months or quarters (or the year), checked against the existing periods before saving
function MakePeriods({ projectId, periods, onMade }) {
    const [choice, setChoice] = useState({ type: "month", year: new Date().getFullYear(), startMonth: 1 })
    const [state, setState] = useState({ isSaving: false, error: null })
    const plan = planPeriods(makePeriods(choice), periods)
    const change = (key, value) => { setChoice((c) => ({ ...c, [key]: value })); setState({ isSaving: false, error: null }) }

    const save = async () => {
        setState({ isSaving: true, error: null })
        const { error } = await createPeriods(projectId, plan.toAdd)
        setState({ isSaving: false, error })
        if (!error) onMade(plan.toAdd.length)
    }

    return (
        <section aria-labelledby="make-periods" className="rounded-xl border border-line bg-canvas p-4 space-y-3">
            <div>
                <h3 id="make-periods" className="text-ui font-semibold text-white">Make periods</h3>
                <p className="text-caption text-muted mt-0.5">A year of periods in one go. Names and dates can be changed afterwards.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block text-small text-soft">Make
                    <Select className={`${inputClass(false)} mt-1.5`} value={choice.type} onChange={(e) => change("type", e.target.value)}>
                        {MAKE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </Select>
                </label>
                <label className="block text-small text-soft">Year starting in
                    <Select className={`${inputClass(false)} mt-1.5`} value={choice.startMonth} onChange={(e) => change("startMonth", Number(e.target.value))}>
                        {MONTHS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                    </Select>
                </label>
                <label className="block text-small text-soft">Of
                    <input type="number" min={2000} max={2098} className={`${inputClass(false)} mt-1.5`} value={choice.year} onChange={(e) => change("year", Number(e.target.value))} />
                </label>
            </div>
            {plan.toAdd.length + plan.skipped.length === 0 ? (
                <p className="text-caption text-danger">Pick a year between 2000 and 2098.</p>
            ) : (
                <ul className="text-caption divide-y divide-line/60 rounded-lg border border-line max-h-48 overflow-y-auto" aria-label="Periods to add">
                    {[...plan.toAdd, ...plan.skipped].map((p) => (
                        <li key={p.name + p.start_date} className="flex items-center justify-between gap-3 px-3 py-1.5">
                            <span className={p.reason ? "text-muted line-through" : "text-white"}>{p.name}</span>
                            <span className="text-muted text-right">{p.reason ?? `${dateText(p.start_date)} – ${dateText(p.end_date)}`}</span>
                        </li>
                    ))}
                </ul>
            )}
            {state.error && <p role="alert" className="text-small text-danger">{state.error}</p>}
            <div className="flex justify-end">
                <Button size="sm" variant="primary" icon="event_available" isLoading={state.isSaving} disabled={plan.toAdd.length === 0} onClick={save}>
                    {plan.toAdd.length ? `Add ${plan.toAdd.length} period${plan.toAdd.length === 1 ? "" : "s"}` : "Nothing to add"}
                </Button>
            </div>
        </section>
    )
}

/** The workspace's reporting periods: list, add, change, archive, and the Make periods shortcut */
export default function PeriodsDialog({ projectId, definition, people, currentUserId, canEdit, canManage, onClose }) {
    const refs = useRecordRefs()
    const periodType = recordTypeOf(definition, "period")
    const typeField = periodType.fields.find((f) => f.key === "period_type")
    const [panel, setPanel] = useState(null)
    const [notice, setNotice] = useState(null)
    const open = refs.periods.filter((p) => !p.archived_at).sort((a, b) => String(b.fields?.start_date).localeCompare(String(a.fields?.start_date)))

    return (
        <Dialog title="Reporting periods" description="Targets and actuals are recorded per period. Periods of one type can't overlap." onClose={onClose} size="lg" footer={<Button variant="primary" onClick={onClose}>Done</Button>}>
            <div className="space-y-4">
                {canEdit && <MakePeriods projectId={projectId} periods={refs.periods} onMade={(n) => { setNotice(`Added ${n} period${n === 1 ? "" : "s"}.`); refs.reload() }} />}
                {notice && <p role="status" className="text-small text-success">{notice}</p>}
                <div className="flex items-center justify-between">
                    <h3 className="text-ui font-semibold text-white">Periods ({open.length})</h3>
                    {canEdit && <Button size="sm" icon="add" onClick={() => setPanel({ record: null })}>Add a period</Button>}
                </div>
                {open.length === 0 ? (
                    <EmptyState icon="date_range" title="No reporting periods yet." description="Make a year of them above, or add one at a time." />
                ) : (
                    <ul className="divide-y divide-line/60 rounded-xl border border-line">
                        {open.map((p) => (
                            <li key={p.id}>
                                <button type="button" onClick={() => setPanel({ record: p })} className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-raised/60 cursor-pointer">
                                    <span className="flex-1 min-w-0 truncate text-ui text-white">{p.title}</span>
                                    <span className="text-caption text-muted w-16">{valueText(typeField, p.fields?.period_type)}</span>
                                    <span className="text-caption text-muted whitespace-nowrap">{dateText(p.fields?.start_date)} – {dateText(p.fields?.end_date)}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
            {panel && (
                <RecordFormPanel
                    key={panel.record?.id ?? "new"}
                    projectId={projectId}
                    recordType={periodType}
                    record={panel.record}
                    people={people}
                    currentUserId={currentUserId}
                    canEdit={canEdit}
                    canManage={canManage}
                    onClose={() => setPanel(null)}
                    onSaved={() => { setPanel(null); refs.reload() }}
                    onOpenRecord={() => {}}
                />
            )}
        </Dialog>
    )
}
