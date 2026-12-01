import { useEffect, useState } from "react"
import Select from "../../components/Select"
import { Button, Menu, Tabs } from "../../components/ui"
import { isOpenStatus } from "../../taskStatuses"
import { recordValues } from "../templateEngine"
import { childTypesOf, formSections, profileSummary, nextFollowUpByRecord } from "../templateRecordView"
import { valueText } from "../templateFormat"
import { inputClass } from "../templateClasses"
import { fetchChildRecords, updateRecord, archiveRecord, restoreRecord } from "../templatesData"
import { FieldValue, ToneChip } from "./TemplateParts"
import { DetailList, PageCard, RecordPageTop } from "./RecordPageParts"
import { ChildRecordsList, FollowUpsList, RecordHistory } from "./ProfileTabs"
import RecordFormPanel from "./RecordFormPanel"

function Stat({ icon, value, label }) {
    return (
        <div className="flex items-center gap-3 rounded-lg border border-line bg-canvas/40 p-3">
            <span className="material-symbols-outlined text-[18px] text-violet-300" aria-hidden="true">{icon}</span>
            <span><span className="block text-large font-semibold text-white leading-none">{value}</span><span className="text-caption text-muted">{label}</span></span>
        </div>
    )
}

/**
 * A record's own page (the customer profile design): header with its badge
 * and actions, contact strip, then Overview, its child records, Follow-ups and
 * History; on the side its status, engagement counts and the next follow-up.
 */
export default function RecordProfile({ projectId, definition, recordType, record, onRecordChange, people, peopleById, currentUserId, canEdit, canManage, tasks, columns, route, onTaskCreated }) {
    const children = childTypesOf(definition, recordType.key)
    const hasFollowUps = definition.followUps?.recordType === recordType.key
    const [tab, setTab] = useState("overview")
    const [childRows, setChildRows] = useState({ key: null, byType: {} })
    const [openChild, setOpenChild] = useState(null) // { type, record }
    const [message, setMessage] = useState(null)
    const [childReload, setChildReload] = useState(0)
    const values = recordValues(recordType, record)
    const summary = profileSummary(recordType, values)
    const followUps = tasks.filter((t) => t.record_id === record.id)
    const nextFollowUp = nextFollowUpByRecord(followUps).get(record.id) ?? null
    const statusField = recordType.fields.find((f) => f.key === recordType.statusField) ?? null
    const isArchived = Boolean(record.archived_at)
    const childKey = `${record.id}|${record.version}|${childReload}`

    useEffect(() => {
        let active = true
        Promise.all(children.map((t) => fetchChildRecords(projectId, record.id, t.key).then(({ data }) => [t.key, data])))
            .then((pairs) => { if (active) setChildRows({ key: `${record.id}|${record.version}|${childReload}`, byType: Object.fromEntries(pairs) }) })
        return () => { active = false }
    // children come from the definition, which doesn't change for a workspace
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [projectId, record.id, record.version, childReload])
    const isChildLoading = childRows.key !== childKey
    const rowsOf = (typeKey) => childRows.byType[typeKey] ?? []

    const save = async (change) => {
        setMessage(null)
        const { data, error } = await change()
        if (error) { setMessage(error); return }
        onRecordChange(data)
    }
    const changeStatus = (status) => save(() => updateRecord(record, { status: status || null }))

    const sections = formSections(recordType)
    const overviewItems = (section) => section.fields
        .filter((f) => f.key !== recordType.titleField && f.type !== "longtext")
        .map((f) => ({ key: f.key, label: f.label, value: <FieldValue field={f} value={values[f.key]} peopleById={peopleById} />, isWide: f.type === "tags" }))
    const longTexts = recordType.fields.filter((f) => f.type === "longtext" && values[f.key])

    const menuItems = [
        ...(canManage ? [isArchived
            ? { label: "Restore", icon: "unarchive", onClick: () => save(() => restoreRecord(record)) }
            : { label: "Archive", icon: "archive", onClick: () => save(() => archiveRecord(record)) }] : []),
    ]
    const tabs = [
        { id: "overview", label: "Overview", icon: "dashboard" },
        ...children.map((t) => ({ id: `child:${t.key}`, label: `${t.plural}${isChildLoading ? "" : ` (${rowsOf(t.key).length})`}`, icon: t.icon })),
        ...(hasFollowUps ? [{ id: "follow_ups", label: `${definition.followUps.plural} (${followUps.length})`, icon: "event_upcoming" }] : []),
        { id: "history", label: "History", icon: "history" },
    ]

    return (
        <div className="space-y-5 pb-4">
            <RecordPageTop
                avatarName={record.title}
                title={record.title}
                description={summary.subtitle || recordType.label}
                meta={(
                    <>
                        {summary.badgeField && values[summary.badgeField.key] && <FieldValue field={summary.badgeField} value={values[summary.badgeField.key]} />}
                        {isArchived && <ToneChip tone="muted">Archived</ToneChip>}
                        <span className="text-caption text-muted">{record.record_key}</span>
                    </>
                )}
                onBack={route.close}
                backLabel={`Back to ${recordType.plural.toLowerCase()}`}
                actions={(
                    <>
                        {canEdit && !isArchived && <Button icon="edit" onClick={() => route.edit(record.id)}>Edit</Button>}
                        {canEdit && !isArchived && children.map((t) => (
                            <Button key={t.key} icon={t.icon} onClick={() => route.log(record.id, t.key)}>Log {t.label}</Button>
                        ))}
                        {menuItems.length > 0 && <Menu items={menuItems} label="More actions" />}
                    </>
                )}
            />

            {summary.contacts.length > 0 && (
                <div className="flex flex-wrap gap-x-8 gap-y-2 rounded-xl border border-line bg-panel px-5 py-3 text-ui text-soft">
                    {summary.contacts.map(({ field, value }) => (
                        <span key={field.key} className="flex items-center gap-2 min-w-0">
                            <span className="sr-only">{field.label}:</span>
                            <span className="material-symbols-outlined text-[18px] text-muted" aria-hidden="true">{field.type === "email" ? "mail" : field.type === "phone" ? "call" : "info"}</span>
                            <FieldValue field={field} value={value} />
                        </span>
                    ))}
                </div>
            )}
            {message && <p role="alert" className="text-small text-danger">{message}</p>}
            {isArchived && <p className="text-small text-warning">This {recordType.label.toLowerCase()} is archived and read-only{canManage ? "; restore it from More actions to change it." : "."}</p>}

            <Tabs label={`${recordType.label} sections`} value={tab} onChange={setTab} items={tabs} />

            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-4 items-start">
                <div className="space-y-4 min-w-0">
                    {tab === "overview" && (
                        <>
                            {sections.filter((s) => overviewItems(s).length > 0).map((s) => (
                                <PageCard key={s.key} icon={s.icon} title={s.label}><DetailList items={overviewItems(s)} /></PageCard>
                            ))}
                            {longTexts.map((f) => (
                                <PageCard key={f.key} icon="notes" title={f.label}><p className="text-ui text-soft whitespace-pre-line">{values[f.key]}</p></PageCard>
                            ))}
                        </>
                    )}
                    {children.map((t) => tab === `child:${t.key}` && (
                        <PageCard key={t.key} className="!p-0 overflow-hidden">
                            <ChildRecordsList
                                childType={t}
                                rows={rowsOf(t.key)}
                                isLoading={isChildLoading}
                                peopleById={peopleById}
                                onOpen={(row) => setOpenChild({ type: t, record: row })}
                                onAdd={canEdit && !isArchived ? () => route.log(record.id, t.key) : null}
                            />
                        </PageCard>
                    ))}
                    {tab === "follow_ups" && (
                        <PageCard className="!p-0 overflow-hidden">
                            <FollowUpsList record={record} tasks={followUps} people={people} peopleById={peopleById} columns={columns}
                                canAdd={canEdit && !isArchived} currentUserId={currentUserId} onOpenTask={route.openTask} onTaskCreated={onTaskCreated} />
                        </PageCard>
                    )}
                    {tab === "history" && (
                        <PageCard className="!p-0 overflow-hidden">
                            <RecordHistory recordId={record.id} recordType={recordType} peopleById={peopleById} version={record.version} />
                        </PageCard>
                    )}
                </div>

                <aside className="space-y-4">
                    {statusField && (
                        <PageCard icon="track_changes" title={`${recordType.label} Status`}>
                            <Select aria-label={statusField.label} disabled={!canEdit || isArchived} className={inputClass(false)} value={values[statusField.key] ?? ""} onChange={(e) => changeStatus(e.target.value)}>
                                {!statusField.required && <option value="">Not set</option>}
                                {statusField.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </Select>
                        </PageCard>
                    )}
                    <PageCard icon="monitoring" title="Engagement Summary">
                        <div className="grid grid-cols-2 gap-2">
                            {children.map((t) => <Stat key={t.key} icon={t.icon} value={isChildLoading ? "…" : rowsOf(t.key).length} label={t.plural} />)}
                            {hasFollowUps && <Stat icon="event_upcoming" value={followUps.filter((f) => isOpenStatus(f.status)).length} label={`Open ${definition.followUps.plural.toLowerCase()}`} />}
                        </div>
                    </PageCard>
                    {hasFollowUps && (
                        <PageCard icon="event" title={`Next ${definition.followUps.label}`}>
                            {nextFollowUp ? (
                                <div className="space-y-3">
                                    <p className="text-ui text-white">{valueText({ type: "date" }, nextFollowUp.due_date)}</p>
                                    <p className="text-small text-soft">{nextFollowUp.title}</p>
                                    <Button size="sm" variant="primary" icon="edit_calendar" className="w-full" onClick={() => route.openTask(nextFollowUp.id)}>Update {definition.followUps.label.toLowerCase()}</Button>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    <p className="text-small text-muted">Nothing planned.</p>
                                    {canEdit && !isArchived && <Button size="sm" icon="add" onClick={() => setTab("follow_ups")}>Plan one</Button>}
                                </div>
                            )}
                        </PageCard>
                    )}
                </aside>
            </div>

            {openChild && (
                <RecordFormPanel
                    projectId={projectId}
                    recordType={openChild.type}
                    parentType={recordType}
                    parentChoices={[{ id: record.id, title: record.title, record_key: record.record_key }]}
                    record={openChild.record}
                    people={people}
                    currentUserId={currentUserId}
                    canEdit={canEdit}
                    canManage={canManage}
                    onClose={() => setOpenChild(null)}
                    onSaved={() => { setOpenChild(null); setChildReload((n) => n + 1) }}
                />
            )}
        </div>
    )
}
