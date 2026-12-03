import Select from "../components/Select"
import { TASK_TYPES } from "./taskTypes"
import { DUE_OPTIONS, EMPTY_FILTERS, hasFilters } from "./taskFilters"

const STATUSES = [
    { value: "todo", label: "To do" },
    { value: "in_progress", label: "In progress" },
    { value: "done", label: "Done" },
]
const PRIORITIES = [
    { value: "low", label: "Low" },
    { value: "medium", label: "Normal" },
    { value: "high", label: "High" },
    { value: "urgent", label: "Urgent" },
]

const SELECT = "bg-field border border-line rounded-lg px-2.5 py-1.5 text-xs text-soft focus:outline-none focus:border-accent-ink cursor-pointer"

// The filters above the board and the list. people: [{ id, name }]; labels: the
// organization's labels; projects: [{ id, name }], only where tasks from many
// projects are shown (the Tasks page). onChange gets the whole new set of filters.
export default function TaskFilterBar({ filters, onChange, people, labels, projects = null, shownCount, totalCount }) {
    const set = (key) => (e) => onChange({ ...filters, [key]: e.target.value })
    const isFiltered = hasFilters(filters)

    return (
        <div className="flex items-center gap-2 flex-wrap" role="search" aria-label="Filter tasks">
            <div className="relative">
                <span className="material-symbols-outlined absolute left-2 top-1/2 -translate-y-1/2 text-[16px] text-muted pointer-events-none">search</span>
                <input
                    type="search"
                    value={filters.q}
                    onChange={set("q")}
                    placeholder="Search tasks or keys"
                    aria-label="Search tasks by name, description or key"
                    className="w-48 bg-field border border-line rounded-lg pl-7 pr-2 py-1.5 text-xs text-white placeholder-muted/70 focus:outline-none focus:border-accent-ink"
                />
            </div>
            {projects && (
                <Select aria-label="Project" value={filters.project} onChange={set("project")} className={SELECT}>
                    <option value="">Any project</option>
                    <option value="none">No project</option>
                    {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
            )}
            <Select aria-label="Assignee" value={filters.assignee} onChange={set("assignee")} className={SELECT}>
                <option value="">Anyone</option>
                <option value="me">Me</option>
                <option value="none">Unassigned</option>
                {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
            <Select aria-label="Type" value={filters.type} onChange={set("type")} className={SELECT}>
                <option value="">Any type</option>
                {TASK_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Select>
            <Select aria-label="Status" value={filters.status} onChange={set("status")} className={SELECT}>
                <option value="">Any status</option>
                {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </Select>
            <Select aria-label="Priority" value={filters.priority} onChange={set("priority")} className={SELECT}>
                <option value="">Any priority</option>
                {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </Select>
            {labels.length > 0 && (
                <Select aria-label="Label" value={filters.label} onChange={set("label")} className={SELECT}>
                    <option value="">Any label</option>
                    {labels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </Select>
            )}
            <Select aria-label="Due date" value={filters.due} onChange={set("due")} className={SELECT}>
                <option value="">Any due date</option>
                {DUE_OPTIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
            </Select>
            {isFiltered && (
                <>
                    <span className="text-xs text-muted" role="status">{shownCount} of {totalCount} tasks</span>
                    <button type="button" onClick={() => onChange(EMPTY_FILTERS)} className="text-xs text-accent-ink hover:underline cursor-pointer">
                        Clear filters
                    </button>
                </>
            )}
        </div>
    )
}
