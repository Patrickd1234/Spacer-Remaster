import { useCallback, useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import Sidebar from "./partials/SidebarRouter"
import Header from "./partials/header"
import PlanetLoader from "./components/PlanetLoader"
import { getSessionUser } from "./supabase"
import { usePreferences } from "./PreferencesContext"
import {
    NOTIFICATIONS_PAGE_SIZE, fetchNotificationsPage, fetchUnreadTypes, setNotificationsRead,
    markAllNotificationsRead, subscribeToNotifications, personalNotificationPath, announceNotificationsRead,
    NOTIFICATIONS_READ_EVENT,
} from "./notifications"
import { NOTIFICATION_CATEGORIES, filterByCategory, unreadCounts, groupByDay, withReadState, withAllRead, mergeNewest, isUnread } from "./notificationsView"
import { CategoryChips, OverflowMenu, NotificationRow, DayGroup } from "./components/NotificationsParts"

const EMPTY_LIST = { rows: [], unread: [], hasMore: false, countError: null }

// The signed-in user's notifications: the first page, the unread types for
// the counts, and new ones as they arrive. `reload` starts over.
function useNotificationFeed() {
    const [userId, setUserId] = useState(null)
    const [list, setList] = useState(EMPTY_LIST)
    const [status, setStatus] = useState({ isLoading: true, error: null })
    const [version, setVersion] = useState(0)

    useEffect(() => {
        let active = true
        const load = async () => {
            const user = await getSessionUser()
            if (!active) return
            if (!user) { setStatus({ isLoading: false, error: "Sign in to see your notifications." }); return }
            setUserId(user.id)
            const [page, unread] = await Promise.all([fetchNotificationsPage(user.id), fetchUnreadTypes(user.id)])
            if (!active) return
            setList({
                rows: page.data,
                unread: unread.data,
                hasMore: page.data.length === NOTIFICATIONS_PAGE_SIZE,
                countError: unread.error ? "Couldn't count unread notifications; the numbers may be off." : null,
            })
            setStatus({ isLoading: false, error: page.error })
        }
        load()
        return () => { active = false }
    }, [version])

    useEffect(() => subscribeToNotifications(userId, (row) => {
        setList((prev) => ({
            ...prev,
            rows: mergeNewest(prev.rows, [row]),
            unread: isUnread(row) && !prev.unread.some((u) => String(u.id) === String(row.id)) ? [...prev.unread, { id: row.id, type: row.type }] : prev.unread,
        }))
    }), [userId])

    const reload = useCallback(() => {
        setStatus({ isLoading: true, error: null })
        setVersion((v) => v + 1)
    }, [])

    // The bell changed read state (on this page, the header is above it)
    useEffect(() => {
        const onRead = (event) => { if (event.detail?.source !== "page") reload() }
        window.addEventListener(NOTIFICATIONS_READ_EVENT, onRead)
        return () => window.removeEventListener(NOTIFICATIONS_READ_EVENT, onRead)
    }, [reload])
    return { userId, list, setList, status, reload }
}

// The list after marking `ids` read (readAt) or unread (null)
const markInList = (list, ids, readAt) => {
    const idSet = new Set(ids.map(String))
    const rows = withReadState(list.rows, ids, readAt)
    if (readAt) return { ...list, rows, unread: list.unread.filter((u) => !idSet.has(String(u.id))) }
    const added = list.rows.filter((n) => idSet.has(String(n.id)) && !list.unread.some((u) => String(u.id) === String(n.id)))
    return { ...list, rows, unread: [...list.unread, ...added.map((n) => ({ id: n.id, type: n.type }))] }
}

// The list after "Mark all as read" at readAt: unread ones that arrived later stay unread
const markAllInList = (list, readAt) => {
    const rows = withAllRead(list.rows, readAt)
    const stillUnread = new Set(rows.filter(isUnread).map((n) => String(n.id)))
    return { ...list, rows, unread: list.unread.filter((u) => stillUnread.has(String(u.id))) }
}

/**
 * Notifications (design screen 8): everything the app told you — blockers,
 * updates, assignments and mentions — newest first, grouped by day. Read
 * state is per account (notifications.read_at). Clicking one marks it read and
 * opens the task or project it's about.
 */
export default function NotificationsPage() {
    const navigate = useNavigate()
    const { preferences } = usePreferences()
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
    const [category, setCategory] = useState("all")
    const [isUnreadOnly, setIsUnreadOnly] = useState(false)
    const [busyId, setBusyId] = useState(null)
    const [isLoadingMore, setIsLoadingMore] = useState(false)
    const [message, setMessage] = useState(null)
    const { userId, list, setList, status, reload } = useNotificationFeed()

    const now = new Date()
    const counts = unreadCounts(list.unread)
    const visible = filterByCategory(list.rows, category, { isUnreadOnly })
    const groups = groupByDay(visible, now)
    const categoryLabel = NOTIFICATION_CATEGORIES.find((c) => c.id === category)?.label
    const isInAppOff = preferences?.notifications?.inApp === false
    const hasUnread = counts.all > 0 || list.rows.some(isUnread)

    // Shown at once; on failure only this row goes back
    const changeRead = async (notification, isRead) => {
        const previousReadAt = notification.read_at
        setBusyId(String(notification.id))
        setMessage(null)
        setList((prev) => markInList(prev, [notification.id], isRead ? new Date().toISOString() : null))
        const { error } = await setNotificationsRead([notification.id], { isRead })
        setBusyId(null)
        if (error) {
            setList((prev) => markInList(prev, [notification.id], previousReadAt))
            setMessage(error)
            return false
        }
        announceNotificationsRead("page")
        return true
    }
    const open = async (notification) => {
        if (isUnread(notification)) await changeRead(notification, true)
        setBusyId(String(notification.id))
        const path = await personalNotificationPath(notification)
        setBusyId(null)
        if (path) navigate(path)
        else setMessage("That item is no longer available.")
    }
    const markAll = async () => {
        setMessage(null)
        const { readAt, error } = await markAllNotificationsRead(userId)
        if (error) { setMessage(error); return }
        setList((prev) => markAllInList(prev, readAt))
        announceNotificationsRead("page")
    }
    const loadMore = async () => {
        const last = list.rows[list.rows.length - 1]
        setIsLoadingMore(true)
        const page = await fetchNotificationsPage(userId, { after: last })
        setIsLoadingMore(false)
        if (page.error) { setMessage(page.error); return }
        setList((prev) => ({ ...prev, rows: mergeNewest(prev.rows, page.data), hasMore: page.data.length === NOTIFICATIONS_PAGE_SIZE }))
    }

    const menu = [
        { label: "Show unread only", icon: "filter_list", isChecked: isUnreadOnly, onClick: () => setIsUnreadOnly((v) => !v) },
        { label: "Refresh", icon: "refresh", onClick: reload },
        { label: "Notification settings", icon: "settings", onClick: () => navigate("/settings") },
    ]
    const emptyText = isUnreadOnly
        ? (category === "all" ? "You're all caught up." : `No unread notifications in ${categoryLabel}.`)
        : (category === "all" ? "No notifications yet. Updates, blockers and assignments will show up here." : `Nothing in ${categoryLabel} yet.`)

    return (
        <div className="bg-canvas text-soft min-h-screen font-sans flex antialiased">
            <Sidebar onCollapsedChange={setSidebarCollapsed} />
            <div className="flex-1 flex flex-col min-w-0">
                <Header />
                <main className={`${sidebarCollapsed ? "md:ml-[72px]" : "md:ml-[260px]"} flex-1 flex flex-col transition-all duration-300 ease-out`}>
                    <div className="p-4 md:p-8 space-y-6 max-w-[1100px] w-full mx-auto">
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <h1 className="text-xl font-bold text-white">Notifications</h1>
                                <p className="text-[13px] text-muted mt-1">Project updates, blockers, and dependency changes.</p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                <button type="button" onClick={markAll} disabled={!userId || !hasUnread} className="flex items-center gap-1.5 h-9 px-3 rounded-lg border border-line text-[12px] font-semibold text-soft hover:text-white hover:bg-line disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer">
                                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">done_all</span>
                                    <span className="hidden sm:inline">Mark all as read</span>
                                    <span className="sm:hidden">Read all</span>
                                </button>
                                <OverflowMenu items={menu} />
                            </div>
                        </div>

                        <CategoryChips category={category} counts={counts} onChange={setCategory} />

                        {isInAppOff && (
                            <p className="text-[12px] text-muted">In-app notifications are off in Settings, so the bell stays quiet. They&apos;re still listed here.</p>
                        )}
                        {message && <p role="alert" className="text-[12px] text-red-400">{message}</p>}
                        {list.countError && <p className="text-[12px] text-amber-300">{list.countError}</p>}

                        {status.isLoading ? (
                            <div className="flex items-center justify-center py-16 text-sm text-muted">
                                <PlanetLoader className="text-[16px] mr-2" />
                                Loading notifications…
                            </div>
                        ) : status.error ? (
                            <div className="rounded-xl border border-line bg-panel p-md text-sm text-muted flex items-center justify-between gap-3">
                                <span>{status.error}</span>
                                <button type="button" onClick={reload} className="h-8 px-3 rounded-lg border border-line text-[12px] font-semibold text-soft hover:text-white hover:bg-line cursor-pointer">Try again</button>
                            </div>
                        ) : (
                            <div className="space-y-6">
                                {groups.length === 0 && <p className="rounded-xl border border-line bg-panel p-md text-sm text-muted">{emptyText}</p>}
                                {groups.map((group) => (
                                    <DayGroup key={group.key} heading={group.heading}>
                                        {group.items.map((n) => (
                                            <NotificationRow
                                                key={n.id}
                                                notification={n}
                                                now={now}
                                                isBusy={busyId === String(n.id)}
                                                onOpen={() => open(n)}
                                                onToggleRead={() => changeRead(n, isUnread(n))}
                                            />
                                        ))}
                                    </DayGroup>
                                ))}
                                {list.hasMore && (
                                    <div className="flex justify-center">
                                        <button type="button" onClick={loadMore} disabled={isLoadingMore} className="h-9 px-4 rounded-lg border border-line text-[12px] font-semibold text-soft hover:text-white hover:bg-line disabled:opacity-50 cursor-pointer">
                                            {isLoadingMore ? "Loading…" : "Show older notifications"}
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </main>
            </div>
        </div>
    )
}
