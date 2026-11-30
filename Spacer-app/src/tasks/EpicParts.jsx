import Select from "../components/Select"
import { TaskTypeIcon } from "./TaskTypeParts"
import { epicProgress, tasksInEpic } from "./epics"

const SECTION_TITLE = "font-label-md text-muted uppercase tracking-wider mb-sm flex items-center gap-xs"

// The epic a task belongs to, as a small chip on its board card
export function EpicChip({ epic }) {
    if (!epic) return null
    return (
        <span className="inline-flex items-center gap-0.5 max-w-full px-1.5 py-[1px] rounded border border-violet-500/30 bg-violet-500/10 text-violet-300 text-[10px] font-semibold" title={`Epic: ${epic.title}`}>
            <span className="material-symbols-outlined text-[12px]">bolt</span>
            <span className="truncate">{epic.title}</span>
        </span>
    )
}

function ProgressBar({ done, total, percent }) {
    return (
        <div>
            <div className="flex justify-between text-[11px] text-muted mb-1">
                <span>{done} of {total} done</span>
                <span className="text-white font-semibold">{percent}%</span>
            </div>
            <div className="h-2 rounded-full bg-line overflow-hidden" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Epic progress">
                <div className="h-full rounded-full bg-violet-400 transition-all" style={{ width: `${percent}%` }} />
            </div>
        </div>
    )
}

// Task panel, for a task that isn't an epic: which epic it belongs to
export function EpicPicker({ task, epics, canEdit, onChange, onOpenEpic }) {
    const current = epics.find((e) => String(e.id) === String(task.epic_id)) || null
    if (!canEdit && !current) return null
    return (
        <div>
            <h3 className={SECTION_TITLE}>
                <span className="material-symbols-outlined text-[16px]">bolt</span>
                Epic
            </h3>
            {canEdit ? (
                <div className="flex items-center gap-2">
                    <Select
                        aria-label="Epic"
                        value={current ? current.id : ""}
                        onChange={(e) => onChange(e.target.value || null)}
                        className="min-w-[200px] bg-field border border-line rounded-md px-2 py-1.5 text-xs text-soft focus:outline-none focus:border-accent-ink cursor-pointer"
                    >
                        <option value="">{epics.length ? "No epic" : "No epics in this project yet"}</option>
                        {epics.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
                    </Select>
                    {current && <button type="button" onClick={() => onOpenEpic(current)} className="text-xs text-accent-ink hover:underline cursor-pointer">Open epic</button>}
                </div>
            ) : (
                <button type="button" onClick={() => onOpenEpic(current)} className="cursor-pointer"><EpicChip epic={current} /></button>
            )}
        </div>
    )
}

// Task panel, for an epic: its progress and the tasks in it
export function EpicTasksSection({ epic, tasks, keyOf, onOpenTask }) {
    const inEpic = tasksInEpic(epic.id, tasks)
    const progress = epicProgress(epic.id, tasks)
    return (
        <div>
            <h3 className={SECTION_TITLE}>
                <span className="material-symbols-outlined text-[16px]">account_tree</span>
                Tasks in this epic
            </h3>
            {inEpic.length === 0 ? (
                <p className="text-xs text-muted/70 italic">No tasks yet. Open a task and choose this epic under Epic.</p>
            ) : (
                <div className="space-y-sm">
                    <ProgressBar {...progress} />
                    <ul className="space-y-1">
                        {inEpic.map((t) => (
                            <li key={t.id}>
                                <button type="button" onClick={() => onOpenTask(t)} className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md bg-panel border border-line/20 text-xs text-left hover:border-accent-ink/50 cursor-pointer">
                                    <TaskTypeIcon type={t.type} className="text-[14px] shrink-0" />
                                    {keyOf(t) && <span className="font-mono text-muted shrink-0">{keyOf(t)}</span>}
                                    <span className={`truncate flex-1 ${t.status === "done" ? "line-through text-muted" : "text-white"}`}>{t.title}</span>
                                    <span className="text-[10px] text-muted shrink-0">{t.status === "done" ? "Done" : t.status === "in_progress" ? "In progress" : "To do"}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    )
}

// A smaller progress line for an epic's board card
export function EpicCardProgress({ epic, tasks }) {
    const progress = epicProgress(epic.id, tasks)
    if (progress.total === 0) return null
    return (
        <div className="mb-xs">
            <div className="flex justify-between text-[10px] text-muted mb-0.5">
                <span>{progress.done}/{progress.total} tasks done</span>
                <span>{progress.percent}%</span>
            </div>
            <div className="h-1 rounded-full bg-line overflow-hidden">
                <div className="h-full bg-violet-400" style={{ width: `${progress.percent}%` }} />
            </div>
        </div>
    )
}
