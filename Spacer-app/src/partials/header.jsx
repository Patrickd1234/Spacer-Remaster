import { useState, useEffect, useRef, useMemo } from "react";
import CommandPalette from "../search/CommandPalette";
import { OPEN_PALETTE_EVENT, TOGGLE_NAV_EVENT } from "../appEvents";
import { useNavigate } from "react-router-dom";
import { getSessionUser } from "../supabase";
import {
    fetchNotificationActivities,
    fetchOpenAssignedTasks,
    fetchPersonalNotifications,
    personalNotificationPath,
    loadReadState,
    isActivityRead,
    markActivityRead,
    markAllActivitiesRead,
    setNotificationsRead,
    markAllNotificationsRead,
    NOTIFICATIONS_READ_EVENT,
    announceNotificationsRead,
} from "../notifications";
import { notificationDetail } from "../notificationsView";
import { buildTaskReminders } from "../taskReminders";
import { usePreferences } from "../PreferencesContext";
import { useRole } from "../RoleContext";
import CreateMenu from "./CreateMenu";
import { SkeletonRows } from "../components/ui";
import ThemeToggle from "./ThemeToggle";

// `breadcrumb` ({ icon, label }) is optional; pages that show their own keep it off.
// The header sits under the fixed sidebar, so `insetLeft` (px) moves the breadcrumb clear of it.
// Second line and icon for notifications the database wrote for this user
const PERSONAL_MESSAGES = {
    assignment: "A task was assigned to you.",
    project_added: "You can now see this project's tasks and files.",
    status_change: "A task you created changed status.",
    mention: "You were mentioned.",
    meeting_invite: "Open your calendar for the details.",
    comment: "Open the task to read and reply.",
    task_blocked: "Another department is waiting on your department's task.",
    task_unblocked: "The task you were waiting on is done.",
    department_nudge: "Your department is holding up a project.",
    department_invite: "Accept or decline it on your Home page.",
    department_invite_reply: "See the project's Departments tab.",
    department_holdup: "Another department is waiting on this task.",
    deadline_changed: "A due date you work to changed.",
}
const PERSONAL_ICONS = { assignment: "assignment_ind", project_added: "group_add", status_change: "sync", mention: "alternate_email", meeting_invite: "event", comment: "chat_bubble", task_blocked: "hourglass_top", task_unblocked: "lock_open", department_nudge: "campaign", department_invite: "handshake", department_invite_reply: "handshake", department_holdup: "hourglass_top", deadline_changed: "calendar_month" }

function Header({ breadcrumb = null, insetLeft = 0 }) {
    const { isSuperAdmin, isAdmin, roleLoading, canAnywhere } = useRole();
    const navigate = useNavigate();
    const [showNotifications, setShowNotifications] = useState(() => {
        if (typeof window === "undefined") return false;
        const autoOpen = localStorage.getItem("autoOpenNotificationsAfterLogin");
        if (autoOpen === "true") {
            localStorage.removeItem("autoOpenNotificationsAfterLogin");
            return true;
        }
        return false;
    });
    const [activities, setActivities] = useState([]);
    const [reminders, setReminders] = useState([]);
    const [personal, setPersonal] = useState([]);
    const [notifyUserId, setNotifyUserId] = useState(null);
    const [readState, setReadState] = useState({ lastReadAt: null, ids: [] });
    const [notificationsLoading, setNotificationsLoading] = useState(false);
    // Bumped when the Notifications page changes read state, so the badge follows
    // (the bell's own changes are already in its state)
    const [readVersion, setReadVersion] = useState(0);
    
    const notificationRef = useRef(null);
    const { preferences } = usePreferences();

    const formatTime = (value) => {
        if (!value) return "Just now";
        const diffInSeconds = Math.floor((Date.now() - new Date(value).getTime()) / 1000);
        if (diffInSeconds < 60) return "Just now";
        if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
        if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
        return `${Math.floor(diffInSeconds / 86400)}d ago`;
    };

    useEffect(() => {
        const onRead = (event) => { if (event.detail?.source !== "bell") setReadVersion((v) => v + 1); };
        window.addEventListener(NOTIFICATIONS_READ_EVENT, onRead);
        return () => window.removeEventListener(NOTIFICATIONS_READ_EVENT, onRead);
    }, []);

    // Handle outside click for the notification dropdown
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (notificationRef.current && !notificationRef.current.contains(event.target)) {
                setShowNotifications(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const formatActivityTitle = (activity) => {
        const actorName = activity.actor?.name || "Someone";
        const subject = activity.new_state?.title || activity.new_state?.project_name || "an item";

        switch (activity.action) {
            case "login":
                return `${actorName} just logged in`;
            case "signup":
                return `${actorName} just signed up`;
            case "created":
                return `${actorName} created ${subject}`;
            case "deleted":
                return `${actorName} removed ${subject}`;
            case "status_changed":
                return `${actorName} updated ${subject}`;
            case "commented":
                return `${actorName} commented on ${subject}`;
            case "invited":
                return `${actorName} added ${activity.new_state?.email || "someone"} to ${activity.new_state?.team_name || "a department"}`;
            default:
                return `${actorName} performed an action`;
        }
    };

    const inAppEnabled = preferences?.notifications?.inApp !== false;
    // Settings → "Task Assignments & Due Dates" also turns the daily/deadline reminders off
    const remindersEnabled = preferences?.notifications?.taskAssigned !== false;

    // Activity scoped to this user: members see what concerns them, admins also
    // see their departments, super admins see everything (see notifications.js).
    // Loads on every page once the role is known (so the badge count is there
    // straight away), again if the role or reminder setting changes, and
    // refreshes whenever the panel opens. Only a finished load counts: a load
    // cut short by a role update must not stop the next one.
    const loadedNotificationsKeyRef = useRef(null);
    useEffect(() => {
        if (!inAppEnabled || roleLoading) return;
        const loadKey = `${isSuperAdmin}|${isAdmin}|${remindersEnabled}|${readVersion}`;
        if (loadedNotificationsKeyRef.current === loadKey && !showNotifications) return;

        let cancelled = false;
        const loadNotifications = async () => {
            const sessionUser = await getSessionUser();
            if (cancelled) return;
            if (!sessionUser) {
                setActivities([]);
                setReminders([]);
                setPersonal([]);
                return;
            }
            setNotificationsLoading(true);
            setNotifyUserId(sessionUser.id);
            setReadState(loadReadState(sessionUser.id));
            try {
                const [{ data, error }, assigned, mine] = await Promise.all([
                    fetchNotificationActivities({
                        userId: sessionUser.id,
                        email: sessionUser.email,
                        isSuperAdmin,
                        isAdmin,
                    }),
                    remindersEnabled ? fetchOpenAssignedTasks(sessionUser.id) : Promise.resolve({ data: [], error: null }),
                    fetchPersonalNotifications(sessionUser.id),
                ]);
                if (cancelled) return;
                if (mine.error) console.warn("Unable to load your notifications", mine.error);
                setPersonal(mine.data.map((row) => ({ ...row, timeLabel: formatTime(row.created_at) })));
                if (assigned.error) console.warn("Unable to load task reminders", assigned.error);
                setReminders(buildTaskReminders(assigned.data));
                if (error) {
                    console.warn("Unable to load activity notifications", error);
                    return;
                }
                // Relative times ("5m ago") are computed at load, not during render
                setActivities(data.map((activity) => ({ ...activity, timeLabel: formatTime(activity.created_at) })));
                loadedNotificationsKeyRef.current = loadKey;
            } finally {
                if (!cancelled) setNotificationsLoading(false);
            }
        };
        loadNotifications();
        return () => { cancelled = true; };
    }, [showNotifications, inAppEnabled, remindersEnabled, roleLoading, isSuperAdmin, isAdmin, readVersion]);

    // Today's task reminders, then what happened to you, then the activity feed
    const notifications = useMemo(() => [
        ...reminders.map((reminder) => ({
            id: reminder.id,
            title: reminder.title,
            message: reminder.message,
            time: "Today",
            type: reminder.kind === "due" ? "deadline" : "reminder",
            unread: !isActivityRead(readState, reminder),
        })),
        // Read state of these is per account (notifications.read_at)
        ...personal.map((row) => ({
            id: row.id,
            title: notificationDetail(row),
            message: PERSONAL_MESSAGES[row.type] || "Open it to see the details.",
            time: row.timeLabel,
            type: "personal",
            icon: PERSONAL_ICONS[row.type],
            source: row,
            unread: !row.read_at,
        })),
        ...activities.map((activity) => ({
            id: activity.id,
            title: formatActivityTitle(activity),
            message: activity.new_state?.title || activity.new_state?.project_name || activity.new_state?.description || "Review the latest details in your workspace.",
            time: activity.timeLabel,
            type: activity.action === "deleted" ? "error" : activity.action === "created" ? "success" : "info",
            unread: !isActivityRead(readState, activity),
        })),
    ], [reminders, personal, activities, readState]);

    const handleMarkAllRead = async () => {
        if (!notifyUserId) return;
        // Timestamps come in different formats, so compare them as dates
        const newest = [activities[0]?.created_at, reminders[0]?.created_at, personal[0]?.created_at]
            .filter(Boolean)
            .reduce((a, b) => (!a || new Date(b) > new Date(a) ? b : a), null);
        setReadState(markAllActivitiesRead(notifyUserId, newest));
        const { readAt, error } = await markAllNotificationsRead(notifyUserId);
        if (error) return;
        setPersonal((prev) => prev.map((row) => (row.read_at ? row : { ...row, read_at: readAt })));
        announceNotificationsRead("bell");
    };

    const handleNotificationClick = async (notification) => {
        if (!notifyUserId) return;
        if (!notification.source) {
            setReadState((prev) => markActivityRead(notifyUserId, prev, notification.id));
            return;
        }
        if (notification.unread) {
            const { readAt, error } = await setNotificationsRead([notification.id]);
            if (!error) {
                setPersonal((prev) => prev.map((row) => (String(row.id) === String(notification.id) ? { ...row, read_at: readAt } : row)));
                announceNotificationsRead("bell");
            }
        }
        const path = await personalNotificationPath(notification.source);
        if (path) {
            setShowNotifications(false);
            navigate(path);
        }
    };

    const unreadCount = notifications.filter((notification) => notification.unread).length;

    return (
        <>
            {/* HEADER */}
            <header className="h-16 flex items-center justify-between gap-3 px-3 sm:px-lg w-full border-b border-line bg-canvas sticky top-0 z-40">
                <button
                    type="button"
                    onClick={() => window.dispatchEvent(new CustomEvent(TOGGLE_NAV_EVENT))}
                    aria-label="Open the menu"
                    className="md:hidden w-9 h-9 shrink-0 flex items-center justify-center rounded-lg border border-line text-muted hover:text-white transition-colors cursor-pointer"
                >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">menu</span>
                </button>
                {breadcrumb && (
                    <div className="hidden sm:flex items-center gap-2 text-sm text-white font-medium transition-[margin] duration-300 md:ml-[var(--inset)]" style={{ "--inset": `${insetLeft}px` }}>
                        <span className="material-symbols-outlined text-[18px] text-muted">{breadcrumb.icon}</span>
                        {breadcrumb.label}
                    </div>
                )}
                <div className="ml-auto flex items-center gap-2 sm:gap-3">
                    {!roleLoading && <CreateMenu isSuperAdmin={isSuperAdmin} />}

                    
                    {/* Search: opens the command palette (Ctrl+K) */}
                    <button
                        type="button"
                        onClick={() => window.dispatchEvent(new CustomEvent(OPEN_PALETTE_EVENT))}
                        aria-label="Search and jump (Ctrl+K)"
                        className="flex items-center gap-2 h-9 w-9 sm:w-[240px] justify-center sm:justify-start sm:px-3 rounded-lg bg-raised border border-line text-muted hover:text-white hover:border-line-strong transition-colors cursor-pointer"
                    >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">search</span>
                        <span className="hidden sm:inline flex-1 text-left text-xs">Search or jump to…</span>
                        <kbd className="hidden sm:inline-flex items-center h-5 px-1.5 rounded border border-line text-micro font-semibold font-sans">Ctrl K</kbd>
                    </button>
                    <CommandPalette canCreateProject={isSuperAdmin || canAnywhere("project.create")} />

                    <ThemeToggle />

                    <div className="relative" ref={notificationRef}>
                        <button
                            className="p-2 text-muted hover:text-white hover:bg-line rounded-full transition-colors relative"
                            onClick={() => setShowNotifications((prev) => !prev)}
                            aria-label="Notifications"
                        >
                            <span className="material-symbols-outlined">notifications</span>
                            {unreadCount > 0 && (
                                <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-danger-fill text-micro font-semibold text-[#ffffff] flex items-center justify-center border border-canvas">
                                    {unreadCount}
                                </span>
                            )}
                        </button>
                        {showNotifications && (
                            <div className="font-body-md absolute right-0 mt-2.5 w-[min(22rem,calc(100vw-1.5rem))] rounded-2xl border border-line/80 bg-raised/95 backdrop-blur-xl shadow-2xl overflow-hidden z-50 origin-top-right motion-safe:animate-pop-in">
                                <div className="flex items-center justify-between gap-2 px-4 py-3.5 border-b border-line/60">
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold text-white tracking-tight">Notifications</p>
                                        <p className="text-xs text-muted mt-0.5">{unreadCount > 0 ? `${unreadCount} unread` : "All caught up"}</p>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                        {unreadCount > 0 && (
                                            <button
                                                type="button"
                                                className="text-xs font-medium text-accent-ink px-2.5 py-1 rounded-full hover:bg-white/5 transition-colors duration-200 cursor-pointer"
                                                onClick={handleMarkAllRead}
                                            >
                                                Mark all read
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            aria-label="Close notifications"
                                            className="w-7 h-7 rounded-full flex items-center justify-center text-muted hover:text-white hover:bg-white/5 transition-colors duration-200 cursor-pointer"
                                            onClick={() => setShowNotifications(false)}
                                        >
                                            <span className="material-symbols-outlined text-[16px]">close</span>
                                        </button>
                                    </div>
                                </div>
                                <div className="p-2">
                                    {notificationsLoading ? (
                                        <div className="p-2">
                                            <SkeletonRows count={3} isFramed={false} label="Loading notifications" />
                                        </div>
                                    ) : notifications.length === 0 ? (
                                        <div className="rounded-xl bg-surface1/60 px-4 py-8 text-center">
                                            <span className="material-symbols-outlined text-2xl text-muted/60 mb-1.5 block">notifications_off</span>
                                            <p className="text-sm font-medium text-soft">You&apos;re all caught up</p>
                                            <p className="text-xs text-muted mt-0.5">No new notifications right now.</p>
                                        </div>
                                    ) : (
                                        <div className="space-y-1 max-h-80 overflow-y-auto pr-0.5 custom-scrollbar">
                                            {notifications.map((notification) => {
                                                const isAccent = notification.type === "success" || notification.type === "personal";
                                                const isWarning = notification.type === "deadline";
                                                const iconTone = isWarning
                                                    ? "bg-warning/15 text-warning"
                                                    : isAccent
                                                        ? "bg-[var(--primary-color)]/15 text-accent-ink"
                                                        : "bg-white/5 text-muted";
                                                return (
                                                    <button
                                                        type="button"
                                                        key={notification.id}
                                                        onClick={() => handleNotificationClick(notification)}
                                                        aria-label={notification.unread ? `Mark as read: ${notification.title}` : notification.title}
                                                        className={`w-full text-left rounded-xl px-3 py-2.5 flex items-start gap-3 transition-all duration-200 ease-out active:scale-[0.99] cursor-pointer ${
                                                            notification.unread
                                                                ? "bg-surface2/80 hover:bg-surface2 shadow-sm"
                                                                : "bg-transparent hover:bg-white/[0.04] opacity-80 hover:opacity-100"
                                                        }`}
                                                    >
                                                        <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${iconTone}`}>
                                                            <span className="material-symbols-outlined text-[16px]">
                                                                {notification.icon || (notification.type === "success" ? "check_circle" : notification.type === "deadline" ? "schedule" : notification.type === "reminder" ? "assignment" : "notifications_active")}
                                                            </span>
                                                        </span>
                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-start justify-between gap-2">
                                                                <p className={`text-sm leading-snug ${notification.unread ? "font-semibold text-white" : "font-medium text-soft"}`}>
                                                                    {notification.title}
                                                                </p>
                                                                {notification.unread && (
                                                                    <span className="w-2 h-2 rounded-full bg-[var(--primary-color)] mt-1.5 shrink-0 ring-4 ring-[var(--primary-color)]/15" />
                                                                )}
                                                            </div>
                                                            <p className="text-xs text-muted mt-0.5 leading-relaxed line-clamp-2">{notification.message}</p>
                                                            <p className="text-caption text-muted/80 mt-1.5">{notification.time}</p>
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                                <div className="px-2 pb-2 pt-1 border-t border-line/50">
                                    <button
                                        type="button"
                                        onClick={() => { setShowNotifications(false); navigate("/notifications"); }}
                                        className="w-full h-9 rounded-xl text-xs font-semibold text-soft hover:text-white hover:bg-white/5 transition-colors duration-200 cursor-pointer flex items-center justify-center gap-1"
                                    >
                                        <span>View all notifications</span>
                                        <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </header>
        </>
    )
}

export default Header
