import Sidebar from "./partials/SidebarRouter"
import Header from "./partials/header"
import { useState, useEffect } from "react"
import { supabase, getSessionUser } from "./supabase"
import { useRole } from "./RoleContext"
import { describeActivity, timeAgo } from "./activityLabels"
import PlanetLoader from "./components/PlanetLoader"
import AvailabilityCard from "./availability/AvailabilityCard"
import AwayBadge from "./availability/AwayBadge"
import { useAwayPeriods } from "./availability/availabilityData"
import { useMyAvatar } from "./avatars/myAvatar"
import PhotoField from "./avatars/PhotoField"
import { updateMyAvatar, removeMyAvatar } from "./general/generalData"
import { Skeleton } from "./components/ui"

function initials(name, email) {
    const source = (name || email || "").trim()
    if (!source) return "?"
    const parts = source.split(" ").filter(Boolean)
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
    return source.slice(0, 2).toUpperCase()
}

function Profile() {
    const [userId, setUserId] = useState("")
    const [loading, setLoading] = useState(true)
    const [activeTab, setActiveTab] = useState("overview") // "overview", "personal", "security", "preferences"

    // Toast notification
    const [toast, setToast] = useState(null)
    const { isSuperAdmin, isAdmin, roleName } = useRole()
    const awayPeriods = useAwayPeriods()
    const myAwayPeriod = awayPeriods.get(userId)
    const { path: avatarPath, url: avatarUrl, isLoading: isAvatarLoading, handleImageError } = useMyAvatar()
    const [isSavingPhoto, setIsSavingPhoto] = useState(false)

    // Saved profile state
    const [profile, setProfile] = useState({
        name: "",
        email: "",
        phone: "",
        job_title: "",
        department: "",
        location: "",
        bio: "",
        website: ""
    })

    // Overview numbers and feed, from the user's real tasks, projects and activity
    const [overview, setOverview] = useState(null) // { projects, openTasks, doneTasks, memberSince }
    const [activityFeed, setActivityFeed] = useState([])

    // Draft values during editing
    const [isEditing, setIsEditing] = useState(false)
    const [draft, setDraft] = useState(profile)
    const [saving, setSaving] = useState(false)

    const showToast = (message, type = "success") => {
        setToast({ message, type })
        setTimeout(() => setToast(null), 4000)
    }

    useEffect(() => {
        const fetchUser = async () => {
            const authUser = await getSessionUser()

            if (!authUser) {
                if (import.meta.env.DEV) {
                    console.error("No authenticated user found")
                }
                setLoading(false)
                return
            }

            setUserId(authUser.id)

            // Only columns that exist: asking for unknown ones (phone, website, …) failed
            // the whole query, so the page fell back to the sign-in details
            const { data, error } = await supabase
                .from("users")
                .select("id, name, email, job_title, location, description")
                .eq("id", authUser.id)
                .maybeSingle()

            if (error) {
                if (import.meta.env.DEV) {
                    console.error("Error fetching users row:", error)
                }
            }

            const next = {
                name: data?.name || authUser.user_metadata?.full_name || "",
                email: data?.email || authUser.email || "",
                phone: "",
                job_title: data?.job_title || "",
                department: "",
                location: data?.location || "",
                bio: authUser.user_metadata?.bio || data?.description || "",
                website: ""
            }
            setProfile(next)
            setDraft(next)

            // Real overview: assigned tasks, projects joined, account age, own activity
            const [tasksRes, memberRes, activityRes] = await Promise.all([
                supabase.from("tasks").select("status, project_id").eq("assignee_id", authUser.id),
                supabase.from("project_members").select("project_id").eq("user_id", authUser.id),
                supabase
                    .from("activity_log")
                    .select("id, action, entity_type, new_state, created_at")
                    .eq("actor_id", authUser.id)
                    .neq("action", "login")
                    .order("created_at", { ascending: false })
                    .limit(6),
            ])
            if (tasksRes.error) console.error("Loading tasks for profile failed:", tasksRes.error)
            if (activityRes.error) console.error("Loading activity failed:", activityRes.error)
            const tasks = tasksRes.data || []
            const projectIds = new Set([
                ...tasks.map(t => t.project_id).filter(Boolean),
                ...(memberRes.data || []).map(m => m.project_id),
            ])
            setOverview({
                projects: projectIds.size,
                openTasks: tasks.filter(t => t.status !== "done").length,
                doneTasks: tasks.filter(t => t.status === "done").length,
                memberSince: new Date(authUser.created_at).toLocaleDateString(undefined, { month: "short", year: "numeric" }),
            })
            setActivityFeed((activityRes.data || []).map(row => ({ ...describeActivity(row), time: timeAgo(row.created_at), id: row.id })))

            // Only when the row is really missing, not when reading it failed
            if (!data && !error) {
                if (import.meta.env.DEV) {
                    console.info("No users row for this account yet — creating one")
                }
                const { error: insertError } = await supabase.from("users").insert({
                    id: authUser.id,
                    email: authUser.email,
                    name: authUser.user_metadata?.full_name || "",
                })
                if (insertError && import.meta.env.DEV) {
                    console.error("Could not create users row:", insertError)
                }
            }

            setLoading(false)
        }
        fetchUser()
    }, [])

    const startEditing = () => {
        setDraft(profile)
        setIsEditing(true)
    }

    const cancelEditing = () => {
        setDraft(profile)
        setIsEditing(false)
    }

    const saveProfile = async () => {
        setSaving(true)

        const { error } = await supabase
            .from("users")
            .update({
                name: draft.name
            })
            .eq("id", userId)

        const { error: authMetaError } = await supabase.auth.updateUser({
            data: {
                full_name: draft.name,
                bio: draft.bio
            }
        })

        if (error || authMetaError) {
            setSaving(false)
            if (import.meta.env.DEV) {
                console.error("DB or Auth Update error:", error || authMetaError)
            }
            showToast("Failed to update profile", "error")
            return
        }

        // An email change only takes effect once the links sent to the old and
        // new address are clicked; until then the old email stays (X-05)
        const emailChanged = draft.email !== profile.email
        let emailError = null
        if (emailChanged) {
            const { error: authError } = await supabase.auth.updateUser({ email: draft.email })
            emailError = authError
            if (authError && import.meta.env.DEV) {
                console.error("Error updating auth email:", authError)
            }
        }

        setSaving(false)
        setProfile({ ...draft, email: profile.email })
        setIsEditing(false)

        if (emailError) {
            showToast("Your profile was saved, but the email wasn't changed: " + emailError.message, "error")
        } else if (emailChanged) {
            showToast("Profile saved. To change your email, click the confirmation links sent to your old and new address.", "success")
        } else {
            showToast("Profile details updated successfully!", "success")
        }
    }

    // The photo saves at once, apart from Edit Details. Both need the current
    // path loaded, so the old file is deleted instead of left behind.
    const handlePickPhoto = async (file) => {
        setIsSavingPhoto(true)
        const { error } = await updateMyAvatar({ id: userId, avatar_path: avatarPath }, file)
        setIsSavingPhoto(false)
        if (error) return "Couldn't save your photo. Please try again."
        showToast("Photo updated")
        return null
    }

    const handleRemovePhoto = async () => {
        setIsSavingPhoto(true)
        const { error } = await removeMyAvatar({ id: userId, avatar_path: avatarPath })
        setIsSavingPhoto(false)
        if (error) return "Couldn't remove your photo. Please try again."
        showToast("Photo removed")
        return null
    }

    const stats = [
        { label: "Projects", value: overview?.projects ?? "–", icon: "folder_open", color: "text-secondary-fixed" },
        { label: "Open Tasks", value: overview?.openTasks ?? "–", icon: "pending_actions", color: "text-warning" },
        { label: "Tasks Completed", value: overview?.doneTasks ?? "–", icon: "task_alt", color: "text-success" },
        { label: "Member Since", value: overview?.memberSince ?? "–", icon: "calendar_today", color: "text-primary-fixed" }
    ]

    return (
        <>
            <Sidebar />
            <Header />
            <main className="md:ml-[260px] flex-1 flex flex-col min-h-screen bg-background text-soft">
                {/* Toast Notification */}
                {toast && (
                    <div className={`fixed top-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-xl border shadow-xl backdrop-blur-md transition-all animate-bounce ${toast.type === "error" ? "bg-danger/25 border-danger/50 text-danger" : "bg-success/25 border-success/50 text-success"}`}>
                        <span className="material-symbols-outlined">{toast.type === "error" ? "error" : "check_circle"}</span>
                        <span className="text-sm font-medium">{toast.message}</span>
                    </div>
                )}

                {loading ? (
                    <div className="w-full max-w-6xl mx-auto p-4 sm:p-8 space-y-6">
                        <span role="status" className="sr-only">Loading your profile</span>
                        <div className="rounded-2xl border border-line bg-panel p-6 flex items-center gap-5">
                            <Skeleton className="w-20 h-20 rounded-full shrink-0" />
                            <div className="flex-1 space-y-2.5">
                                <Skeleton className="h-6 w-48" />
                                <Skeleton className="h-3.5 w-64" />
                            </div>
                        </div>
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}
                        </div>
                    </div>
                ) : (
                    <div className="w-full max-w-6xl mx-auto p-4 sm:p-8 space-y-6">

                        {/* HERO BANNER & HEADER */}
                        {/* Theme colours, partly see-through so the page's space shows softly behind
                            it; blends with the page in light and dark mode */}
                        <div
                            className="relative rounded-3xl overflow-hidden bg-panel/50 backdrop-blur-sm p-6 sm:p-8"
                            style={{ backgroundImage: "linear-gradient(to right, transparent 50%, rgba(var(--primary-color-rgb), 0.06))" }}
                        >
                            {/* Decorative glow ambient background */}
                            <div className="absolute top-0 right-0 w-96 h-96 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" style={{ backgroundColor: "rgba(var(--primary-color-rgb), 0.05)" }} />
                            <div className="absolute bottom-0 left-1/3 w-64 h-64 bg-info/10 rounded-full blur-3xl pointer-events-none" />

                            <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
                                    {/* Avatar with Status Ring */}
                                    <div className="relative group">
                                        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-gradient-to-br from-[var(--primary-color)] to-success p-[2px] shadow-xl">
                                            <div className="w-full h-full rounded-[14px] overflow-hidden bg-raised flex items-center justify-center text-3xl font-semibold text-primary-accent tracking-wider">
                                                {avatarUrl
                                                    ? <img src={avatarUrl} alt="" onError={handleImageError} className="w-full h-full object-cover" />
                                                    : initials(profile.name, profile.email)}
                                            </div>
                                        </div>
                                        {/* No green "online" dot: there is no presence to show. Away status sits by the role. */}
                                    </div>

                                    {/* Identity Details */}
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-3 flex-wrap">
                                            <h1 className="text-2xl sm:text-3xl font-semibold text-white tracking-tight">
                                                {profile.name || "Unnamed User"}
                                            </h1>
                                            <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider ${isSuperAdmin ? 'bg-primary-fixed/10 text-primary-fixed border border-accent-ink/20' : isAdmin ? 'bg-secondary-fixed/10 text-secondary-fixed border border-info/20' : 'bg-white/10 text-muted border border-line'}`}>
                                                {roleName}
                                            </span>
                                            {myAwayPeriod && <AwayBadge person={myAwayPeriod} />}
                                        </div>

                                        <div className="flex items-center gap-4 text-sm font-medium text-soft pt-1 flex-wrap">
                                            <span className="flex items-center gap-1.5">
                                                <span className="material-symbols-outlined text-base text-accent-ink">mail</span>
                                                {profile.email}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Header Quick Actions */}
                                <div className="flex items-center gap-3 self-stretch sm:self-auto justify-end">
                                    <button
                                        onClick={() => {
                                            setActiveTab("personal")
                                            startEditing()
                                        }}
                                        className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl btn-primary-accent transition-all shadow-lg hover:scale-[1.02]"
                                    >
                                        <span className="material-symbols-outlined text-lg">edit</span>
                                        Edit Profile
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* TAB NAVIGATION BAR */}
                        <div className="flex items-center gap-2 border-b border-white/10 overflow-x-auto pb-1 no-scrollbar">
                            {[
                                { id: "overview", label: "Overview", icon: "dashboard" },
                                { id: "personal", label: "Personal Info", icon: "person" },
                            ].map((tab) => (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`flex items-center gap-2 px-5 py-3 rounded-xl font-medium text-sm transition-all whitespace-nowrap ${activeTab === tab.id
                                        ? "bg-white/10 text-primary-accent border border-accent-ink/30 shadow-md"
                                        : "text-muted hover:text-white hover:bg-white/5"
                                        }`}
                                >
                                    <span className="material-symbols-outlined text-lg">{tab.icon}</span>
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        {/* TAB CONTENT PANELS */}

                        {/* 1. OVERVIEW TAB */}
                        {activeTab === "overview" && (
                            <div className="space-y-6 animate-fadeIn">
                                {/* Metrics Cards Grid */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                    {stats.map((stat, idx) => (
                                        <div key={idx} className="p-5 rounded-2xl bg-surface-container border border-white/10 flex items-center justify-between hover:border-white/20 transition-all">
                                            <div>
                                                <p className="text-xs text-muted font-medium uppercase tracking-wider">{stat.label}</p>
                                                <p className="text-2xl font-semibold text-white mt-1">{stat.value}</p>
                                            </div>
                                            <div className={`p-3 rounded-xl bg-white/5 ${stat.color}`}>
                                                <span className="material-symbols-outlined text-2xl">{stat.icon}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                    {/* Left Column: About & Skills */}
                                    <div className="lg:col-span-1 space-y-6">
                                        <div className="p-6 rounded-2xl bg-surface-container border border-white/10 space-y-4">
                                            <h3 className="text-base font-semibold text-white flex items-center gap-2">
                                                <span className="material-symbols-outlined text-primary-fixed">info</span>
                                                About
                                            </h3>
                                            <p className="text-sm text-soft leading-relaxed">
                                                {profile.bio || "No bio provided."}
                                            </p>
                                        </div>
                                        <AvailabilityCard userId={userId} period={myAwayPeriod} />
                                    </div>

                                    {/* Right Column: Activity Stream */}
                                    <div className="lg:col-span-2 p-6 rounded-2xl bg-surface-container border border-white/10 space-y-5">
                                        <div className="flex items-center justify-between">
                                            <h3 className="text-base font-semibold text-white flex items-center gap-2">
                                                <span className="material-symbols-outlined text-success">history</span>
                                                Recent Activity
                                            </h3>
                                            <span className="text-xs text-muted">Latest</span>
                                        </div>

                                        <div className="space-y-4">
                                            {activityFeed.length === 0 && (
                                                <p className="text-sm text-muted py-6 text-center">
                                                    No activity yet. Create or update a task and it will show up here.
                                                </p>
                                            )}
                                            {activityFeed.map((item) => (
                                                <div key={item.id} className="flex items-start gap-4 p-3.5 rounded-xl bg-white/[0.02] border border-white/5 hover:bg-white/[0.05] transition-colors">
                                                    <div className="p-2 rounded-lg bg-primary-fixed/10 text-primary-fixed shrink-0">
                                                        <span className="material-symbols-outlined text-lg">{item.icon}</span>
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <p className="text-sm font-medium text-white truncate">{item.title}</p>
                                                            <span className="text-micro uppercase font-semibold px-2 py-0.5 rounded bg-white/5 text-muted shrink-0">
                                                                {item.badge}
                                                            </span>
                                                        </div>
                                                        <p className="text-xs text-muted mt-0.5">{item.time}</p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* 2. PERSONAL INFORMATION TAB */}
                        {activeTab === "personal" && (
                            <div className="p-6 sm:p-8 rounded-2xl bg-surface-container border border-white/10 space-y-6 animate-fadeIn">
                                <div className="flex items-center justify-between pb-4 border-b border-white/10">
                                    <div>
                                        <h2 className="text-lg font-semibold text-white">Personal Information</h2>
                                        <p className="text-xs text-muted">Manage your profile details and public metadata.</p>
                                    </div>
                                    {!isEditing ? (
                                        <button
                                            onClick={startEditing}
                                            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 text-white hover:bg-white/20 text-sm font-medium transition-all"
                                        >
                                            <span className="material-symbols-outlined text-base">edit</span>
                                            Edit Details
                                        </button>
                                    ) : (
                                        <div className="flex items-center gap-3">
                                            <button
                                                onClick={saveProfile}
                                                disabled={saving}
                                                className="flex items-center gap-2 px-4 py-2 rounded-xl btn-primary-accent transition-all disabled:opacity-50"
                                            >
                                                {saving && <PlanetLoader className="text-base" />}
                                                Save Changes
                                            </button>
                                            <button
                                                onClick={cancelEditing}
                                                disabled={saving}
                                                className="px-4 py-2 rounded-xl bg-white/5 text-soft hover:text-white hover:bg-white/10 text-sm font-medium transition-all"
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    )}
                                </div>

                                <div>
                                    <p className="text-xs font-semibold text-muted uppercase tracking-wider mb-2">Photo</p>
                                    <PhotoField
                                        name={profile.name || profile.email}
                                        url={avatarUrl}
                                        onPick={handlePickPhoto}
                                        onRemove={handleRemovePhoto}
                                        isBusy={isSavingPhoto}
                                        isDisabled={isAvatarLoading || !userId}
                                        onImageError={handleImageError}
                                    />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                    <div className="sm:col-span-2">
                                        <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">
                                            Full Name
                                        </label>
                                        {isEditing ? (
                                            <input
                                                type="text"
                                                className="w-full bg-field/80 border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus-border-primary-accent transition-colors"
                                                value={draft.name}
                                                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                                            />
                                        ) : (
                                            <div className="w-full bg-white/[0.03] border border-white/5 rounded-xl px-4 py-3 text-white text-sm">
                                                {profile.name || "—"}
                                            </div>
                                        )}
                                    </div>

                                    <div className="sm:col-span-2">
                                        <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">
                                            Email Address <span className="text-primary-fixed text-micro font-normal lowercase">(auth login)</span>
                                        </label>
                                        {isEditing ? (
                                            <input
                                                type="email"
                                                className="w-full bg-field/80 border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus-border-primary-accent transition-colors"
                                                value={draft.email}
                                                onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                                            />
                                        ) : (
                                            <div className="w-full bg-white/[0.02] border border-white/5 rounded-xl px-4 py-3 text-muted text-sm flex items-center justify-between">
                                                <span>{profile.email || "—"}</span>
                                            </div>
                                        )}
                                    </div>

                                    <div className="sm:col-span-2">
                                        <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">
                                            Bio
                                        </label>
                                        {isEditing ? (
                                            <textarea
                                                className="w-full bg-field/80 border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus-border-primary-accent transition-colors"
                                                rows="3"
                                                value={draft.bio}
                                                onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
                                            />
                                        ) : (
                                            <div className="w-full bg-white/[0.03] border border-white/5 rounded-xl px-4 py-3 text-white text-sm">
                                                {profile.bio || "—"}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Removed redundant security and preferences tabs */}
                    </div>
                )}
            </main>
        </>
    )
}

export default Profile
