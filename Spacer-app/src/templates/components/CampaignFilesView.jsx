import { useEffect, useRef, useState } from "react"
import Select from "../../components/Select"
import PlanetLoader from "../../components/PlanetLoader"
import { Button, Dialog, EmptyState, Menu } from "../../components/ui"
import { formatBytes } from "../../fileUploads"
import { checkCampaignFile, fileKind, visibleFiles, totalSize, FILE_ACCEPT, FILE_MAX_MB } from "../campaignFiles"
import {
    fetchRecordFiles, uploadRecordFile, deleteRecordFile, updateRecordFile, createFolder, deleteFolder, signedUrls, readFirstBytes,
} from "../campaignFilesData"
import { valueText } from "../templateFormat"
import { inputClass } from "../templateClasses"
import { ToneChip } from "./TemplateParts"
import { PageCard } from "./RecordPageParts"

const KIND_FILTERS = [
    { value: "all", label: "All file types" },
    { value: "document", label: "Documents" },
    { value: "spreadsheet", label: "Spreadsheets" },
    { value: "presentation", label: "Presentations" },
    { value: "image", label: "Images" },
    { value: "video", label: "Videos" },
]
const SORTS = [
    { value: "newest", label: "Last added (newest)" },
    { value: "oldest", label: "Last added (oldest)" },
    { value: "name", label: "Name" },
    { value: "size", label: "Size" },
]
const KIND_ICONS = { document: "description", spreadsheet: "table", presentation: "slideshow", image: "image", video: "movie", other: "draft" }
const KIND_TONES = { document: "red", spreadsheet: "green", presentation: "amber", image: "purple", video: "purple", other: "muted" }
const extensionLabel = (name) => (name.includes(".") ? name.split(".").pop().toUpperCase() : "FILE")
const th = "px-4 py-2 font-medium whitespace-nowrap"
const td = "px-4 py-2.5 whitespace-nowrap"

/**
 * A record's files tab (a campaign's asset library, a test case's
 * attachments): folders one level deep, upload (several at once, or dropped
 * on the list), search, a type filter, sorting, and per row open, move and
 * delete. `title`, `description` and `takers` (in "isn't a kind of file
 * campaigns take") name what the files are for.
 */
export default function CampaignFilesView({ record, canEdit, peopleById, title = "Campaign Files", description = "Creative assets, documents and campaign resources.", takers = "campaigns" }) {
    const [state, setState] = useState({ key: null, folders: [], files: [], error: null })
    const [reloadKey, setReloadKey] = useState(0)
    const [folderId, setFolderId] = useState(null)
    const [query, setQuery] = useState("")
    const [kind, setKind] = useState("all")
    const [sort, setSort] = useState("newest")
    const [message, setMessage] = useState(null)
    const [uploading, setUploading] = useState(null) // "2 of 3"
    const [newFolder, setNewFolder] = useState(null) // the name being typed, or null
    const [toDelete, setToDelete] = useState(null) // a file or folder row
    const [isOver, setIsOver] = useState(false)
    const inputRef = useRef(null)
    const requestKey = `${record.id}|${reloadKey}`

    useEffect(() => {
        let active = true
        fetchRecordFiles(record.id).then(({ data, error }) => { if (active) setState({ key: `${record.id}|${reloadKey}`, ...data, error }) })
        return () => { active = false }
    }, [record.id, reloadKey])
    const reload = () => setReloadKey((k) => k + 1)
    const isLoading = state.key !== requestKey
    const currentFolder = folderId ? state.folders.find((f) => f.id === folderId) ?? null : null
    const rows = visibleFiles({ folders: state.folders, files: state.files, folderId, query, kind, sort })

    const upload = async (fileList) => {
        const files = [...(fileList ?? [])]
        if (files.length === 0) return
        const problems = []
        for (const [index, file] of files.entries()) {
            setUploading(`${index + 1} of ${files.length}`)
            const issue = checkCampaignFile(file, await readFirstBytes(file), takers)
            if (issue) { problems.push(issue); continue }
            const { error } = await uploadRecordFile({ projectId: record.project_id, recordId: record.id, folderId, file })
            if (error) problems.push(error)
        }
        setUploading(null)
        setMessage(problems.length ? problems.join(" ") : null)
        reload()
    }

    const open = async (file) => {
        const urls = await signedUrls([file.path])
        const url = urls.get(file.path)
        if (url) window.open(url, "_blank", "noopener,noreferrer")
        else setMessage(`Couldn't open ${file.name}.`)
    }
    const act = async (change) => {
        const { error } = await change()
        setMessage(error || null)
        if (!error) reload()
    }
    const addFolder = async () => {
        const name = (newFolder ?? "").trim()
        if (!name) return
        const { error } = await createFolder(record.project_id, record.id, name)
        if (error) { setMessage(error); return }
        setNewFolder(null)
        setMessage(null)
        reload()
    }
    const confirmDelete = async () => {
        const row = toDelete
        setToDelete(null)
        await act(() => (row.isFolder ? deleteFolder(row.id) : deleteRecordFile(row)))
    }

    const fileMenu = (file) => [
        { label: "Open", icon: "open_in_new", onClick: () => open(file) },
        ...(canEdit ? [
            ...state.folders.filter((f) => f.id !== file.folder_id).map((f) => ({ label: `Move to ${f.name}`, icon: "drive_file_move", onClick: () => act(() => updateRecordFile(file.id, { folder_id: f.id })) })),
            ...(file.folder_id ? [{ label: "Move out of the folder", icon: "drive_file_move_rtl", onClick: () => act(() => updateRecordFile(file.id, { folder_id: null })) }] : []),
            { label: "Delete", icon: "delete", isDanger: true, onClick: () => setToDelete(file) },
        ] : []),
    ]
    const folderMenu = (folder) => [
        { label: "Open", icon: "folder_open", onClick: () => setFolderId(folder.id) },
        ...(canEdit ? [{ label: folder.count > 0 ? "Delete (empty it first)" : "Delete", icon: "delete", isDanger: true, disabled: folder.count > 0, onClick: () => setToDelete(folder) }] : []),
    ]

    return (
        <PageCard
            icon="folder"
            title={currentFolder ? (
                <span className="flex items-center gap-1.5">
                    <button type="button" className="text-muted hover:text-white cursor-pointer" onClick={() => setFolderId(null)}>{title}</button>
                    <span className="material-symbols-outlined text-[16px] text-muted" aria-hidden="true">chevron_right</span>
                    {currentFolder.name}
                </span>
            ) : title}
            description={`${description} Up to ${FILE_MAX_MB} MB a file.`}
            className="overflow-hidden"
            action={canEdit && (
                <span className="flex flex-wrap gap-2">
                    {!currentFolder && <Button size="sm" icon="create_new_folder" onClick={() => setNewFolder("")}>New Folder</Button>}
                    <Button size="sm" variant="primary" icon="cloud_upload" isLoading={Boolean(uploading)} onClick={() => inputRef.current?.click()}>
                        {uploading ? `Uploading ${uploading}` : "Upload Files"}
                    </Button>
                </span>
            )}
        >
            <input ref={inputRef} type="file" multiple accept={FILE_ACCEPT} className="hidden" onChange={(e) => { upload(e.target.files); e.target.value = "" }} />
            <div className="flex flex-wrap items-center gap-2 mb-3">
                <label className="relative flex-1 min-w-[180px] max-w-xs">
                    <span className="sr-only">Search files</span>
                    <span className="material-symbols-outlined text-[18px] text-muted absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true">search</span>
                    <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search files…"
                        className="w-full h-8 pl-8 pr-3 rounded-lg border border-line bg-canvas text-small text-white placeholder:text-muted/70 focus:outline-none focus:border-accent-ink/50" />
                </label>
                <Select aria-label="File type" className="h-8 rounded-lg border border-line bg-panel px-2.5 text-small text-soft" value={kind} onChange={(e) => setKind(e.target.value)}>
                    {KIND_FILTERS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
                </Select>
                <Select aria-label="Sort files" className="h-8 rounded-lg border border-line bg-panel px-2.5 text-small text-soft" value={sort} onChange={(e) => setSort(e.target.value)}>
                    {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </Select>
                <span className="ml-auto text-caption text-muted">{formatBytes(totalSize(state.files)) || "0 B"} in {state.files.length} file{state.files.length === 1 ? "" : "s"}</span>
            </div>

            {newFolder !== null && (
                <div className="flex flex-wrap items-center gap-2 mb-3">
                    <label htmlFor="new-folder-name" className="sr-only">Folder name</label>
                    <input id="new-folder-name" autoFocus maxLength={60} className={`${inputClass(false)} max-w-xs`} placeholder="Folder name"
                        value={newFolder} onChange={(e) => setNewFolder(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") addFolder(); if (e.key === "Escape") { e.preventDefault(); setNewFolder(null) } }} />
                    <Button size="sm" variant="primary" onClick={addFolder} disabled={!newFolder.trim()}>Create</Button>
                    <Button size="sm" variant="ghost" onClick={() => setNewFolder(null)}>Cancel</Button>
                </div>
            )}
            {message && <p role="alert" className="text-small text-danger mb-3">{message}</p>}

            <div
                className={`-mx-5 -mb-5 border-t ${isOver ? "border-accent-ink bg-accent/5" : "border-line"}`}
                onDragOver={(e) => { if (canEdit) { e.preventDefault(); setIsOver(true) } }}
                onDragLeave={() => setIsOver(false)}
                onDrop={(e) => { if (!canEdit) return; e.preventDefault(); setIsOver(false); upload(e.dataTransfer.files) }}
            >
                {isLoading ? (
                    <div className="flex items-center justify-center py-10 text-sm text-muted"><PlanetLoader className="text-[16px] mr-2" />Loading files…</div>
                ) : state.error ? (
                    <EmptyState isError icon="error" title={state.error} action={<Button size="sm" icon="refresh" onClick={reload}>Try again</Button>} />
                ) : rows.length === 0 ? (
                    <EmptyState icon={currentFolder ? "folder_open" : "folder"}
                        title={query || kind !== "all" ? "No files match." : currentFolder ? "This folder is empty." : "No files yet."}
                        description={canEdit && !query && kind === "all" ? "Upload files, or drop them here." : null} />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-ui">
                            <thead className="text-caption text-muted">
                                <tr>
                                    <th scope="col" className={th}>Name</th><th scope="col" className={th}>Type</th>
                                    <th scope="col" className={`${th} text-right`}>Size</th><th scope="col" className={th}>Added</th>
                                    <th scope="col" className={th}>Uploaded by</th><th scope="col" className={th}><span className="sr-only">Actions</span></th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map((row) => {
                                    const rowKind = row.isFolder ? null : fileKind(row.name, row.type ?? "")
                                    return (
                                        <tr key={row.id} className="border-t border-line/60 text-soft hover:bg-raised/60">
                                            <td className={td}>
                                                <button type="button" className="inline-flex items-center gap-2 text-white font-medium hover:underline underline-offset-2 cursor-pointer text-left"
                                                    onClick={() => (row.isFolder ? setFolderId(row.id) : open(row))}>
                                                    <span className={`material-symbols-outlined text-[20px] ${row.isFolder ? "text-warning" : "text-muted"}`} aria-hidden="true">{row.isFolder ? "folder" : KIND_ICONS[rowKind]}</span>
                                                    {row.name}
                                                </button>
                                            </td>
                                            <td className={td}>{row.isFolder ? <ToneChip tone="muted">Folder · {row.count}</ToneChip> : <ToneChip tone={KIND_TONES[rowKind]}>{extensionLabel(row.name)}</ToneChip>}</td>
                                            <td className={`${td} text-right tabular-nums`}>{row.isFolder ? "—" : formatBytes(row.size)}</td>
                                            <td className={td}>{valueText({ type: "datetime" }, row.created_at)}</td>
                                            <td className={td}>{peopleById.get(row.isFolder ? row.created_by : row.uploaded_by_id)?.name ?? (row.uploaded_by || "—")}</td>
                                            <td className={`${td} text-right`}><Menu items={row.isFolder ? folderMenu(row) : fileMenu(row)} label={`Actions for ${row.name}`} variant="ghost" size="sm" /></td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {toDelete && (
                <Dialog
                    title={`Delete ${toDelete.isFolder ? "the folder" : ""} “${toDelete.name}”?`}
                    description={toDelete.isFolder ? "The folder is empty; deleting it can't be undone." : "The file is removed for everyone; this can't be undone."}
                    onClose={() => setToDelete(null)}
                    size="sm"
                    footer={(
                        <>
                            <Button onClick={() => setToDelete(null)}>Cancel</Button>
                            <Button variant="danger" icon="delete" onClick={confirmDelete}>Delete</Button>
                        </>
                    )}
                />
            )}
        </PageCard>
    )
}
