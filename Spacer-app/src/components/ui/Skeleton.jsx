// Grey outlines of what's loading, so the page keeps its shape instead of
// showing a spinner. They pulse only when motion is allowed. Each group has
// one status label for screen readers (`label`, e.g. "Loading notifications").

/** One grey block; size it with className (e.g. "h-4 w-32"). */
export function Skeleton({ className = "" }) {
    return <span className={`block rounded-md bg-line motion-safe:animate-pulse ${className}`} aria-hidden="true" />
}

function Status({ label }) {
    return <span role="status" className="sr-only">{label}</span>
}

/** Rows like a list of notifications or activity: icon, title, one line. */
export function SkeletonRows({ count = 4, label = "Loading", isFramed = true }) {
    return (
        <div>
            <Status label={label} />
            <ul className="space-y-2" aria-hidden="true">
                {Array.from({ length: count }, (_, i) => (
                    <li key={i} className={`flex items-start gap-3 px-3 py-3 ${isFramed ? "rounded-xl border border-line bg-panel" : ""}`}>
                        <Skeleton className="w-9 h-9 rounded-lg shrink-0" />
                        <span className="flex-1 space-y-2 pt-0.5">
                            <Skeleton className={`h-3.5 ${i % 2 ? "w-1/3" : "w-2/5"}`} />
                            <Skeleton className={`h-3 ${i % 2 ? "w-2/3" : "w-1/2"}`} />
                        </span>
                        <Skeleton className="h-3 w-12 shrink-0" />
                    </li>
                ))}
            </ul>
        </div>
    )
}
