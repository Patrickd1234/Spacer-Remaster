import Select from "../../components/Select"
import { QUICK_FILTERS, GROUP_OPTIONS, SORT_OPTIONS, PRIORITY_ORDER, UNASSIGNED_FILTER, CLEARED_FILTERS, isFilteredView } from "../taskViews"
import { TASK_STATUSES } from "../../taskStatuses"
import { Button, Chip, SegmentedControl } from "../../components/ui"

// The project's task filter bar, the same on the board, the list and the
// timeline: search, assignee / status / priority filters (design screen 04),
// quick filters and the saved-views menu (passed in as `views`). On the Tasks
// tab it also has Board or List, grouping (list only) and sorting; the
// timeline (isTimeline) leaves those out. `onChange(changes)` updates the
// view. `people`: { id, name }[] to filter by.

const PRIORITY_LABELS = { urgent: "Urgent", high: "High", medium: "Medium", low: "Low" }

const selectClass = "h-8 bg-transparent border border-line hover:border-line-strong rounded-lg pl-2.5 pr-2 text-small font-semibold text-soft hover:text-white transition-colors focus:outline-none focus-visible:border-accent-ink/60"

const MODES = [
    { id: "board", label: "Board", icon: "view_kanban" },
    { id: "list", label: "List", icon: "view_list" },
]

export default function TaskViewToolbar({ view, onChange, views, shownCount, totalCount, departmentFilter, hasDepartments, people = [], isTimeline = false }) {
    const toggleQuick = (key) => onChange({ quick: view.quick.includes(key) ? view.quick.filter((k) => k !== key) : [...view.quick, key] })
    const isFiltered = isFilteredView(view)
    const filterClass = (isOn) => `${selectClass} ${isOn ? "border-accent-ink/60 text-white" : ""}`
    // A saved view may name someone no longer listed; keep them choosable
    const assigneeChoices = view.assignee && view.assignee !== UNASSIGNED_FILTER && !people.some((p) => String(p.id) === view.assignee)
        ? [...people, { id: view.assignee, name: "Someone" }]
        : people
    const groupChoices = GROUP_OPTIONS.filter((g) => g.key !== "department" || hasDepartments)

    return (
        <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
                {!isTimeline && <SegmentedControl label="Show tasks as" items={MODES} value={view.mode} onChange={(mode) => onChange({ mode })} />}
                <div className="relative flex-1 min-w-[10rem] max-w-xs">
                    <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-[16px] text-muted pointer-events-none" aria-hidden="true">search</span>
                    <input
                        id="task-filter"
                        type="search"
                        value={view.search}
                        maxLength={200}
                        onChange={(e) => onChange({ search: e.target.value })}
                        placeholder="Filter by title or key (F)"
                        aria-label="Filter tasks by title or key"
                        className="w-full h-8 bg-field border border-line rounded-lg pl-8 pr-2.5 text-ui text-white placeholder-muted focus:outline-none focus:border-accent-ink/60"
                    />
                </div>
                <Select value={view.assignee} onChange={(e) => onChange({ assignee: e.target.value })} aria-label="Filter by assignee" className={filterClass(view.assignee !== "")}>
                    <option value="">All assignees</option>
                    <option value={UNASSIGNED_FILTER}>Unassigned</option>
                    {assigneeChoices.map((p) => <option key={p.id} value={String(p.id)}>{p.name || "Someone"}</option>)}
                </Select>
                <Select value={view.status} onChange={(e) => onChange({ status: e.target.value })} aria-label="Filter by status" className={filterClass(view.status !== "")}>
                    <option value="">All statuses</option>
                    {TASK_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </Select>
                <Select value={view.priority} onChange={(e) => onChange({ priority: e.target.value })} aria-label="Filter by priority" className={filterClass(view.priority !== "")}>
                    <option value="">All priorities</option>
                    {PRIORITY_ORDER.map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
                </Select>
                {!isTimeline && view.mode === "list" && (
                    <Select value={view.groupBy} onChange={(e) => onChange({ groupBy: e.target.value })} aria-label="Group by" className={selectClass}>
                        {groupChoices.map((g) => <option key={g.key} value={g.key}>{g.key === "none" ? g.label : `Group: ${g.label}`}</option>)}
                    </Select>
                )}
                {!isTimeline && (
                    <Select value={view.sortBy} onChange={(e) => onChange({ sortBy: e.target.value })} aria-label="Sort by" className={selectClass}>
                        {SORT_OPTIONS.map((s) => <option key={s.key} value={s.key}>{`Sort: ${s.label}`}</option>)}
                    </Select>
                )}
                {views}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
                {departmentFilter}
                {QUICK_FILTERS.map((f) => (
                    <Chip key={f.key} isActive={view.quick.includes(f.key)} onClick={() => toggleQuick(f.key)}>{f.label}</Chip>
                ))}
                {isFiltered && (
                    <>
                        <span className="text-small text-muted tabular-nums ml-1" aria-live="polite">{shownCount} of {totalCount}</span>
                        <Button variant="ghost" size="sm" onClick={() => onChange(CLEARED_FILTERS)}>Clear</Button>
                    </>
                )}
            </div>
        </div>
    )
}
