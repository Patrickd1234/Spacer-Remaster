import { Chip } from "./ui"
import { NOTIFICATION_CATEGORIES, notificationTitle, notificationDetail, notificationIcon, isBlocking, isUnread, timeLabel } from "../notificationsView"

// Pieces of the Notifications page (design screen 8). They only render and
// report clicks; NotificationsPage.jsx owns the data.

/** All / Blocking / Updates / Assignments / Mentions, each with its unread count. */
export function CategoryChips({ category, counts, onChange }) {
    return (
        <div role="group" aria-label="Show" className="flex items-center gap-2 overflow-x-auto scroll-hide -mx-4 px-4 md:mx-0 md:px-0">
            {NOTIFICATION_CATEGORIES.map((c) => {
                const count = counts[c.id] || 0
                return (
                    <Chip key={c.id} isActive={category === c.id} onClick={() => onChange(c.id)} icon={c.icon} count={count} label={`${c.label}, ${count} unread`}>
                        {c.label}
                    </Chip>
                )
            })}
        </div>
    )
}

/**
 * One notification: icon, title, what happened, when, and an unread dot.
 * Clicking opens what it's about; the side button toggles read.
 * An unread blocker is tinted amber; nothing else is coloured.
 */
export function NotificationRow({ notification, now, isBusy, onOpen, onToggleRead }) {
    const unread = isUnread(notification)
    const isUrgent = unread && isBlocking(notification)
    const title = notificationTitle(notification)
    const frame = isUrgent
        ? "border-warning/25 bg-warning/[0.07] hover:bg-warning/[0.11] hover:border-warning/40"
        : unread
            ? "border-line/70 bg-panel/90 hover:bg-surface2/80 hover:border-line-strong shadow-sm"
            : "border-transparent bg-panel/35 hover:bg-panel/70 hover:border-line/60"
    const iconTone = isUrgent
        ? "bg-warning/15 text-warning"
        : unread
            ? "bg-[var(--primary-color)]/15 text-accent-ink"
            : "bg-white/[0.05] text-muted"
    return (
        <li className={`group flex items-center rounded-2xl border transition-all duration-200 ease-out ${frame}`}>
            <button
                type="button"
                onClick={onOpen}
                disabled={isBusy}
                className="flex-1 min-w-0 flex items-start gap-3.5 px-4 py-3.5 text-left cursor-pointer disabled:cursor-wait active:scale-[0.995] transition-transform duration-150"
            >
                <span className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center transition-colors duration-200 ${iconTone}`}>
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{notificationIcon(notification)}</span>
                </span>
                <span className="flex-1 min-w-0">
                    <span className={`block text-ui leading-snug ${unread ? "font-semibold text-white" : "font-medium text-soft"}`}>
                        {unread && <span className="sr-only">Unread: </span>}
                        {title}
                    </span>
                    <span className="block text-small text-muted mt-0.5 leading-relaxed break-words">{notificationDetail(notification)}</span>
                </span>
                <span className="shrink-0 flex items-center gap-2.5 pt-0.5">
                    <span className="text-caption text-muted/85 whitespace-nowrap">{timeLabel(notification.created_at, now)}</span>
                    <span
                        className={`w-2 h-2 rounded-full transition-all duration-200 ${
                            unread
                                ? isUrgent
                                    ? "bg-warning ring-4 ring-warning/15"
                                    : "bg-[var(--primary-color)] ring-4 ring-[var(--primary-color)]/15"
                                : "bg-transparent"
                        }`}
                        aria-hidden="true"
                    />
                </span>
            </button>
            <button
                type="button"
                onClick={onToggleRead}
                disabled={isBusy}
                aria-label={unread ? `Mark as read: ${title}` : `Mark as unread: ${title}`}
                title={unread ? "Mark as read" : "Mark as unread"}
                className="w-8 h-8 mr-2.5 shrink-0 flex items-center justify-center rounded-full text-muted hover:text-white hover:bg-white/10 opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 transition-all duration-200 cursor-pointer disabled:cursor-wait"
            >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">{unread ? "done" : "mark_email_unread"}</span>
            </button>
        </li>
    )
}

/** A day's notifications under its heading ("Today", "Yesterday", …). */
export function DayGroup({ heading, children }) {
    return (
        <section aria-label={heading}>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted px-1 mb-2.5">{heading}</h2>
            <ul className="space-y-2">{children}</ul>
        </section>
    )
}
