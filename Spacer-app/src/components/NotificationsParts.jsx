import { useEffect, useRef, useState } from "react"
import { NOTIFICATION_CATEGORIES, notificationTitle, notificationDetail, notificationIcon, isBlocking, isUnread, timeLabel } from "../notificationsView"

// Pieces of the Notifications page (design screen 8). They only render and
// report clicks; Notifications.jsx owns the data.

/** All / Blocking / Updates / Assignments / Mentions, each with its unread count. */
export function CategoryChips({ category, counts, onChange }) {
    return (
        <div role="group" aria-label="Show" className="flex items-center gap-2 overflow-x-auto scroll-hide -mx-4 px-4 md:mx-0 md:px-0">
            {NOTIFICATION_CATEGORIES.map((c) => {
                const isActive = category === c.id
                const count = counts[c.id] || 0
                return (
                    <button
                        key={c.id}
                        type="button"
                        aria-pressed={isActive}
                        aria-label={`${c.label}, ${count} unread`}
                        onClick={() => onChange(c.id)}
                        className={`shrink-0 flex items-center gap-1.5 h-8 px-3 rounded-lg border text-[12px] font-semibold transition-colors cursor-pointer ${isActive ? "border-accent-ink/50 bg-accent/10 text-white" : "border-line text-soft hover:text-white hover:bg-line/60"}`}
                    >
                        <span className={`material-symbols-outlined text-[16px] ${isActive ? "text-accent-ink" : "text-muted"}`} aria-hidden="true">{c.icon}</span>
                        {c.label}
                        <span className={`font-normal ${isActive ? "text-accent-ink" : "text-muted"}`} aria-hidden="true">({count})</span>
                    </button>
                )
            })}
        </div>
    )
}

/**
 * The ⋯ button and the list of options it shows (a plain disclosure: Tab
 * moves through the options, Escape closes it and returns to the button).
 * items: { label, icon, onClick, isChecked? }; isChecked makes it a toggle.
 */
export function OverflowMenu({ items }) {
    const [isOpen, setIsOpen] = useState(false)
    const ref = useRef(null)
    const buttonRef = useRef(null)
    useEffect(() => {
        if (!isOpen) return undefined
        const onDown = (e) => { if (!ref.current?.contains(e.target)) setIsOpen(false) }
        const onKey = (e) => {
            if (e.key !== "Escape") return
            setIsOpen(false)
            buttonRef.current?.focus()
        }
        document.addEventListener("mousedown", onDown)
        document.addEventListener("keydown", onKey)
        return () => {
            document.removeEventListener("mousedown", onDown)
            document.removeEventListener("keydown", onKey)
        }
    }, [isOpen])
    return (
        <div ref={ref} className="relative">
            <button ref={buttonRef} type="button" onClick={() => setIsOpen((v) => !v)} aria-expanded={isOpen} aria-controls="notifications-options" aria-label="More options" className="w-9 h-9 rounded-lg border border-line flex items-center justify-center text-muted hover:text-white hover:bg-line cursor-pointer">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">more_horiz</span>
            </button>
            {isOpen && (
                <div id="notifications-options" className="absolute right-0 top-11 z-30 w-56 rounded-lg border border-line bg-surface1 shadow-xl py-1">
                    {items.map((item) => (
                        <button
                            key={item.label}
                            type="button"
                            aria-pressed={item.isChecked}
                            onClick={() => { setIsOpen(false); buttonRef.current?.focus(); item.onClick() }}
                            className="w-full flex items-center gap-2 px-3 py-2 text-[12px] text-soft hover:text-white hover:bg-line/60 cursor-pointer text-left"
                        >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">{item.icon}</span>
                            <span className="flex-1">{item.label}</span>
                            {item.isChecked && <span className="material-symbols-outlined text-[16px] text-accent-ink" aria-hidden="true">check</span>}
                        </button>
                    ))}
                </div>
            )}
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
        ? "border-amber-400/30 bg-amber-500/[0.07]"
        : unread ? "border-line bg-panel" : "border-line/60 bg-panel/40"
    return (
        <li className={`group flex items-stretch rounded-xl border transition-colors hover:border-line-strong ${frame}`}>
            <button type="button" onClick={onOpen} disabled={isBusy} className="flex-1 min-w-0 flex items-start gap-3 px-3 py-3 text-left cursor-pointer disabled:cursor-wait">
                <span className={`w-9 h-9 shrink-0 rounded-lg border flex items-center justify-center ${isUrgent ? "border-amber-400/30 bg-amber-500/10 text-amber-400" : "border-line bg-raised text-muted"}`}>
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{notificationIcon(notification)}</span>
                </span>
                <span className="flex-1 min-w-0">
                    <span className={`block text-[13px] font-semibold ${unread ? "text-white" : "text-soft"}`}>
                        {unread && <span className="sr-only">Unread: </span>}
                        {title}
                    </span>
                    <span className="block text-[12px] text-muted mt-0.5 break-words">{notificationDetail(notification)}</span>
                </span>
                <span className="shrink-0 flex items-center gap-2 pt-0.5">
                    <span className="text-[11px] text-muted whitespace-nowrap">{timeLabel(notification.created_at, now)}</span>
                    <span className={`w-2 h-2 rounded-full ${unread ? "bg-white" : "bg-transparent"}`} aria-hidden="true" />
                </span>
            </button>
            <button
                type="button"
                onClick={onToggleRead}
                disabled={isBusy}
                aria-label={unread ? `Mark as read: ${title}` : `Mark as unread: ${title}`}
                title={unread ? "Mark as read" : "Mark as unread"}
                className="w-9 shrink-0 flex items-center justify-center rounded-r-xl text-muted hover:text-white hover:bg-line/50 opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer disabled:cursor-wait"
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
            <h2 className="text-[13px] font-semibold text-white mb-2">{heading}</h2>
            <ul className="space-y-2">{children}</ul>
        </section>
    )
}
