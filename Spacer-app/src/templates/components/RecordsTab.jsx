import { useEffect, useMemo, useState } from "react"
import PlanetLoader from "../../components/PlanetLoader"
import Select from "../../components/Select"
import { Button, Chip, EmptyState } from "../../components/ui"
import { recordTypeOf } from "../templateEngine"
import { PAGE_SIZE } from "../recordQuery"
import { rowValue, valueText } from "../templateFormat"
import { childTypesOf, lastInteractionByParent, nextFollowUpByRecord, recordsToCsv } from "../templateRecordView"
import { fetchRecords, fetchRecordChoices, fetchRecord, fetchChildDates, fetchRecordsForExport, fetchLinkedCounts } from "../templatesData"
import useRecordRoute from "../useRecordRoute"
import useSignedUrls from "../useSignedUrls"
import { FieldValue } from "./TemplateParts"
import RecordFormPanel from "./RecordFormPanel"
import { downloadCsv } from "../downloadCsv"
import { referencedRecordTypes, useRecordRefs } from "../bi/recordRefsContext"

const SEARCH_DELAY_MS = 250
const filterClass = "h-8 rounded-lg border border-line bg-panel px-2.5 text-small text-soft"

function useDebounced(value, delay) {
    const [debounced, setDebounced] = useState(value)
    useEffect(() => {
        const timer = setTimeout(() => setDebounced(value), delay)
        return () => clearTimeout(timer)
    }, [value, delay])
    return debounced
}

const ariaSort = (sort, key) => (sort?.key === key ? (sort.ascending ? "ascending" : "descending") : "none")
const dateText = (value) => (value ? valueText({ type: "date" }, String(value).slice(0, 10)) : "—")

/**
 * One record type as a table (the template's Customers or Interactions tab):
 * search, filters and sorting run in the database over every record; 25 per
 * page. A row opens the record's own page when its type has one (customers),
 * else the side sheet; Add does the same. Customers also show their last
 * interaction and next follow-up, worked out, never stored.
 */
export default function RecordsTab({ projectId, definition, recordTypeKey, people, currentUserId, canEdit, canManage, tasks = [], onTaskCreated }) {
    const route = useRecordRoute()
    const recordType = recordTypeOf(definition, recordTypeKey)
    const parentType = recordType?.parentType ? recordTypeOf(definition, recordType.parentType) : null
    const peopleById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people])
    const refs = useRecordRefs()
    const [search, setSearch] = useState("")
    const [filters, setFilters] = useState({})
    const [sort, setSort] = useState(null)
    const [page, setPage] = useState(0)
    const [showArchived, setShowArchived] = useState(false)
    const [loadedList, setList] = useState({ key: null, rows: [], total: 0, error: null })
    const [parentChoices, setParentChoices] = useState([])
    const [panel, setPanel] = useState(null) // { record } — record null adds one
    const [reloadKey, setReloadKey] = useState(0)
    const debouncedSearch = useDebounced(search, SEARCH_DELAY_MS)
    const [childDates, setChildDates] = useState({ key: null, last: new Map() })
    const [exportState, setExportState] = useState({ isExporting: false, message: null })
    const derived = recordType?.derivedColumns ?? []
    // A type with a picture field (a campaign's cover) shows it beside the name
    const imageKey = recordType ? recordType.imageField ?? null : null
    const thumbnails = useSignedUrls(imageKey ? loadedList.rows.map((r) => r.fields?.[imageKey]) : [])
    const childType = recordType ? childTypesOf(definition, recordType.key)[0] ?? null : null

    // The rows on screen stay until the next answer arrives; isLoading meanwhile
    const requestKey = JSON.stringify([projectId, recordTypeKey, debouncedSearch, filters, sort, page, showArchived, reloadKey])
    const list = { ...loadedList, isLoading: loadedList.key !== requestKey }
    useEffect(() => {
        if (!recordType) return undefined
        let active = true
        const key = JSON.stringify([projectId, recordTypeKey, debouncedSearch, filters, sort, page, showArchived, reloadKey])
        fetchRecords(projectId, recordType, { search: debouncedSearch, filters, sort, page, showArchived }).then(({ data, error }) => {
            if (active) setList({ key, rows: data.rows, total: data.total, error })
        })
        return () => { active = false }
    // recordType comes from the definition, which doesn't change for a workspace
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [projectId, recordTypeKey, debouncedSearch, filters, sort, page, showArchived, reloadKey])

    // When each customer on this page last had an interaction
    const rowIds = loadedList.rows.map((r) => r.id).join(",")
    useEffect(() => {
        if (!derived.includes("last_interaction") || !childType || !rowIds) return undefined
        let active = true
        fetchChildDates(projectId, childType.key, rowIds.split(",")).then(({ data }) => {
            if (active) setChildDates({ key: rowIds, last: lastInteractionByParent(data) })
        })
        return () => { active = false }
    // derived and childType come from the definition, which doesn't change
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [projectId, rowIds])

    // Counts of the records that point at the rows on this page (a category's test cases)
    const countColumns = recordType?.countColumns ?? []
    const [linkedCounts, setLinkedCounts] = useState({ key: null, byColumn: {} })
    useEffect(() => {
        if (countColumns.length === 0 || !rowIds) return undefined
        let active = true
        Promise.all(countColumns.map((c) => fetchLinkedCounts(projectId, c.recordType, c.field, rowIds.split(",")).then(({ data }) => [c.key, data])))
            .then((pairs) => { if (active) setLinkedCounts({ key: rowIds, byColumn: Object.fromEntries(pairs) }) })
        return () => { active = false }
    // countColumns come from the definition, which doesn't change
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [projectId, rowIds])

    useEffect(() => {
        if (!parentType) return undefined
        let active = true
        fetchRecordChoices(projectId, parentType.key).then(({ data }) => { if (active) setParentChoices(data) })
        return () => { active = false }
    }, [projectId, parentType, reloadKey])

    // The record the duplicate warning points at
    const openRecord = async (recordId) => {
        const { data } = await fetchRecord(recordId)
        if (data) setPanel({ record: data })
    }

    if (!recordType) return <EmptyState isFramed isError icon="error" title="This tab's records aren't in the template." />

    const fields = recordType.listFields.map((key) => recordType.fields.find((f) => f.key === key)).filter(Boolean)
    const filterFields = (recordType.filterFields ?? []).map((key) => recordType.fields.find((f) => f.key === key)).filter(Boolean)
    const parentTitles = new Map(parentChoices.map((c) => [c.id, c.title]))
    const isFiltered = Boolean(debouncedSearch.trim()) || Object.values(filters).some(Boolean)
    const lastPage = Math.max(0, Math.ceil(list.total / PAGE_SIZE) - 1)
    const changeFilter = (key, value) => { setFilters((f) => ({ ...f, [key]: value })); setPage(0) }
    const clearFilters = () => { setSearch(""); setFilters({}); setPage(0) }
    const toggleSort = (key) => {
        setSort((s) => (s?.key === key ? (s.ascending ? { key, ascending: false } : null) : { key, ascending: true }))
        setPage(0)
    }
    const afterSave = (record, task) => {
        if (task) onTaskCreated?.(task)
        setPanel(null)
        setReloadKey((k) => k + 1)
        // A new category or module is then offered by the pickers that point at it
        if (referencedRecordTypes(definition).includes(recordType.key)) refs.reload()
    }
    // Options of a filter: people, the records a record field points at, or the choices
    const filterOptions = (field) => {
        if (field.type === "user") return people.map((p) => ({ value: p.id, label: p.name }))
        if (field.type === "record" || field.type === "businessUnit") return refs.optionsFor(field)
        return field.options
    }
    const canAdd = canEdit && !showArchived && (!parentType || parentChoices.length > 0)
    const hasPage = Boolean(recordType.page)
    const openRow = (row) => (hasPage ? route.open(row.id) : setPanel({ record: row }))
    const addRecord = () => (hasPage ? route.openNew(recordType.key) : setPanel({ record: null }))
    const nextFollowUps = nextFollowUpByRecord(tasks)
    const lastInteractions = childDates.key === rowIds ? childDates.last : new Map()
    const counts = linkedCounts.key === rowIds ? linkedCounts.byColumn : {}
    const derivedColumns = [
        // How many open records point at each row (a category's test cases)
        ...countColumns.map((c) => ({ key: c.key, label: c.label, valueOf: (row) => (counts[c.key] ? counts[c.key].get(row.id) ?? 0 : "…") })),
        ...(derived.includes("last_interaction") && childType ? [{ key: "last_interaction", label: `Last ${childType.label.toLowerCase()}`, valueOf: (row) => dateText(lastInteractions.get(row.id)) }] : []),
        ...(derived.includes("next_follow_up") ? [{ key: "next_follow_up", label: `Next ${(definition.followUps?.label ?? "follow-up").toLowerCase()}`, valueOf: (row) => dateText(nextFollowUps.get(row.id)?.due_date) }] : []),
        ...(derived.includes("last_updated") ? [{ key: "last_updated", label: "Last updated", valueOf: (row) => (row.updated_at ? valueText({ type: "datetime" }, row.updated_at) : "—") }] : []),
    ]
    const exportCsv = async () => {
        setExportState({ isExporting: true, message: null })
        const { data, error, isCapped } = await fetchRecordsForExport(projectId, recordType, { search: debouncedSearch, filters, sort, showArchived })
        if (error) { setExportState({ isExporting: false, message: error }); return }
        const extra = derivedColumns.filter((c) => c.key === "next_follow_up")
        downloadCsv(`${recordType.plural.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`, recordsToCsv(recordType, data, peopleById, extra, refs.labels))
        setExportState({ isExporting: false, message: isCapped ? "Exported the first 5,000; narrow the filters to export the rest." : null })
    }

    return (
        <section aria-label={recordType.plural} className="rounded-xl border border-line bg-panel">
            <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-b border-line">
                <label className="relative flex-1 min-w-[200px] max-w-sm">
                    <span className="sr-only">Search {recordType.plural.toLowerCase()}</span>
                    <span className="material-symbols-outlined text-[18px] text-muted absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true">search</span>
                    <input
                        type="search"
                        value={search}
                        onChange={(e) => { setSearch(e.target.value); setPage(0) }}
                        placeholder={`Search ${recordType.plural.toLowerCase()}…`}
                        className="w-full h-8 pl-8 pr-3 rounded-lg border border-line bg-canvas text-small text-white placeholder:text-muted/70 focus:outline-none focus:border-accent-ink/50"
                    />
                </label>
                {filterFields.map((field) => (
                    <Select key={field.key} aria-label={field.label} className={filterClass} value={filters[field.key] ?? ""} onChange={(e) => changeFilter(field.key, e.target.value)}>
                        <option value="">{field.label}: all</option>
                        {filterOptions(field).map((o) => (
                            <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                    </Select>
                ))}
                {canManage && <Chip isActive={showArchived} onClick={() => { setShowArchived((v) => !v); setPage(0) }} icon="archive">Archived</Chip>}
                {isFiltered && <Button size="sm" variant="ghost" onClick={clearFilters}>Clear</Button>}
                <Button size="sm" variant="ghost" icon="download" isLoading={exportState.isExporting} disabled={list.total === 0} onClick={exportCsv}>Export</Button>
                <span className="flex-1" />
                {canEdit && (
                    <Button size="sm" variant="primary" icon="add" disabled={!canAdd} title={!canAdd && parentType ? `Add a ${parentType.label.toLowerCase()} first` : undefined} onClick={addRecord}>
                        Add {recordType.label.toLowerCase()}
                    </Button>
                )}
            </div>

            {exportState.message && <p role="status" className="px-4 pt-3 text-small text-warning">{exportState.message}</p>}
            {list.error ? (
                <EmptyState isError icon="error" title={list.error} action={<Button size="sm" icon="refresh" onClick={() => setReloadKey((k) => k + 1)}>Try again</Button>} />
            ) : !list.isLoading && list.rows.length === 0 ? (
                isFiltered
                    ? <EmptyState icon="search_off" title={`No ${recordType.plural.toLowerCase()} match.`} action={<Button size="sm" onClick={clearFilters}>Clear filters</Button>} />
                    : <EmptyState
                        icon={recordType.icon}
                        title={showArchived ? `No archived ${recordType.plural.toLowerCase()}.` : `No ${recordType.plural.toLowerCase()} yet.`}
                        description={!showArchived && parentType && parentChoices.length === 0 ? `Add a ${parentType.label.toLowerCase()} first; each ${recordType.label.toLowerCase()} belongs to one.` : null}
                        action={canAdd && <Button size="sm" variant="primary" icon="add" onClick={addRecord}>Add {recordType.label.toLowerCase()}</Button>}
                    />
            ) : (
                <div className="overflow-x-auto relative" aria-busy={list.isLoading}>
                    <table className="w-full text-left text-ui">
                        <thead className="text-caption text-muted">
                            <tr>
                                <th scope="col" className="px-4 py-2 font-medium w-24">Key</th>
                                {fields.map((f) => (
                                    <th key={f.key} scope="col" aria-sort={ariaSort(sort, f.key)} className="px-4 py-2 font-medium whitespace-nowrap">
                                        <button type="button" className="inline-flex items-center gap-1 hover:text-white cursor-pointer" onClick={() => toggleSort(f.key)}>
                                            {f.label}
                                            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                                                {sort?.key === f.key ? (sort.ascending ? "arrow_upward" : "arrow_downward") : "unfold_more"}
                                            </span>
                                        </button>
                                    </th>
                                ))}
                                {parentType && <th scope="col" className="px-4 py-2 font-medium whitespace-nowrap">{parentType.label}</th>}
                                {derivedColumns.map((c) => <th key={c.key} scope="col" className="px-4 py-2 font-medium whitespace-nowrap">{c.label}</th>)}
                            </tr>
                        </thead>
                        <tbody>
                            {list.rows.map((row) => (
                                <tr key={row.id} className="border-t border-line/60 text-soft hover:bg-raised/60">
                                    <td className="px-4 py-2.5 text-caption text-muted whitespace-nowrap">{row.record_key}</td>
                                    {fields.map((f, i) => (
                                        <td key={f.key} className="px-4 py-2.5 whitespace-nowrap max-w-[280px] truncate">
                                            {i === 0
                                                ? (
                                                    <button type="button" className="inline-flex items-center gap-2.5 text-white font-medium hover:underline underline-offset-2 cursor-pointer text-left" onClick={() => openRow(row)}>
                                                        {imageKey && (thumbnails.get(row.fields?.[imageKey])
                                                            ? <img src={thumbnails.get(row.fields[imageKey])} alt="" className="w-9 h-9 rounded-md object-cover border border-line shrink-0" />
                                                            : <span className="w-9 h-9 rounded-md bg-violet-500/15 text-violet-300 shrink-0 flex items-center justify-center"><span className="material-symbols-outlined text-[18px]" aria-hidden="true">{recordType.icon}</span></span>)}
                                                        {row.title}
                                                    </button>
                                                )
                                                : <FieldValue field={f} value={rowValue(recordType, row, f.key)} peopleById={peopleById} isCompact />}
                                        </td>
                                    ))}
                                    {parentType && <td className="px-4 py-2.5 whitespace-nowrap">{parentTitles.get(row.parent_record_id) ?? "—"}</td>}
                                    {derivedColumns.map((c) => <td key={c.key} className="px-4 py-2.5 whitespace-nowrap">{c.valueOf(row)}</td>)}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {list.isLoading && (
                        <div className="flex items-center justify-center py-6 text-small text-muted"><PlanetLoader className="text-[16px] mr-2" />Loading…</div>
                    )}
                </div>
            )}

            {list.total > 0 && (
                <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-t border-line text-small text-muted">
                    <span>Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, list.total)} of {list.total}</span>
                    <span className="flex gap-1">
                        <Button size="sm" variant="ghost" icon="chevron_left" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                        <Button size="sm" variant="ghost" trailingIcon="chevron_right" disabled={page >= lastPage} onClick={() => setPage((p) => p + 1)}>Next</Button>
                    </span>
                </div>
            )}

            {panel && (
                <RecordFormPanel
                    key={panel.record?.id ?? "new"}
                    projectId={projectId}
                    recordType={recordType}
                    parentType={parentType}
                    parentChoices={parentChoices}
                    record={panel.record}
                    people={people}
                    currentUserId={currentUserId}
                    canEdit={canEdit}
                    canManage={canManage}
                    onClose={() => setPanel(null)}
                    onSaved={afterSave}
                    onOpenRecord={openRecord}
                />
            )}
        </section>
    )
}
