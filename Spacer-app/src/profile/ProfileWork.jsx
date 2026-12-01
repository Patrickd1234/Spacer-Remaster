import { EmptyState, Skeleton } from "../components/ui"

const STATS = [
    { key: "projects", label: "Projects" },
    { key: "openTasks", label: "Open tasks" },
    { key: "doneTasks", label: "Completed" },
    { key: "memberSince", label: "Member since" },
]

/** Your work at a glance: one strip of numbers, then what you did lately. */
export default function ProfileWork({ summary }) {
    return (
        <div className="space-y-6">
            {/* The 1px gaps show the line colour behind the cells: hairlines that work on 2 or 4 columns */}
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px rounded-xl border border-line bg-line overflow-hidden">
                {STATS.map((stat) => (
                    <div key={stat.key} className="bg-panel px-4 py-3.5 min-w-0">
                        <dt className="text-small text-muted">{stat.label}</dt>
                        <dd className="text-heading font-semibold text-white mt-0.5 truncate">
                            {summary ? summary.stats[stat.key] ?? "–" : <Skeleton className="h-6 w-12 mt-1" />}
                        </dd>
                    </div>
                ))}
            </dl>

            <section aria-labelledby="profile-activity-title" className="space-y-2">
                <h2 id="profile-activity-title" className="text-small font-semibold text-soft">Recent activity</h2>
                <ActivityList summary={summary} />
            </section>
        </div>
    )
}

function ActivityList({ summary }) {
    if (!summary) {
        return (
            <div className="rounded-xl border border-line bg-panel divide-y divide-line">
                {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="px-4 py-3 flex items-center gap-3">
                        <Skeleton className="w-7 h-7 rounded-md shrink-0" />
                        <Skeleton className="h-3.5 flex-1 max-w-xs" />
                    </div>
                ))}
            </div>
        )
    }
    if (summary.activityError) return <EmptyState isError isFramed title="Couldn't load your activity." description="Reload the page to try again." />
    if (summary.activity.length === 0) {
        return <EmptyState icon="history" isFramed title="No activity yet" description="Create or update a task and it shows up here." />
    }
    return (
        <ul className="rounded-xl border border-line bg-panel divide-y divide-line">
            {summary.activity.map((item) => (
                <li key={item.id} className="px-4 py-3 flex items-center gap-3 min-w-0">
                    <span className="w-7 h-7 shrink-0 rounded-md bg-line/60 flex items-center justify-center text-muted" aria-hidden="true">
                        <span className="material-symbols-outlined text-[16px]">{item.icon}</span>
                    </span>
                    <p className="flex-1 min-w-0 text-ui text-white truncate">{item.title}</p>
                    {item.badge && <span className="hidden sm:inline text-caption font-medium text-muted shrink-0">{item.badge}</span>}
                    <span className="text-caption text-faint shrink-0 tabular-nums">{item.time}</span>
                </li>
            ))}
        </ul>
    )
}
