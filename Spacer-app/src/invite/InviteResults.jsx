import PlanetLoader from "../components/PlanetLoader"

const LOOK = {
    added: { icon: "check_circle", tone: "text-success" },
    invited: { icon: "mark_email_read", tone: "text-success" },
    already: { icon: "info", tone: "text-muted" },
    other_org: { icon: "block", tone: "text-warning" },
    rate_limited: { icon: "schedule", tone: "text-warning" },
    skipped: { icon: "remove_circle", tone: "text-muted" },
    forbidden: { icon: "block", tone: "text-danger" },
    failed: { icon: "error", tone: "text-danger" },
}

/**
 * One row per person being sent: a spinner until their answer arrives, then
 * what happened. rows: [{ email, name, state?, message? }] (no state yet = sending).
 */
export default function InviteResults({ rows }) {
    return (
        <ul className="divide-y divide-line rounded-xl border border-line bg-canvas" aria-live="polite">
            {rows.map((row) => {
                const look = row.state ? LOOK[row.state] || LOOK.failed : null
                return (
                    <li key={row.email} className="flex items-center gap-3 px-3 py-2.5">
                        {look
                            ? <span className={`material-symbols-outlined text-[20px] ${look.tone}`} aria-hidden="true">{look.icon}</span>
                            : <PlanetLoader className="w-5 h-5" />}
                        {/* The answer sits beside the person, or under them on a phone */}
                        <span className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center sm:gap-3">
                            <span className="min-w-0 flex-1">
                                <span className="block truncate text-ui text-white">{row.name || row.email}</span>
                                {row.name && <span className="block truncate text-caption text-muted">{row.email}</span>}
                            </span>
                            <span className={`text-small sm:text-right sm:shrink-0 sm:max-w-[55%] ${look ? look.tone : "text-muted"}`}>{row.message || "Sending…"}</span>
                        </span>
                    </li>
                )
            })}
        </ul>
    )
}
