import { IconButton } from "../../components/ui"
import { initialsOf } from "../templateRecordView"

/** A page's top: back, the icon tile, title and one line under it, actions on the right */
// imageUrl: the record's own picture (a campaign's cover) in place of the icon
export function RecordPageTop({ icon, title, description = null, onBack, backLabel = "Back", actions = null, avatarName = null, meta = null, imageUrl = null }) {
    return (
        <div className="flex flex-wrap items-start gap-3">
            <IconButton icon="arrow_back" label={backLabel} onClick={onBack} />
            {imageUrl
                ? <img src={imageUrl} alt="" className="w-12 h-12 shrink-0 rounded-xl object-cover border border-line" />
                : avatarName
                ? <RecordAvatar name={avatarName} size="lg" />
                : (
                    <span className="w-12 h-12 shrink-0 rounded-xl bg-violet-500/15 text-violet-300 flex items-center justify-center">
                        <span className="material-symbols-outlined text-[26px]" aria-hidden="true">{icon}</span>
                    </span>
                )}
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h1 className="text-display font-semibold text-white tracking-tight leading-tight">{title}</h1>
                    {meta}
                </div>
                {description && <p className="text-ui text-muted mt-1">{description}</p>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
        </div>
    )
}

/** A panel with an optional icon, title and one line under it */
export function PageCard({ icon = null, title = null, description = null, action = null, children, className = "" }) {
    return (
        <section className={`rounded-xl border border-line bg-panel p-5 ${className}`}>
            {title && (
                <div className="flex items-start gap-2 mb-4">
                    {icon && <span className="material-symbols-outlined text-[18px] text-soft mt-0.5" aria-hidden="true">{icon}</span>}
                    <div className="min-w-0 flex-1">
                        <h2 className="text-large font-semibold text-white">{title}</h2>
                        {description && <p className="text-caption text-muted mt-0.5">{description}</p>}
                    </div>
                    {action}
                </div>
            )}
            {children}
        </section>
    )
}

/** Initials on a violet disc */
export function RecordAvatar({ name, size = "md" }) {
    const box = size === "lg" ? "w-12 h-12 text-large" : size === "sm" ? "w-8 h-8 text-caption" : "w-10 h-10 text-ui"
    return (
        <span aria-hidden="true" className={`${box} shrink-0 rounded-xl bg-violet-500/80 text-[#ffffff] font-semibold flex items-center justify-center`}>
            {initialsOf(name)}
        </span>
    )
}

/** Label and value rows, two columns on wider screens */
export function DetailList({ items }) {
    return (
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
            {items.map(({ key, label, value, isWide }) => (
                <div key={key} className={`grid grid-cols-[minmax(0,9rem)_1fr] gap-3 text-ui ${isWide ? "sm:col-span-2" : ""}`}>
                    <dt className="text-muted">{label}</dt>
                    <dd className="text-soft min-w-0 break-words">{value}</dd>
                </div>
            ))}
        </dl>
    )
}
