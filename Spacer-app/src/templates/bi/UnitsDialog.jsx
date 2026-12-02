import { useState } from "react"
import { Button, Dialog } from "../../components/ui"
import { recordTypeOf } from "../templateEngine"
import RecordFormPanel from "../components/RecordFormPanel"
import { useRecordRefs } from "./recordRefsContext"

/** Business units: the organization's team spaces (always there) and the workspace's own extra units */
export default function UnitsDialog({ projectId, definition, people, currentUserId, canEdit, canManage, onClose }) {
    const refs = useRecordRefs()
    const unitType = recordTypeOf(definition, "unit")
    const [panel, setPanel] = useState(null)
    const units = refs.units.filter((u) => !u.archived_at).sort((a, b) => a.title.localeCompare(b.title))
    const peopleById = new Map(people.map((p) => [p.id, p.name]))

    return (
        <Dialog title="Business units" description="A KPI belongs to one of your team spaces, or to a unit added here (a region, a product line)." onClose={onClose} size="lg" footer={<Button variant="primary" onClick={onClose}>Done</Button>}>
            <div className="space-y-5">
                <section aria-labelledby="units-teams">
                    <h3 id="units-teams" className="text-ui font-semibold text-white mb-2">Team spaces ({refs.teamSpaces.length})</h3>
                    <p className="text-caption text-muted">{refs.teamSpaces.map((t) => t.name).join(", ") || "None"}</p>
                </section>
                <section aria-labelledby="units-own">
                    <div className="flex items-center justify-between mb-2">
                        <h3 id="units-own" className="text-ui font-semibold text-white">Other business units ({units.length})</h3>
                        {canEdit && <Button size="sm" icon="add" onClick={() => setPanel({ record: null })}>Add a unit</Button>}
                    </div>
                    {units.length === 0 ? (
                        <p className="text-small text-muted">None yet. Team spaces cover most cases; add a unit when a KPI belongs to something else.</p>
                    ) : (
                        <ul className="divide-y divide-line/60 rounded-xl border border-line">
                            {units.map((u) => (
                                <li key={u.id}>
                                    <button type="button" onClick={() => setPanel({ record: u })} className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-raised/60 cursor-pointer">
                                        <span className="flex-1 min-w-0 truncate text-ui text-white">{u.title}</span>
                                        <span className="text-caption text-muted truncate">{u.owner_id ? peopleById.get(u.owner_id) ?? "" : ""}</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
            {panel && (
                <RecordFormPanel
                    key={panel.record?.id ?? "new"}
                    projectId={projectId}
                    recordType={unitType}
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
