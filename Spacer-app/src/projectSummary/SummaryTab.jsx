import PersonPhoto from "../avatars/PersonPhoto"
import { EmptyState, InfoTip } from "../components/ui"
import SummaryActivity from "./SummaryActivity"
import { RECENT_DAYS, recentCounts, statusSegments, priorityBreakdown, workload } from "./projectSummary"

// A project's Summary tab, laid out like Jira's project summary: four numbers
// for the last week, then where the work stands, recent activity, priorities
// and who has the open work. Numbers in projectSummary.js (tested);
// docs/DESIGN_SYSTEM.md, "Project summary".

// Status roles from the design system; each tile says what its number means in words too
const TILES = [
    { key: "completed", icon: "task_alt", tone: "text-success bg-success/10", label: "completed", when: `in the last ${RECENT_DAYS} days`, help: "summary-completed" },
    { key: "created", icon: "add_task", tone: "text-info bg-info/10", label: "created", when: `in the last ${RECENT_DAYS} days`, help: "summary-created" },
    { key: "dueSoon", icon: "event_upcoming", tone: "text-warning bg-warning/15", label: "due soon", when: `in the next ${RECENT_DAYS} days`, help: "summary-due-soon" },
    { key: "overdue", icon: "running_with_errors", tone: "text-danger bg-danger/10", label: "overdue", when: "past their due date", help: "summary-overdue" },
]

const percentOf = (count, total) => (total ? Math.round((count / total) * 100) : 0)

export default function SummaryTab({ description, tasks, columns, people, activity }) {
    const counts = recentCounts(tasks)
    return (
        <div className="space-y-6">
            {description && <p className="max-w-3xl text-body text-soft leading-relaxed">{description}</p>}

            <ul className="grid grid-cols-2 lg:grid-cols-4 gap-3" aria-label={`The last and next ${RECENT_DAYS} days`}>
                {TILES.map((tile) => (
                    <li key={tile.key} className="relative rounded-xl border border-line bg-panel px-4 py-3.5 flex items-center gap-3 min-w-0">
                        <span className={`w-9 h-9 shrink-0 rounded-lg flex items-center justify-center ${tile.tone}`} aria-hidden="true">
                            <span className="material-symbols-outlined text-[20px]">{tile.icon}</span>
                        </span>
                        <div className="min-w-0 pr-2">
                            <p className="text-ui text-white truncate"><span className="text-large font-semibold tabular-nums">{counts[tile.key]}</span> {tile.label}</p>
                            <p className="text-caption text-muted truncate">{tile.when}</p>
                        </div>
                        <InfoTip topic={tile.help} size="sm" className="absolute top-2 right-2" />
                    </li>
                ))}
            </ul>

            {/* Two stacked columns, so a short panel doesn't leave a gap beside a tall one */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
                <div className="space-y-6 min-w-0">
                    <Panel title="Status overview" help="summary-status" description="Where the project's tasks stand, by board column.">
                        <StatusOverview tasks={tasks} columns={columns} />
                    </Panel>
                    <Panel title="Priority breakdown" description="All of the project's tasks by priority.">
                        {tasks.length === 0
                            ? <NoTasks />
                            : <BarList labelClass="w-24" rows={priorityBreakdown(tasks).map((p) => ({ key: p.id, label: p.label, count: p.count }))} total={tasks.length} />}
                    </Panel>
                </div>
                <div className="space-y-6 min-w-0">
                    <Panel title="Recent activity" description="What people did on this project lately.">
                        <div className="max-h-[420px] overflow-y-auto pr-1 -mr-1">
                            <SummaryActivity entries={activity} />
                        </div>
                    </Panel>
                    <Panel title="Team workload" help="summary-workload" description="Who has the open tasks.">
                        <Workload tasks={tasks} people={people} />
                    </Panel>
                </div>
            </div>
        </div>
    )
}

function Panel({ title, description, help = null, children }) {
    return (
        <section className="rounded-xl border border-line bg-panel" aria-label={title}>
            <div className="px-5 pt-4 pb-3">
                <div className="flex items-center gap-1.5">
                    <h3 className="text-large font-semibold text-white">{title}</h3>
                    {help && <InfoTip topic={help} />}
                </div>
                <p className="text-small text-muted mt-0.5">{description}</p>
            </div>
            <div className="px-5 pb-5">{children}</div>
        </section>
    )
}

const NoTasks = () => <EmptyState icon="checklist" title="No tasks yet" description="Add tasks on the Orbit tab and this fills in." />

// One bar split by column; the list under it carries the names and numbers,
// so the colours are never the only way to read it
function StatusOverview({ tasks, columns }) {
    if (tasks.length === 0) return <NoTasks />
    const segments = statusSegments(tasks, columns)
    const done = tasks.filter((t) => t.status === "done").length
    return (
        <div className="space-y-4">
            <p className="text-ui text-soft">
                <span className="text-hero font-semibold text-white tabular-nums align-middle">{percentOf(done, tasks.length)}%</span>
                <span className="ml-2 align-middle">done · {tasks.length} task{tasks.length === 1 ? "" : "s"}</span>
            </p>
            {/* gap-0.5 leaves a 2px panel-coloured gap between segments */}
            <div className="flex h-2.5 gap-0.5 rounded-full overflow-hidden bg-line/60" role="img" aria-label={segments.map((s) => `${s.label} ${s.count}`).join(", ")}>
                {segments.filter((s) => s.count > 0).map((s) => (
                    <span key={s.key} className={`${s.dot} h-full`} style={{ width: `${(s.count / tasks.length) * 100}%` }} title={`${s.label}: ${s.count}`} />
                ))}
            </div>
            <ul className="divide-y divide-line">
                {segments.map((s) => (
                    <li key={s.key} className="flex items-center gap-2.5 py-2 text-ui">
                        <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${s.dot}`} aria-hidden="true" />
                        <span className="flex-1 min-w-0 truncate text-soft">{s.label}</span>
                        <span className="text-white font-medium tabular-nums">{s.count}</span>
                        <span className="w-10 text-right text-caption text-muted tabular-nums">{percentOf(s.count, tasks.length)}%</span>
                    </li>
                ))}
            </ul>
        </div>
    )
}

// Rows of label, bar and count in one hue: a single series needs no legend.
// labelClass sets the label column's width (short priorities, longer names).
function BarList({ rows, total, labelClass = "w-32 sm:w-44", renderLabel = (row) => row.label }) {
    return (
        <ul className="space-y-2.5">
            {rows.map((row) => {
                const percent = percentOf(row.count, total)
                return (
                    <li key={row.key ?? "none"} className="flex items-center gap-3 text-ui" title={`${row.label}: ${row.count} (${percent}%)`}>
                        <span className={`${labelClass} shrink-0 min-w-0 truncate text-soft`}>{renderLabel(row)}</span>
                        <span className="flex-1 min-w-0 h-2 rounded bg-line/60 overflow-hidden" aria-hidden="true">
                            <span className="block h-full rounded bg-info" style={{ width: `${percent}%` }} />
                        </span>
                        <span className="w-8 shrink-0 text-right text-white font-medium tabular-nums">{row.count}</span>
                    </li>
                )
            })}
        </ul>
    )
}

function Workload({ tasks, people }) {
    const rows = workload(tasks, people)
    if (rows.length === 0) {
        return <EmptyState icon="done_all" title="No open tasks" description={tasks.length ? "Everything here is done." : "Tasks assigned to people show up here."} />
    }
    const open = rows.reduce((sum, row) => sum + row.count, 0)
    return (
        <BarList
            rows={rows.map((row) => ({ key: row.id, label: row.name, count: row.count, id: row.id }))}
            total={open}
            renderLabel={(row) => (
                <span className="flex items-center gap-2 min-w-0">
                    <span className="w-6 h-6 shrink-0 rounded-full overflow-hidden bg-line flex items-center justify-center text-micro font-semibold text-muted uppercase">
                        {row.id === null
                            ? <span className="material-symbols-outlined text-[14px]" aria-hidden="true">person_off</span>
                            : <PersonPhoto userId={row.id} fallback={row.label.charAt(0)} />}
                    </span>
                    <span className="truncate">{row.label}</span>
                </span>
            )}
        />
    )
}
