import { useEffect, useState } from "react"
import Select from "../components/Select"
import { TaskTypeIcon } from "./TaskTypeParts"
import { LINK_CHOICES, describeLink, groupLinks, hasLink, linkRow } from "./linkRules"
import { createTaskLink, deleteTaskLink, fetchTaskLinks } from "./taskLinksData"

const MATCHES_SHOWN = 6

// The task panel's "Linked tasks" section. candidates: tasks that can be
// linked (this project's); keyOf(task) -> "WEB-12"; onOpenTask(taskId) opens a
// linked task in the panel when it's in this project.
export default function TaskLinksSection({ taskId, candidates, keyOf, canEdit, onOpenTask }) {
    const [links, setLinks] = useState([])
    const [status, setStatus] = useState("loading") // loading | ready | error | unavailable
    const [adding, setAdding] = useState(false)
    const [choice, setChoice] = useState("relates")
    const [query, setQuery] = useState("")
    const [error, setError] = useState("")
    const [busy, setBusy] = useState(false)

    useEffect(() => {
        let active = true
        fetchTaskLinks(taskId).then(({ data, error: loadError, available }) => {
            if (!active) return
            setLinks(data)
            setStatus(!available ? "unavailable" : loadError ? "error" : "ready")
        })
        return () => { active = false }
    }, [taskId])

    if (status === "unavailable") return null

    const linkedTask = (link) => (String(link.from_task_id) === String(taskId) ? link.to_task : link.from_task)
    const needle = query.trim().toLowerCase()
    const matches = needle
        ? candidates
            .filter((t) => String(t.id) !== String(taskId))
            .filter((t) => `${keyOf(t) || ""} ${t.title}`.toLowerCase().includes(needle))
            .slice(0, MATCHES_SHOWN)
        : []

    const add = async (other) => {
        const row = linkRow(choice, taskId, other.id)
        if (hasLink(links, row)) return setError("Those tasks are already linked that way.")
        setBusy(true)
        setError("")
        const { data, error: saveError } = await createTaskLink(row)
        setBusy(false)
        if (saveError) {
            return setError(saveError.code === "23505" ? "Those tasks are already linked that way." : "The link couldn't be added. You need to be able to edit the task it starts from.")
        }
        setLinks((prev) => [...prev, data])
        setQuery("")
        setAdding(false)
    }

    const remove = async (link) => {
        setError("")
        setLinks((prev) => prev.filter((l) => l.id !== link.id))
        const { error: deleteError } = await deleteTaskLink(link.id)
        if (deleteError) {
            setLinks((prev) => [...prev, link])
            setError("The link couldn't be removed.")
        }
    }

    const groups = groupLinks(links, taskId)

    return (
        <div>
            <h3 className="font-label-md text-muted uppercase tracking-wider mb-sm flex items-center gap-xs">
                <span className="material-symbols-outlined text-[16px]">link</span>
                Linked tasks
                {canEdit && !adding && (
                    <button type="button" onClick={() => setAdding(true)} className="ml-auto normal-case tracking-normal text-xs text-accent-ink hover:underline cursor-pointer">
                        Link a task
                    </button>
                )}
            </h3>

            {status === "loading" && <p className="text-xs text-muted">Loading links…</p>}
            {status === "error" && <p className="text-xs text-error">Couldn't load linked tasks.</p>}
            {status === "ready" && links.length === 0 && !adding && <p className="text-xs text-muted/70 italic">No linked tasks.</p>}

            <div className="space-y-sm">
                {groups.map(([phrase, groupLinksList]) => (
                    <div key={phrase}>
                        <p className={`text-[11px] font-semibold mb-1 ${phrase === "Is blocked by" ? "text-[#f59e0b]" : "text-soft"}`}>{phrase}</p>
                        <ul className="space-y-1">
                            {groupLinksList.map((link) => {
                                const other = linkedTask(link)
                                const otherId = describeLink(link, taskId).otherId
                                const inProject = candidates.some((t) => String(t.id) === String(otherId))
                                return (
                                    <li key={link.id} className="flex items-center gap-2 px-2 py-1.5 rounded-md bg-panel border border-line/20 text-xs">
                                        <TaskTypeIcon type={other?.type} className="text-[14px] shrink-0" />
                                        {other && keyOf(other) && <span className="font-mono text-muted shrink-0">{keyOf(other)}</span>}
                                        <button
                                            type="button"
                                            disabled={!inProject}
                                            onClick={() => onOpenTask(otherId)}
                                            className={`flex-1 min-w-0 text-left truncate ${other?.status === "done" ? "line-through text-muted" : "text-white"} ${inProject ? "hover:underline cursor-pointer" : "cursor-default"}`}
                                        >
                                            {other?.title || "A task you can't see"}
                                        </button>
                                        {canEdit && (
                                            <button type="button" onClick={() => remove(link)} aria-label={`Remove link to ${other?.title || "task"}`} className="text-muted hover:text-error cursor-pointer">
                                                <span className="material-symbols-outlined text-[14px]">link_off</span>
                                            </button>
                                        )}
                                    </li>
                                )
                            })}
                        </ul>
                    </div>
                ))}
            </div>

            {adding && (
                <div className="mt-sm p-2 rounded-lg border border-line bg-panel space-y-2">
                    <div className="flex gap-2">
                        <Select aria-label="Link type" value={choice} onChange={(e) => setChoice(e.target.value)} className="shrink-0 bg-field border border-line rounded-md px-2 py-1.5 text-xs text-soft focus:outline-none focus:border-accent-ink cursor-pointer">
                            {LINK_CHOICES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                        </Select>
                        <input
                            autoFocus
                            value={query}
                            onChange={(e) => { setQuery(e.target.value); setError("") }}
                            onKeyDown={(e) => { if (e.key === "Escape") { setAdding(false); setQuery("") } }}
                            placeholder="Find a task by name or key"
                            aria-label="Find a task to link"
                            className="flex-1 min-w-0 bg-field border border-line rounded-md px-2 py-1.5 text-xs text-white focus:outline-none focus:border-accent-ink"
                        />
                        <button type="button" onClick={() => { setAdding(false); setQuery(""); setError("") }} className="text-xs text-muted hover:text-white cursor-pointer">Cancel</button>
                    </div>
                    {needle && matches.length === 0 && <p className="text-[11px] text-muted px-1">No task in this project matches.</p>}
                    <ul className="space-y-0.5">
                        {matches.map((t) => (
                            <li key={t.id}>
                                <button type="button" disabled={busy} onClick={() => add(t)} className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-line text-left text-xs cursor-pointer disabled:opacity-60">
                                    <TaskTypeIcon type={t.type} className="text-[14px] shrink-0" />
                                    {keyOf(t) && <span className="font-mono text-muted shrink-0">{keyOf(t)}</span>}
                                    <span className="truncate text-white">{t.title}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            {error && <p role="alert" className="text-[11px] text-error mt-1">{error}</p>}
        </div>
    )
}
