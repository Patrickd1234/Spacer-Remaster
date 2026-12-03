import { useRef, useState } from "react"
import { Button, IconButton } from "../../components/ui"
import { formatBytes } from "../../fileUploads"
import { checkCampaignFile, FILE_ACCEPT, FILE_MAX_MB } from "../campaignFiles"
import { readFirstBytes } from "../campaignFilesData"
import { addPendingFiles, pendingFileKey, MAX_PENDING_FILES } from "../pendingFiles"
import { PageCard } from "./RecordPageParts"

/**
 * Files to add with a new record (a test case's attachments): picked or
 * dropped here, checked like any record file, listed with a remove button,
 * and uploaded by the form once the record is saved.
 */
export default function PendingFilesCard({ label, icon = "attach_file", takers, files, onChange, isDisabled = false }) {
    const inputRef = useRef(null)
    const [problems, setProblems] = useState([])
    const [isOver, setIsOver] = useState(false)

    const add = async (fileList) => {
        const picked = [...(fileList ?? [])]
        if (picked.length === 0) return
        const accepted = []
        const issues = []
        for (const file of picked) {
            const issue = checkCampaignFile(file, await readFirstBytes(file), takers)
            if (issue) issues.push(issue)
            else accepted.push(file)
        }
        const result = addPendingFiles(files, accepted)
        onChange(result.files)
        setProblems([...issues, ...result.problems])
    }
    const remove = (file) => {
        onChange(files.filter((f) => pendingFileKey(f) !== pendingFileKey(file)))
        setProblems([])
    }
    const drop = (e) => {
        e.preventDefault()
        setIsOver(false)
        if (!isDisabled) add(e.dataTransfer.files)
    }

    return (
        <PageCard
            icon={icon}
            title={label}
            description={`Added when you save. Up to ${MAX_PENDING_FILES} files, ${FILE_MAX_MB} MB each.`}
        >
            <input ref={inputRef} type="file" multiple accept={FILE_ACCEPT} className="hidden" aria-hidden="true" tabIndex={-1}
                onChange={(e) => { add(e.target.files); e.target.value = "" }} />
            <div
                className={`rounded-lg border border-dashed px-3 py-4 text-center ${isOver ? "border-accent-ink bg-accent/5" : "border-line-strong"}`}
                onDragOver={(e) => { if (!isDisabled) { e.preventDefault(); setIsOver(true) } }}
                onDragLeave={() => setIsOver(false)}
                onDrop={drop}
            >
                <Button size="sm" icon="upload_file" disabled={isDisabled || files.length >= MAX_PENDING_FILES} onClick={() => inputRef.current?.click()}>
                    Choose files
                </Button>
                <p className="text-caption text-muted mt-1.5">or drop them here</p>
            </div>
            {problems.length > 0 && (
                <ul role="alert" className="mt-3 space-y-0.5 text-small text-danger">
                    {problems.map((p) => <li key={p}>{p}</li>)}
                </ul>
            )}
            {files.length > 0 && (
                <ul className="mt-3 divide-y divide-line/60 rounded-lg border border-line">
                    {files.map((file) => (
                        <li key={pendingFileKey(file)} className="flex items-center gap-2 px-3 py-2 text-small">
                            <span className="material-symbols-outlined text-[18px] text-muted" aria-hidden="true">draft</span>
                            <span className="min-w-0 flex-1 truncate text-soft" title={file.name}>{file.name}</span>
                            <span className="text-caption text-muted whitespace-nowrap">{formatBytes(file.size)}</span>
                            <IconButton icon="close" size="sm" label={`Remove ${file.name}`} disabled={isDisabled} onClick={() => remove(file)} />
                        </li>
                    ))}
                </ul>
            )}
        </PageCard>
    )
}
