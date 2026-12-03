import PersonPhoto from "../avatars/PersonPhoto"
import { EmptyState } from "../components/ui"
import { groupActivityByDay } from "./projectSummary"

// What a project's activity entry says after the person's name. Names and
// titles are emphasised in the text colour, not a status or accent colour.
const Strong = ({ children }) => <span className="font-medium text-white">{children}</span>
const Tag = ({ children }) => <span className="inline-flex items-center h-5 px-1.5 rounded border border-line text-caption text-soft capitalize">{children}</span>

const DEPARTMENT_VERBS = {
    department_invited: "invited",
    department_joined: "accepted the invite for",
    department_declined: "declined the invite for",
    department_added: "added",
    department_removed: "removed",
}

const SENTENCES = {
    created: (s, entry) => entry.entity_type === "project"
        ? <>created the project <Strong>{s.project_name}</Strong></>
        : <>created <Strong>{s.title}</Strong></>,
    updated: (s) => <>updated <Strong>{s.title}</Strong></>,
    member_added: (s) => <>added <Strong>{s.name || "a member"}</Strong> to the project</>,
    deleted: (s) => <>deleted <Strong>{s.title}</Strong></>,
    status_changed: (s) => <>moved <Strong>{s.title}</Strong> to <Tag>{String(s.status || "").replaceAll("_", " ")}</Tag></>,
    priority_changed: (s) => <>set <Strong>{s.title}</Strong> to <Tag>{s.priority}</Tag> priority</>,
    file_added: (s) => <>uploaded <Strong>{s.name}</Strong></>,
    file_removed: (s) => <>deleted the file <Strong>{s.name}</Strong></>,
    // A template record's files (migration 20261202130000)
    file_renamed: (s) => <>renamed <Strong>{s.old_name}</Strong> to <Strong>{s.name}</Strong></>,
    file_moved: (s) => <>moved <Strong>{s.name}</Strong> {s.folder ? <>to <Strong>{s.folder}</Strong></> : "out of its folder"}</>,
    sprint_started: (s) => (
        <>started <Strong>{s.name}</Strong> with {s.totalTasks} task{s.totalTasks === 1 ? "" : "s"}{s.committedPoints > 0 && ` (${s.committedPoints} pts)`}</>
    ),
    sprint_completed: (s) => (
        <>completed {s.name ? <Strong>{s.name}</Strong> : "a sprint"} with {s.completionPercent}% done ({s.completedCount}/{s.totalTasks} tasks)</>
    ),
    department_nudged: (s) => <>nudged <Strong>{s.department || "a department"}</Strong> about this project</>,
    ...Object.fromEntries(Object.entries(DEPARTMENT_VERBS).map(([action, verb]) => [
        action,
        (s) => <>{verb} <Strong>{s.department || "a department"}</Strong>{action === "department_invited" ? " to work on this project" : ""}</>,
    ])),
}

const timeOfDay = (value) => new Date(value).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })

/** The project's recent activity, grouped by day like Jira's activity stream. */
export default function SummaryActivity({ entries }) {
    const known = entries.filter((entry) => SENTENCES[entry.action])
    if (known.length === 0) {
        return <EmptyState icon="history" title="No activity yet" description="Changes to tasks, files and departments show up here." />
    }
    return (
        <div className="space-y-4">
            {groupActivityByDay(known).map((day) => (
                <section key={day.key} aria-label={day.label}>
                    <h4 className="text-caption font-semibold uppercase tracking-wider text-faint mb-1.5">{day.label}</h4>
                    <ul className="space-y-0.5">
                        {day.items.map((entry) => (
                            <li key={entry.id} className="flex items-start gap-2.5 py-1.5">
                                <span className="w-6 h-6 mt-px shrink-0 rounded-full overflow-hidden bg-line flex items-center justify-center text-micro font-semibold text-muted uppercase">
                                    <PersonPhoto userId={entry.actor_id} fallback={entry.actor?.name?.charAt(0) || "?"} />
                                </span>
                                <p className="flex-1 min-w-0 text-ui text-soft leading-snug break-words">
                                    <Strong>{entry.actor?.name || "Someone"}</Strong>{" "}
                                    {SENTENCES[entry.action](entry.new_state || {}, entry)}
                                </p>
                                <time dateTime={entry.created_at} className="text-caption text-faint shrink-0 tabular-nums pt-0.5">{timeOfDay(entry.created_at)}</time>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </div>
    )
}
