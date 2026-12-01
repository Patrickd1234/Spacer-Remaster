import { useRef, useState } from "react"
import { Button } from "../../components/ui"
import PlanetLoader from "../../components/PlanetLoader"
import { checkCoverImage, COVER_ACCEPT, COVER_MAX_MB } from "../campaignFiles"
import { readFirstBytes, uploadCover } from "../campaignFilesData"
import useSignedUrls from "../useSignedUrls"

/**
 * A picture field (a campaign's cover): drop a picture or browse; it's
 * checked (JPG, PNG or WebP, at most 5 MB, content matching its kind),
 * stored in the workspace's covers folder, and the field keeps its path.
 */
export default function ImageFieldInput({ id, field, value, onChange, projectId, isDisabled, describedBy }) {
    const inputRef = useRef(null)
    const [isUploading, setIsUploading] = useState(false)
    const [isOver, setIsOver] = useState(false)
    const [problem, setProblem] = useState(null)
    const urls = useSignedUrls(value ? [value] : [])
    const preview = value ? urls.get(value) : null

    const take = async (file) => {
        if (!file) return
        setProblem(null)
        const issue = checkCoverImage(file, await readFirstBytes(file))
        if (issue) { setProblem(issue); return }
        setIsUploading(true)
        const { data, error } = await uploadCover(projectId, file)
        setIsUploading(false)
        if (error) { setProblem(error); return }
        onChange(data)
    }

    return (
        <div>
            {value ? (
                <div className="space-y-2">
                    <div className="aspect-[16/9] rounded-lg border border-line bg-canvas overflow-hidden flex items-center justify-center">
                        {preview ? <img src={preview} alt={`${field.label} preview`} className="w-full h-full object-cover" /> : <PlanetLoader className="text-[18px] text-muted" />}
                    </div>
                    {!isDisabled && (
                        <div className="flex gap-2">
                            <Button size="sm" icon="image" onClick={() => inputRef.current?.click()} isLoading={isUploading}>Replace</Button>
                            <Button size="sm" variant="ghost" icon="delete" onClick={() => onChange("")}>Remove</Button>
                        </div>
                    )}
                </div>
            ) : (
                <button
                    id={id}
                    type="button"
                    disabled={isDisabled || isUploading}
                    aria-describedby={describedBy}
                    onClick={() => inputRef.current?.click()}
                    onDragOver={(e) => { e.preventDefault(); setIsOver(true) }}
                    onDragLeave={() => setIsOver(false)}
                    onDrop={(e) => { e.preventDefault(); setIsOver(false); take(e.dataTransfer.files?.[0]) }}
                    className={`w-full rounded-lg border border-dashed px-4 py-6 text-center transition-colors cursor-pointer disabled:opacity-60 ${isOver ? "border-accent-ink bg-accent/5" : "border-line hover:border-line-strong"}`}
                >
                    {isUploading ? <PlanetLoader className="text-[20px] text-muted" /> : <span className="material-symbols-outlined text-[24px] text-muted" aria-hidden="true">cloud_upload</span>}
                    <span className="block text-small text-soft mt-1">Drag and drop a picture here, or <span className="text-accent-ink font-semibold">browse</span></span>
                    <span className="block text-caption text-faint mt-0.5">JPG, PNG or WebP, up to {COVER_MAX_MB} MB</span>
                </button>
            )}
            <input ref={inputRef} type="file" accept={COVER_ACCEPT} className="hidden" onChange={(e) => { take(e.target.files?.[0]); e.target.value = "" }} />
            {problem && <p role="alert" className="text-caption text-danger mt-1">{problem}</p>}
        </div>
    )
}
