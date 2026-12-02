import { useEffect, useRef, useState } from "react"
import { Button } from "../../components/ui"
import { valueText } from "../templateFormat"
import { checkCampaignFile, FILE_ACCEPT } from "../campaignFiles"
import { readFirstBytes, signedUrls, uploadRecordFile } from "../campaignFilesData"
import { fetchEvidence } from "./biData"
import { formatKpiValue } from "./kpiTable"

// Evidence files of the actuals shown: Map of actual id -> files
function useEvidence(actualIds) {
    const key = actualIds.join(",")
    const [reloadKey, setReloadKey] = useState(0)
    const [state, setState] = useState({ key: null, files: new Map(), error: null })
    useEffect(() => {
        let active = true
        fetchEvidence(key ? key.split(",") : []).then(({ data, error }) => { if (active) setState({ key, files: data, error }) })
        return () => { active = false }
    }, [key, reloadKey])
    return { files: state.files, error: state.error, reload: () => setReloadKey((k) => k + 1) }
}

async function openFile(file) {
    const urls = await signedUrls([file.path])
    const url = urls.get(file.path)
    if (url) window.open(url, "_blank", "noopener,noreferrer")
}

function AddEvidence({ projectId, actual, onAdded }) {
    const inputRef = useRef(null)
    const [state, setState] = useState({ isUploading: false, error: null })
    const upload = async (file) => {
        if (!file) return
        const problem = checkCampaignFile(file, await readFirstBytes(file), "evidence uploads")
        if (problem) { setState({ isUploading: false, error: problem }); return }
        setState({ isUploading: true, error: null })
        const { error } = await uploadRecordFile({ projectId, recordId: actual.id, file })
        setState({ isUploading: false, error })
        if (!error) onAdded()
    }
    return (
        <span className="inline-flex flex-col">
            <Button size="sm" variant="ghost" icon="attach_file" isLoading={state.isUploading} onClick={() => inputRef.current?.click()}>Add evidence</Button>
            <input ref={inputRef} type="file" accept={FILE_ACCEPT} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = "" }} />
            {state.error && <span role="alert" className="text-caption text-danger">{state.error}</span>}
        </span>
    )
}

/**
 * Every actual recorded for a KPI, newest first, corrections included, with
 * the evidence files attached to each (stored with the actual, up to 25 MB).
 * The KPI's owner and workspace managers can add evidence.
 */
export default function ActualsLog({ projectId, kpi, actuals, labels, peopleById, canAdd }) {
    const rows = actuals.filter((a) => a.parent_record_id === kpi.id).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    const evidence = useEvidence(rows.map((a) => a.id))
    if (rows.length === 0) return <p className="text-small text-muted">No actuals recorded yet.</p>
    return (
        <>
            {evidence.error && <p role="alert" className="text-small text-danger mb-2">{evidence.error}</p>}
            <ul className="divide-y divide-line/60">
                {rows.map((a) => {
                    const files = evidence.files.get(a.id) ?? []
                    return (
                        <li key={a.id} className="py-2.5 space-y-1.5">
                            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-small">
                                <span className="text-white font-medium tabular-nums">{formatKpiValue(kpi, a.fields?.actual_value)}</span>
                                <span className="text-soft">{labels.get(a.title) ?? "—"}</span>
                                <span className="text-muted">{peopleById.get(a.created_by)?.name ?? "Someone"} · {valueText({ type: "datetime" }, a.created_at)}</span>
                                <span className="flex-1" />
                                {canAdd && <AddEvidence projectId={projectId} actual={a} onAdded={evidence.reload} />}
                            </div>
                            {a.fields?.note && <p className="text-small text-soft">{a.fields.note}</p>}
                            {files.length > 0 && (
                                <ul className="flex flex-wrap gap-1.5" aria-label="Evidence">
                                    {files.map((f) => (
                                        <li key={f.id}>
                                            <button type="button" onClick={() => openFile(f)} className="inline-flex items-center gap-1 h-7 px-2 rounded-md border border-line bg-raised text-caption text-soft hover:text-white cursor-pointer max-w-[240px]">
                                                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">description</span>
                                                <span className="truncate">{f.name}</span>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </li>
                    )
                })}
            </ul>
        </>
    )
}
