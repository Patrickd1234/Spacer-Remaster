import { useEffect, useState } from "react"
import Select from "../../components/Select"
import { Button, EmptyState } from "../../components/ui"
import { timeAgo } from "../../activityLabels"
import { statusLabel, isOpenStatus } from "../../taskStatuses"
import { EARLIEST_DATE, LATEST_DATE } from "../../dateLimits"
import { insertTask } from "../../tasks/taskPanelData"
import { fetchRecordHistory } from "../templatesData"
import { recordChanges, followUpProblems } from "../templateRecordView"
import { rowValue, valueText } from "../templateFormat"
import { inputClass } from "../templateClasses"
import { FieldValue } from "./TemplateParts"
import { useRecordRefs } from "../bi/recordRefsContext"

const rowClass = "w-full flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-left text-ui hover:bg-raised/60 transition-colors cursor-pointer"

/** A record's child records (a customer's interactions), newest first; a row opens it */
export function ChildRecordsList({ childType, rows, isLoading, peopleById, onOpen, onAdd }) {
    const shown = childType.listFields.slice(1).map((k) => childType.fields.find((f) => f.key === k)).filter((f) => f && f.type !== "longtext").slice(0, 4)
    if (isLoading) return <p className="text-small text-muted p-4">Loading…</p>
    if (rows.length === 0) {
        return <EmptyState icon={childType.icon} title={`No ${childType.plural.toLowerCase()} yet.`} action={onAdd && <Button size="sm" variant="primary" icon="add" onClick={onAdd}>Log {childType.label.toLowerCase()}</Button>} />
    }
    return (
        <ul className="divide-y divide-line/60">
            {rows.map((row) => (
                <li key={row.id}>
                    <button type="button" className={rowClass} onClick={() => onOpen(row)}>
                        <span className="text-caption text-muted w-14">{row.record_key}</span>
                        <span className="text-white font-medium flex-1 min-w-[160px]">{row.title}</span>
                        {shown.map((f) => <span key={f.key} className="text-soft"><FieldValue field={f} value={rowValue(childType, row, f.key)} peopleById={peopleById} /></span>)}
                    </button>
                </li>
            ))}
        </ul>
    )
}

const dueClass = (task) => (task.due_date && isOpenStatus(task.status) && task.due_date < new Date().toISOString().slice(0, 10) ? "text-danger" : "text-soft")

// Adding one follow-up (or activity): its own component, so its draft exists
// only while it's open. `config` is the definition's followUps: label, and the
// work item's own fields (an activity's type and channel), kept in
// tasks.template_fields.
function AddFollowUpForm({ record, config, people, columns, currentUserId, onAdded, onCancel }) {
    const [title, setTitle] = useState("")
    const [dueDate, setDueDate] = useState("")
    const [assigneeId, setAssigneeId] = useState(record.owner_id ?? currentUserId ?? "")
    const ownFields = config?.fields ?? []
    const [extra, setExtra] = useState({})
    const [problems, setProblems] = useState({})
    const [message, setMessage] = useState(null)
    const [isSaving, setIsSaving] = useState(false)

    const add = async () => {
        const found = followUpProblems({ isOn: true, title, dueDate })
        for (const field of ownFields) {
            if (field.required && !extra[field.key]) found[field.key] = `${field.label} is required.`
        }
        setProblems(found)
        if (Object.keys(found).length > 0) return
        setIsSaving(true)
        const todo = columns.find((c) => c.base_status === "todo" && c.id)
        const { data, error } = await insertTask({
            title: title.trim(),
            project_id: record.project_id,
            organization_id: record.organization_id,
            created_by: currentUserId,
            status: "todo",
            ...(todo ? { column_id: todo.id } : {}),
            priority: "medium",
            assignee_id: assigneeId || null,
            due_date: dueDate,
            record_id: record.id,
            ...(ownFields.length ? { template_fields: Object.fromEntries(Object.entries(extra).filter(([, v]) => v)) } : {}),
        })
        setIsSaving(false)
        if (error) { setMessage(error); return }
        onAdded(data)
    }

    return (
        <div className="border-t border-line p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_160px_180px] gap-3">
                <div>
                    <label htmlFor="new-follow-up-title" className="sr-only">{config?.label ?? "Follow-up"}</label>
                    <input id="new-follow-up-title" autoFocus className={inputClass(problems.follow_up_title)} placeholder="What needs to happen?" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
                    {problems.follow_up_title && <p className="text-caption text-danger mt-1">{problems.follow_up_title}</p>}
                </div>
                <div>
                    <label htmlFor="new-follow-up-date" className="sr-only">Due date</label>
                    <input id="new-follow-up-date" type="date" min={EARLIEST_DATE} max={LATEST_DATE} className={`${inputClass(problems.follow_up_date)} [color-scheme:dark]`} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
                    {problems.follow_up_date && <p className="text-caption text-danger mt-1">{problems.follow_up_date}</p>}
                </div>
                <Select aria-label="Assignee" className={inputClass(false)} value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
                    <option value="">Unassigned</option>
                    {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
            </div>
            {ownFields.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {ownFields.map((field) => (
                        <div key={field.key}>
                            <Select aria-label={field.label} className={inputClass(problems[field.key])} value={extra[field.key] ?? ""} onChange={(e) => setExtra({ ...extra, [field.key]: e.target.value })}>
                                <option value="">{field.required ? `${field.label} (required)` : `${field.label}: none`}</option>
                                {field.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </Select>
                            {problems[field.key] && <p className="text-caption text-danger mt-1">{problems[field.key]}</p>}
                        </div>
                    ))}
                </div>
            )}
            {message && <p role="alert" className="text-small text-danger">{message}</p>}
            <div className="flex justify-end gap-2">
                <Button size="sm" onClick={onCancel}>Cancel</Button>
                <Button size="sm" variant="primary" icon="check" isLoading={isSaving} onClick={add}>Add {(config?.label ?? "follow-up").toLowerCase()}</Button>
            </div>
        </div>
    )
}

/** A record's follow-ups or activities (tasks linked to it): open first; a row opens the task; add one below */
export function FollowUpsList({ record, config = null, tasks, people, peopleById, columns, canAdd, currentUserId, onOpenTask, onTaskCreated }) {
    const ownFields = config?.fields ?? []
    const label = config?.label ?? "Follow-up"
    const plural = config?.plural ?? "Follow-ups"
    const [isAdding, setIsAdding] = useState(false)
    const sorted = [...tasks].sort((a, b) => Number(isOpenStatus(b.status)) - Number(isOpenStatus(a.status)) || String(a.due_date ?? "9").localeCompare(String(b.due_date ?? "9")))
    const columnName = (task) => columns.find((c) => c.id && c.id === task.column_id)?.name ?? statusLabel(task.status, { board: true })

    return (
        <div>
            {sorted.length === 0 && !isAdding && <EmptyState icon="event_upcoming" title={`No ${plural.toLowerCase()} yet.`} />}
            {sorted.length > 0 && (
                <ul className="divide-y divide-line/60">
                    {sorted.map((task) => (
                        <li key={task.id}>
                            <button type="button" className={rowClass} onClick={() => onOpenTask(task.id)}>
                                <span className={`flex-1 min-w-[160px] font-medium ${isOpenStatus(task.status) ? "text-white" : "text-muted line-through"}`}>{task.title}</span>
                                {ownFields.map((field) => (
                                    <span key={field.key}><FieldValue field={field} value={task.template_fields ? task.template_fields[field.key] ?? null : null} /></span>
                                ))}
                                <span className="text-soft">{columnName(task)}</span>
                                <span className={dueClass(task)}>{task.due_date ? valueText({ type: "date" }, task.due_date) : "No date"}</span>
                                <span className="text-soft">{peopleById.get(task.assignee_id)?.name ?? "Unassigned"}</span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            {canAdd && (isAdding ? (
                <AddFollowUpForm
                    record={record}
                    config={config}
                    people={people}
                    columns={columns}
                    currentUserId={currentUserId}
                    onAdded={(task) => { onTaskCreated(task); setIsAdding(false) }}
                    onCancel={() => setIsAdding(false)}
                />
            ) : (
                <div className="border-t border-line p-3">
                    <Button size="sm" variant="ghost" icon="add" onClick={() => setIsAdding(true)}>Add {label.toLowerCase()}</Button>
                </div>
            ))}
        </div>
    )
}

const ACTION_TEXT = { created: "added it", updated: "changed it", archived: "archived it", restored: "restored it" }

/** Who changed what and when, from the database's own log of the record */
export function RecordHistory({ recordId, recordType, peopleById, version }) {
    const { labels: refLabels } = useRecordRefs()
    const [state, setState] = useState({ key: null, rows: [], error: null })
    const key = `${recordId}|${version}`
    useEffect(() => {
        let active = true
        fetchRecordHistory(recordId).then(({ data, error }) => { if (active) setState({ key: `${recordId}|${version}`, rows: data, error }) })
        return () => { active = false }
    }, [recordId, version])
    if (state.key !== key) return <p className="text-small text-muted p-4">Loading…</p>
    if (state.error) return <EmptyState isError icon="error" title={state.error} />
    if (state.rows.length === 0) return <EmptyState icon="history" title="No history yet." />
    return (
        <ol className="divide-y divide-line/60">
            {state.rows.map((row) => {
                const changes = row.action === "updated" ? recordChanges(recordType, row.prior_state, row.new_state, peopleById, refLabels) : []
                return (
                    <li key={row.id} className="px-4 py-3 text-ui">
                        <p className="text-soft"><span className="text-white font-medium">{row.actor?.name ?? "Someone"}</span> {ACTION_TEXT[row.action] ?? row.action} <span className="text-muted">· {timeAgo(row.created_at)}</span></p>
                        {changes.length > 0 && (
                            <ul className="mt-1 space-y-0.5 text-small text-muted">
                                {changes.map((line) => <li key={line}>{line}</li>)}
                            </ul>
                        )}
                    </li>
                )
            })}
        </ol>
    )
}
