import { useState } from "react"
import { Button, Dialog } from "../../components/ui"
import { downloadCsv } from "../downloadCsv"
import { useRecordRefs } from "./recordRefsContext"
import { createActuals } from "./biData"
import { parseCsv, checkActualRows, ACTUALS_TEMPLATE, MAX_ROWS } from "./kpiCsv"
import { formatKpiValue } from "./kpiTable"

const MAX_BYTES = 2 * 1024 * 1024
const todayText = () => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
}

/**
 * Actuals for many KPIs from a CSV file. Every row is checked first; nothing
 * is saved while any row has a problem, and then all are saved together.
 */
export default function UploadActualsDialog({ projectId, kpis, currentUserId, canManage, onClose, onSaved }) {
    const refs = useRecordRefs()
    // Never null: the React Compiler checks file.rows on every render
    const [file, setFile] = useState({ name: "", rows: [], problems: [], isRead: false })
    const [state, setState] = useState({ isSaving: false, error: null })
    const kpiById = new Map(kpis.map((k) => [k.id, k]))

    const read = async (picked) => {
        setState({ isSaving: false, error: null })
        if (!picked) return
        if (picked.size > MAX_BYTES) { setFile({ name: picked.name, rows: [], problems: [{ line: 0, message: "The file is larger than 2 MB." }], isRead: true }); return }
        const table = parseCsv(await picked.text())
        const result = checkActualRows(table, { kpis, periods: refs.periods, currentUserId, canManage, today: todayText() })
        setFile({ name: picked.name, ...result, isRead: true })
    }
    const save = async () => {
        setState({ isSaving: true, error: null })
        const { error } = await createActuals(projectId, file.rows)
        setState({ isSaving: false, error })
        if (!error) onSaved(file.rows.length)
    }
    const isReady = file.isRead && file.problems.length === 0 && file.rows.length > 0

    return (
        <Dialog
            title="Upload actuals"
            description={`A CSV file with the columns KPI (name or key), Period, Actual, and optionally Update date (YYYY-MM-DD, today when empty) and Note. Up to ${MAX_ROWS} rows.`}
            onClose={onClose}
            isDismissable={!state.isSaving}
            size="lg"
            footer={(
                <>
                    <Button variant="ghost" onClick={onClose} disabled={state.isSaving}>Cancel</Button>
                    <Button variant="primary" icon="upload" isLoading={state.isSaving} disabled={!isReady} onClick={save}>
                        {isReady ? `Save ${file.rows.length} actual${file.rows.length === 1 ? "" : "s"}` : "Save"}
                    </Button>
                </>
            )}
        >
            <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-line bg-raised text-small text-white cursor-pointer hover:bg-line/60 focus-within:ring-2 focus-within:ring-accent-ink/60">
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">upload_file</span>
                        {file.isRead ? "Choose another file" : "Choose a CSV file"}
                        <input type="file" accept=".csv,text/csv" className="sr-only" disabled={state.isSaving} onChange={(e) => { read(e.target.files?.[0]); e.target.value = "" }} />
                    </label>
                    <Button size="sm" variant="ghost" icon="download" onClick={() => downloadCsv("actuals-template.csv", ACTUALS_TEMPLATE)}>Download a template</Button>
                </div>
                <p className="text-caption text-muted">Only the KPI's owner or a workspace manager can record its actuals. Each actual is added to the history; earlier ones stay.</p>

                {file.problems.length > 0 && (
                    <div role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-3">
                        <p className="text-small font-semibold text-danger mb-2">{file.name}: fix these and choose the file again. Nothing was saved.</p>
                        <ul className="text-small text-soft space-y-1 max-h-56 overflow-y-auto">
                            {file.problems.map((p, i) => <li key={i}>{p.line > 0 && <span className="text-muted">Line {p.line}: </span>}{p.message}</li>)}
                        </ul>
                    </div>
                )}
                {isReady && (
                    <div className="rounded-xl border border-line overflow-hidden">
                        <p className="px-3 py-2 text-small text-success border-b border-line">{file.name}: {file.rows.length} row{file.rows.length === 1 ? "" : "s"} ready.</p>
                        <div className="max-h-64 overflow-auto">
                            <table className="w-full text-left text-small">
                                <thead className="text-caption text-muted"><tr><th scope="col" className="px-3 py-1.5 font-medium">KPI</th><th scope="col" className="px-3 py-1.5 font-medium">Period</th><th scope="col" className="px-3 py-1.5 font-medium text-right">Actual</th><th scope="col" className="px-3 py-1.5 font-medium">Date</th></tr></thead>
                                <tbody>
                                    {file.rows.map((r) => (
                                        <tr key={r.line} className="border-t border-line/60 text-soft">
                                            <td className="px-3 py-1.5 text-white">{kpiById.get(r.kpiId)?.title}</td>
                                            <td className="px-3 py-1.5">{refs.labels.get(r.periodId)}</td>
                                            <td className="px-3 py-1.5 text-right tabular-nums">{formatKpiValue(kpiById.get(r.kpiId), r.value)}</td>
                                            <td className="px-3 py-1.5 whitespace-nowrap">{r.date}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
                {state.error && <p role="alert" className="text-small text-danger">{state.error}</p>}
            </div>
        </Dialog>
    )
}
