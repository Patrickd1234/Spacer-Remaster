import { TaskTypeIcon } from "./TaskTypeParts"
import { LabelChip } from "../labels/TaskLabels"
import { labelsByIds } from "../labels/labelRules"
import { isTaskOverdue } from "../boardGrouping"
import { parseDay } from "../sprints/sprintMath"

const STATUS_LABELS = { todo: "To do", in_progress: "In progress", done: "Done" }
const STATUS_STYLES = {
    todo: "bg-line text-soft",
    in_progress: "bg-tertiary/15 text-tertiary",
    done: "bg-green-500/15 text-green-400",
}
const PRIORITY_LABELS = { low: "Low", medium: "Normal", high: "High", urgent: "Urgent" }
const PRIORITY_STYLES = {
    urgent: "text-error",
    high: "text-[#f59e0b]",
    medium: "text-tertiary",
    low: "text-primary-fixed-dim",
}

const COLUMNS = [
    { key: "key", label: "Key", className: "w-24" },
    { key: "type", label: "Type", className: "w-12" },
    { key: "title", label: "Task", className: "" },
    { key: "status", label: "Status", className: "w-28" },
    { key: "priority", label: "Priority", className: "w-24" },
    { key: "assignee", label: "Assignee", className: "w-40" },
    { key: "due", label: "Due", className: "w-28" },
]

function SortHeader({ column, sort, onSort }) {
    const isSorted = sort?.column === column.key
    const ariaSort = isSorted ? (sort.descending ? "descending" : "ascending") : "none"
    return (
        <th scope="col" aria-sort={ariaSort} className={`text-left font-medium px-3 py-2 ${column.className}`}>
            <button type="button" onClick={() => onSort(column.key)} className="inline-flex items-center gap-0.5 hover:text-white cursor-pointer">
                {column.label}
                <span className={`material-symbols-outlined text-[14px] ${isSorted ? "text-accent-ink" : "opacity-0"}`} aria-hidden="true">
                    {isSorted && sort.descending ? "arrow_downward" : "arrow_upward"}
                </span>
            </button>
        </th>
    )
}

// The project's tasks as a table. Rows open the task; checkboxes pick tasks
// for bulk changes (shown only when canSelect).
export default function TaskListView({ tasks, sort, onSort, keyOf, nameOf, labels, labelIdsOf, onOpen, canSelect, selectedIds, onToggle, onToggleAll }) {
    if (tasks.length === 0) {
        return <p className="text-sm text-muted py-10 text-center">No tasks match. Try clearing the filters.</p>
    }
    const allSelected = canSelect && tasks.every((t) => selectedIds.has(t.id))

    return (
        <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full text-sm">
                <thead className="bg-surface1 text-xs text-muted">
                    <tr>
                        {canSelect && (
                            <th scope="col" className="w-10 px-3 py-2">
                                <input
                                    type="checkbox"
                                    checked={allSelected}
                                    onChange={() => onToggleAll(!allSelected)}
                                    aria-label={allSelected ? "Unselect all tasks" : "Select all tasks shown"}
                                    className="cursor-pointer accent-[var(--primary-color)]"
                                />
                            </th>
                        )}
                        {COLUMNS.map((c) => <SortHeader key={c.key} column={c} sort={sort} onSort={onSort} />)}
                        <th scope="col" className="text-left font-medium px-3 py-2">Labels</th>
                    </tr>
                </thead>
                <tbody>
                    {tasks.map((task) => {
                        const isSelected = canSelect && selectedIds.has(task.id)
                        const overdue = isTaskOverdue(task)
                        return (
                            <tr
                                key={task.id}
                                onClick={() => onOpen(task)}
                                className={`border-t border-line/60 cursor-pointer transition-colors ${isSelected ? "bg-[var(--primary-color)]/5" : "hover:bg-raised"}`}
                            >
                                {canSelect && (
                                    <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                                        <input
                                            type="checkbox"
                                            checked={isSelected}
                                            onChange={() => onToggle(task.id)}
                                            aria-label={`Select ${task.title}`}
                                            className="cursor-pointer accent-[var(--primary-color)]"
                                        />
                                    </td>
                                )}
                                <td className="px-3 py-2 text-xs text-muted font-mono whitespace-nowrap">{keyOf(task) || "—"}</td>
                                <td className="px-3 py-2"><TaskTypeIcon type={task.type} /></td>
                                <td className="px-3 py-2 text-white font-medium">
                                    <span className={task.status === "done" ? "line-through text-muted" : ""}>{task.title}</span>
                                </td>
                                <td className="px-3 py-2">
                                    <span className={`inline-flex px-2 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap ${STATUS_STYLES[task.status] || STATUS_STYLES.todo}`}>
                                        {STATUS_LABELS[task.status] || task.status}
                                    </span>
                                </td>
                                <td className={`px-3 py-2 text-xs font-bold uppercase ${PRIORITY_STYLES[task.priority || "medium"]}`}>
                                    {PRIORITY_LABELS[task.priority || "medium"]}
                                </td>
                                <td className="px-3 py-2 text-xs text-soft truncate max-w-[160px]">
                                    {task.assignee_id ? nameOf(task.assignee_id) || "Someone" : <span className="text-muted italic">Unassigned</span>}
                                </td>
                                <td className={`px-3 py-2 text-xs whitespace-nowrap ${overdue ? "text-error font-semibold" : "text-soft"}`}>
                                    {task.due_date ? parseDay(task.due_date).toLocaleDateString() : "—"}
                                </td>
                                <td className="px-3 py-2">
                                    <div className="flex flex-wrap gap-1">
                                        {labelsByIds(labelIdsOf(task), labels).map((l) => <LabelChip key={l.id} label={l} />)}
                                    </div>
                                </td>
                            </tr>
                        )
                    })}
                </tbody>
            </table>
        </div>
    )
}
