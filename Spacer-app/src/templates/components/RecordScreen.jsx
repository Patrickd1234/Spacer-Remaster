import { useEffect, useMemo, useState } from "react"
import PlanetLoader from "../../components/PlanetLoader"
import { Button, EmptyState } from "../../components/ui"
import { recordTypeOf } from "../templateEngine"
import { fetchRecord } from "../templatesData"
import useRecordRoute from "../useRecordRoute"
import RecordFormPage from "./RecordFormPage"
import RecordProfile from "./RecordProfile"
import LogChildPage from "./LogChildPage"
import KpiDetails from "../bi/KpiDetails"
import ReportView from "../bi/ReportView"

/**
 * The record page the address names (recordRoute.js), in place of the
 * workspace's tabs: a new record, a record's page, its edit form, or logging
 * a child record against it. Saving goes to the record's page; Back returns
 * to the tab you came from.
 */
export default function RecordScreen({ projectId, definition, people, currentUserId, canEdit, canManage, tasks, columns, onTaskCreated }) {
    const route = useRecordRoute()
    const view = route.route
    const recordId = view && view.kind !== "new" ? view.id : null
    const peopleById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people])
    const [loaded, setLoaded] = useState({ id: null, record: null, error: null })
    // Files a new record's form couldn't add: { id, text }, shown on its page
    const [notice, setNotice] = useState(null)

    useEffect(() => {
        if (!recordId) return undefined
        let active = true
        fetchRecord(recordId).then(({ data, error }) => { if (active) setLoaded({ id: recordId, record: data, error }) })
        return () => { active = false }
    }, [recordId])

    if (!view) return null
    const shared = { projectId, people, currentUserId, canEdit }
    const afterSave = (record, task, fileNotice = null) => {
        if (task) onTaskCreated(task)
        setNotice(fileNotice ? { id: record.id, text: fileNotice } : null)
        route.open(record.id, { replace: view.kind === "new" })
    }

    if (view.kind === "new") {
        const recordType = recordTypeOf(definition, view.type)
        if (!recordType?.page) return <EmptyState isFramed icon="help" title="This workspace has no such page." action={<Button size="sm" icon="arrow_back" onClick={route.close}>Back</Button>} />
        return <RecordFormPage {...shared} canManage={canManage} recordType={recordType} onDone={afterSave} onCancel={route.close} onOpenRecord={(id) => route.open(id)} />
    }

    if (loaded.id !== recordId) {
        return <div className="flex items-center justify-center py-16 text-sm text-muted"><PlanetLoader className="text-[16px] mr-2" />Loading…</div>
    }
    const record = loaded.record
    if (loaded.error || !record || record.project_id !== projectId) {
        return <EmptyState isFramed isError={Boolean(loaded.error)} icon="search_off" title={loaded.error || "This record doesn't exist, or you can't see it."} action={<Button size="sm" icon="arrow_back" onClick={route.close}>Back</Button>} />
    }
    const recordType = recordTypeOf(definition, record.record_type)
    if (!recordType) return <EmptyState isFramed isError icon="error" title="This record's type isn't in the template." />
    const replaceRecord = (next) => setLoaded({ id: next.id, record: next, error: null })

    if (view.kind === "edit") {
        return <RecordFormPage key={record.version} {...shared} canManage={canManage} recordType={recordType} record={record} onDone={(saved) => { replaceRecord(saved); route.open(saved.id, { replace: true }) }} onCancel={() => route.open(record.id, { replace: true })} />
    }
    if (view.kind === "log") {
        const childType = recordTypeOf(definition, view.type)
        if (!childType || childType.parentType !== recordType.key) return <EmptyState isFramed icon="help" title="That can't be logged here." action={<Button size="sm" icon="arrow_back" onClick={() => route.open(record.id)}>Back</Button>} />
        return (
            <LogChildPage
                {...shared}
                definition={definition}
                parent={record}
                childType={childType}
                onDone={(saved, task) => { if (task) onTaskCreated(task); route.open(record.id, { replace: true }) }}
                onCancel={() => route.open(record.id, { replace: true })}
                onViewAll={() => route.open(record.id, { replace: true })}
            />
        )
    }
    // The BI template's KPIs and saved reports have their own pages
    if (definition.key === "bi.business_performance" && (record.record_type === "kpi" || record.record_type === "report")) {
        const Page = record.record_type === "kpi" ? KpiDetails : ReportView
        return <Page {...shared} definition={definition} record={record} peopleById={peopleById} canManage={canManage} route={route} onRecordChange={replaceRecord} />
    }
    const profileNotice = notice?.id === record.id ? notice.text : null
    return (
        <>
            {profileNotice && <p role="alert" className="mb-4 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-small text-warning">{profileNotice}</p>}
            <RecordProfile
                {...shared}
                definition={definition}
                recordType={recordType}
                record={record}
                onRecordChange={replaceRecord}
                peopleById={peopleById}
                canManage={canManage}
                tasks={tasks}
                columns={columns}
                route={route}
                onTaskCreated={onTaskCreated}
            />
        </>
    )
}
