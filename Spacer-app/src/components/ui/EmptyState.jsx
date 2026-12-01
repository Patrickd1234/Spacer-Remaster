/**
 * What a list or panel shows when there's nothing in it (or it failed to
 * load: pass isError so screen readers hear it). `action` is usually a Button.
 * `isFramed` draws the card around it when it stands alone on a page.
 */
export function EmptyState({ icon = "inbox", title, description = null, action = null, isError = false, isFramed = false }) {
    const frame = isFramed ? "rounded-xl border border-dashed border-line bg-panel/60" : ""
    return (
        <div role={isError ? "alert" : undefined} className={`flex-1 flex flex-col items-center justify-center text-center gap-1 py-10 px-4 ${frame}`}>
            <span className={`w-10 h-10 mb-2 rounded-xl border flex items-center justify-center ${isError ? "border-danger/30 bg-danger/10 text-danger" : "border-line bg-raised text-muted"}`}>
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{icon}</span>
            </span>
            <p className="text-body font-semibold text-white">{title}</p>
            {description && <p className="text-ui text-muted max-w-sm">{description}</p>}
            {action && <div className="mt-3">{action}</div>}
        </div>
    )
}
