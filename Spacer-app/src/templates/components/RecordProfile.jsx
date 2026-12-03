import { useEffect, useState } from "react"
import Select from "../../components/Select"
import { Button, Menu, Tabs } from "../../components/ui"
import { isOpenStatus } from "../../taskStatuses"
import { recordValues } from "../templateEngine"
import { childTypesOf, filesViewText, formSections, managerOnlyOptions, profileSummary, nextFollowUpByRecord } from "../templateRecordView"
import { valueText, nounText } from "../templateFormat"
import { inputClass } from "../templateClasses"
import { fetchChildRecordsOfTypes, updateRecord, archiveRecord, restoreRecord } from "../templatesData"
import { FieldValue, ToneChip } from "./TemplateParts"
import { DetailList, PageCard, RecordPageTop } from "./RecordPageParts"
import { ChildRecordsList, FollowUpsList, RecordHistory } from "./ProfileTabs"
import RecordFormPanel from "./RecordFormPanel"
import { CampaignBudgetView, CampaignPerformanceView } from "./CampaignViews"
import { budgetSummary } from "../campaignMetrics"
import CampaignFilesView from "./CampaignFilesView"
import useSignedUrls from "../useSignedUrls"
import { StepsTable } from "./StepsField"

// The summary strip's items; a start and end date pair reads as one Timeline
function stripItems(strip, peopleById) {
    const dates = strip.filter((s) => s.field.type === "date")
    const items = []
    for (const { field, value } of strip) {
        if (field.type === "date" && dates.length === 2) {
            if (field.key !== dates[0].field.key) continue
            const [from, to] = dates.map((d) => valueText(d.field, d.value))
            items.push({ key: "timeline", label: "Timeline", value: `${from} – ${to}` })
            continue
        }
        const label = field.label.replace(/^Campaign /, "")
        items.push({ key: field.key, label: label.charAt(0).toUpperCase() + label.slice(1), value: <FieldValue field={field} value={value} peopleById={peopleById} /> })
    }
    return items
}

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
 * A type's `profileTabs` replace those tabs (a campaign: Overview,
 * Activities, Budget, Performance, History).
 */
export default function RecordProfile({ projectId, definition, recordType, record, onRecordChange, people, peopleById, currentUserId, canEdit, canManage, tasks, columns, route, onTaskCreated }) {
    const children = childTypesOf(definition, recordType.key)
    const hasFollowUps = definition.followUps?.recordType === recordType.key
    const workItems = hasFollowUps ? definition.followUps : null
    const workLabel = workItems?.label ?? "Follow-up"
    const workPlural = workItems?.plural ?? "Follow-ups"
    // Children added on this page in the side sheet (expenses) have no Log page of their own
    const loggable = children.filter((t) => !t.addInPanel)
    const [tab, setTab] = useState("overview")
    const [childRows, setChildRows] = useState({ key: null, byType: {} })
    const [openChild, setOpenChild] = useState(null) // { type, record }; record null adds one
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
        // Every child type in one request
        fetchChildRecordsOfTypes(projectId, record.id, children.map((t) => t.key))
            .then(({ data }) => { if (active) setChildRows({ key: `${record.id}|${record.version}|${childReload}`, byType: data }) })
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
        .filter((f) => f.key !== recordType.titleField && f.type !== "longtext" && f.type !== "image" && f.type !== "steps")
        .map((f) => ({ key: f.key, label: f.label, value: <FieldValue field={f} value={values[f.key]} peopleById={peopleById} />, isWide: f.type === "tags" }))
    const longTexts = recordType.fields.filter((f) => f.type === "longtext" && values[f.key])
    // A test case shows its steps under its details
    const stepsFields = recordType.fields.filter((f) => f.type === "steps")
    // Long texts of a section marked profileAside (a test case's conditions) sit
    // beside the details; the first section's (a description) come before the steps
    const asideSections = sections.filter((s) => s.profileAside)
    const sectionOf = (f) => f.section ?? "details"
    const mainTexts = longTexts.filter((f) => !asideSections.some((s) => s.key === sectionOf(f)))
    const leadTexts = stepsFields.length ? mainTexts.filter((f) => sectionOf(f) === sections[0]?.key) : []
    // With steps, the first section's card comes first, then its texts and the steps, then the rest
    const detailCards = sections.filter((s) => overviewItems(s).length > 0)
    const detailCard = (s) => <PageCard key={s.key} icon={s.icon} title={s.label}><DetailList items={overviewItems(s)} /></PageCard>
    const textCard = (f) => <PageCard key={f.key} icon="notes" title={f.label}><p className="text-ui text-soft whitespace-pre-line">{values[f.key]}</p></PageCard>
    const hasEngagement = children.length > 0 || hasFollowUps

    const menuItems = [
        ...(canManage ? [isArchived
            ? { label: "Restore", icon: "unarchive", onClick: () => save(() => restoreRecord(record)) }
            : { label: "Archive", icon: "archive", onClick: () => save(() => archiveRecord(record)) }] : []),
    ]
    const workItemsTab = { id: "follow_ups", label: `${workPlural} (${followUps.length})`, icon: recordType.profileTabs ? "view_kanban" : "event_upcoming" }
    const tabs = recordType.profileTabs
        ? recordType.profileTabs.flatMap((t) => {
            if (t.kind === "overview") return [{ id: "overview", label: "Overview", icon: "dashboard" }]
            if (t.kind === "workItems") return hasFollowUps ? [workItemsTab] : []
            if (t.kind === "history") return [{ id: "history", label: "History", icon: "history" }]
            return [{ id: `view:${t.kind}`, label: t.label, icon: t.icon }]
        })
        : [
            { id: "overview", label: "Overview", icon: "dashboard" },
            ...children.map((t) => ({ id: `child:${t.key}`, label: `${t.plural}${isChildLoading ? "" : ` (${rowsOf(t.key).length})`}`, icon: t.icon })),
            ...(hasFollowUps ? [workItemsTab] : []),
            { id: "history", label: "History", icon: "history" },
        ]
    const profileView = (kind) => (recordType.profileTabs ?? []).find((t) => t.kind === kind) ?? null
    const childTypeOf = (key) => children.find((t) => t.key === key) ?? null
    const canAddChild = canEdit && !isArchived
    const addChild = (type) => setOpenChild({ type, record: null })
    const budgetView = profileView("budget")
    const performanceView = profileView("performance")
    const expenseType = budgetView ? childTypeOf(budgetView.childType) : null
    const performanceType = performanceView ? childTypeOf(performanceView.childType) : null
    const spent = expenseType ? budgetSummary(values.total_budget, rowsOf(expenseType.key)).spent : 0
    const imagePath = recordType.imageField ? values[recordType.imageField] : ""
    const imageUrls = useSignedUrls(imagePath ? [imagePath] : [])

    return (
        <div className="space-y-5 pb-4">
            <RecordPageTop
                avatarName={recordType.summaryFields ? null : record.title}
                icon={recordType.icon}
                imageUrl={imagePath ? imageUrls.get(imagePath) ?? null : null}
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
                backLabel={`Back to ${nounText(recordType.plural)}`}
                actions={(
                    <>
                        {canEdit && !isArchived && <Button icon="edit" onClick={() => route.edit(record.id)}>Edit</Button>}
                        {canEdit && !isArchived && loggable.map((t) => (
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
            {summary.strip.length > 0 && (
                <dl className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3 rounded-xl border border-line bg-panel px-5 py-3">
                    {stripItems(summary.strip, peopleById).map((item) => (
                        <div key={item.key} className="min-w-0">
                            <dt className="text-caption text-muted">{item.label}</dt>
                            <dd className="text-ui text-white mt-0.5 min-w-0">{item.value}</dd>
                        </div>
                    ))}
                </dl>
            )}
            {message && <p role="alert" className="text-small text-danger">{message}</p>}
            {isArchived && <p className="text-small text-warning">This {nounText(recordType.label)} is archived and read-only{canManage ? "; restore it from More actions to change it." : "."}</p>}

            <Tabs label={`${recordType.label} sections`} value={tab} onChange={setTab} items={tabs} />

            <div className={`grid grid-cols-1 gap-4 items-start ${tab === "overview" ? "lg:grid-cols-[minmax(0,1fr)_320px]" : ""}`}>
                <div className="space-y-4 min-w-0">
                    {tab === "overview" && (
                        <>
                            {detailCards.slice(0, 1).map(detailCard)}
                            {leadTexts.map(textCard)}
                            {stepsFields.map((f) => (
                                <PageCard key={f.key} icon="format_list_numbered" title={`${f.label} (${(values[f.key] ?? []).length})`}><StepsTable steps={values[f.key]} /></PageCard>
                            ))}
                            {detailCards.slice(1).map(detailCard)}
                            {mainTexts.filter((f) => !leadTexts.includes(f)).map(textCard)}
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
                    {tab === "view:budget" && expenseType && (
                        <CampaignBudgetView campaign={record} values={values} expenseType={expenseType} expenses={rowsOf(expenseType.key)}
                            peopleById={peopleById} canAdd={canAddChild} onAdd={() => addChild(expenseType)}
                            onOpen={(row) => setOpenChild({ type: expenseType, record: row })} />
                    )}
                    {tab === "view:performance" && performanceType && (
                        <CampaignPerformanceView values={values} performanceType={performanceType} records={rowsOf(performanceType.key)}
                            spent={spent} peopleById={peopleById} canAdd={canAddChild} onAdd={() => addChild(performanceType)}
                            onOpen={(row) => setOpenChild({ type: performanceType, record: row })} />
                    )}
                    {tab === "view:files" && <CampaignFilesView record={record} canEdit={canEdit && !isArchived} peopleById={peopleById} {...filesViewText(recordType)} />}
                    {tab === "follow_ups" && (
                        <PageCard className="!p-0 overflow-hidden">
                            <FollowUpsList record={record} config={workItems} tasks={followUps} people={people} peopleById={peopleById} columns={columns}
                                canAdd={canEdit && !isArchived} currentUserId={currentUserId} onOpenTask={route.openTask} onTaskCreated={onTaskCreated} />
                        </PageCard>
                    )}
                    {tab === "history" && (
                        <PageCard className="!p-0 overflow-hidden">
                            <RecordHistory recordId={record.id} recordType={recordType} peopleById={peopleById} version={record.version} />
                        </PageCard>
                    )}
                </div>

                {tab === "overview" && <aside className="space-y-4">
                    {statusField && (
                        <PageCard icon="track_changes" title={`${recordType.label} Status`}>
                            <Select aria-label={statusField.label} disabled={!canEdit || isArchived} className={inputClass(false)} value={values[statusField.key] ?? ""} onChange={(e) => changeStatus(e.target.value)}>
                                {!statusField.required && <option value="">Not set</option>}
                                {statusField.options.map((o) => {
                                    const isLocked = managerOnlyOptions(recordType, statusField, canManage).has(o.value) && o.value !== record.status
                                    return <option key={o.value} value={o.value} disabled={isLocked}>{isLocked ? `${o.label} (managers only)` : o.label}</option>
                                })}
                            </Select>
                        </PageCard>
                    )}
                    {asideSections.map((s) => {
                        const texts = longTexts.filter((f) => sectionOf(f) === s.key)
                        return texts.length > 0 && (
                            <PageCard key={s.key} icon={s.icon} title={s.label}>
                                <div className="space-y-3">
                                    {texts.map((f) => (
                                        <div key={f.key}>
                                            <h4 className="text-small font-semibold text-white">{f.label}</h4>
                                            <p className="mt-1 text-small text-soft whitespace-pre-line">{values[f.key]}</p>
                                        </div>
                                    ))}
                                </div>
                            </PageCard>
                        )
                    })}
                    {hasEngagement && <PageCard icon="monitoring" title="Engagement Summary">
                        <div className="grid grid-cols-2 gap-2">
                            {children.map((t) => <Stat key={t.key} icon={t.icon} value={isChildLoading ? "…" : rowsOf(t.key).length} label={t.plural} />)}
                            {hasFollowUps && <Stat icon="event_upcoming" value={followUps.filter((f) => isOpenStatus(f.status)).length} label={`Open ${workPlural.toLowerCase()}`} />}
                        </div>
                    </PageCard>}
                    {hasFollowUps && (
                        <PageCard icon="event" title={`Next ${workLabel}`}>
                            {nextFollowUp ? (
                                <div className="space-y-3">
                                    <p className="text-ui text-white">{valueText({ type: "date" }, nextFollowUp.due_date)}</p>
                                    <p className="text-small text-soft">{nextFollowUp.title}</p>
                                    <Button size="sm" variant="primary" icon="edit_calendar" className="w-full" onClick={() => route.openTask(nextFollowUp.id)}>Update {workLabel.toLowerCase()}</Button>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    <p className="text-small text-muted">Nothing planned.</p>
                                    {canEdit && !isArchived && <Button size="sm" icon="add" onClick={() => setTab("follow_ups")}>Plan one</Button>}
                                </div>
                            )}
                        </PageCard>
                    )}
                </aside>}
            </div>

            {openChild && (
                <RecordFormPanel
                    projectId={projectId}
                    recordType={openChild.type}
                    parentType={recordType}
                    parentChoices={[{ id: record.id, title: record.title, record_key: record.record_key }]}
                    fixedParentId={record.id}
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
