import { useState, useEffect, useCallback } from "react"
import Sidebar from "./partials/SidebarRouter"
import Header from "./partials/header"
import { getSessionUser } from "./supabase"
import { useRole } from "./RoleContext"
import AvailabilityCard from "./availability/AvailabilityCard"
import { useAwayPeriods } from "./availability/availabilityData"
import { useMyAvatar } from "./avatars/myAvatar"
import { updateMyAvatar, removeMyAvatar } from "./general/generalData"
import { Button, Skeleton } from "./components/ui"
import Toast from "./components/Toast"
import ProfileHeader from "./profile/ProfileHeader"
import ProfileWork from "./profile/ProfileWork"
import InlineField from "./profile/InlineField"
import { PROFILE_FIELDS, normalizeProfileField, emailChangeError, timeZoneOptions } from "./profile/profileFields"
import { loadProfile, loadWorkSummary, saveProfileField, requestEmailChange } from "./profile/profileData"

// Your profile, laid out like Jira's: who you are on the left (every field
// edits in place and saves on its own), your work on the right. The same
// details show in the Directory. docs/DESIGN_SYSTEM.md, "Settings and Profile".
function Profile() {
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
    const [authUser, setAuthUser] = useState(null)
    const [profile, setProfile] = useState(null)
    const [summary, setSummary] = useState(null)
    const [toast, setToast] = useState(null)
    const [isPhotoBusy, setIsPhotoBusy] = useState(false)
    const { roleName } = useRole()
    const awayPeriods = useAwayPeriods()
    const { path: avatarPath, url: avatarUrl, isLoading: isAvatarLoading, handleImageError } = useMyAvatar()

    const showToast = useCallback((title, type = "success", message = null) => setToast({ title, type, message }), [])
    const closeToast = useCallback(() => setToast(null), [])

    useEffect(() => {
        let active = true
        const load = async () => {
            const user = await getSessionUser()
            if (!active || !user) return
            setAuthUser(user)
            const [{ profile: loaded, error }, work] = await Promise.all([loadProfile(user), loadWorkSummary(user)])
            if (!active) return
            setProfile(loaded)
            setSummary(work)
            if (error) showToast("Couldn't load all of your profile.", "error", "Reload the page before you edit it.")
        }
        load()
        return () => { active = false }
    }, [showToast])

    const userId = authUser?.id
    // Read here, not inside saveEmail: the React compiler reads what a handler
    // uses while rendering, and the profile is null until it loads
    const currentEmail = profile?.email || ""

    const saveField = (key) => async (raw) => {
        const { value, error } = normalizeProfileField(key, raw)
        if (error) return error
        const failure = await saveProfileField(userId, key, value)
        if (failure) return failure
        setProfile((p) => ({ ...p, [key]: value ?? "" }))
        showToast(`${PROFILE_FIELDS[key].label} saved.`)
        return null
    }

    const saveEmail = async (raw) => {
        const invalid = emailChangeError(raw, currentEmail)
        if (invalid) return invalid
        const email = raw.trim()
        const failure = await requestEmailChange(email)
        if (failure) return failure
        setProfile((p) => ({ ...p, pendingEmail: email }))
        showToast("Check both inboxes", "success", "Your email changes once you click the links sent to your old and new address.")
        return null
    }

    // The photo saves at once. Both need the current path loaded, so the old file is deleted.
    const pickPhoto = async (file) => {
        setIsPhotoBusy(true)
        const { error } = await updateMyAvatar({ id: userId, avatar_path: avatarPath }, file)
        setIsPhotoBusy(false)
        if (error) return "Couldn't save your photo. Please try again."
        showToast("Photo updated.")
        return null
    }
    const removePhoto = async () => {
        setIsPhotoBusy(true)
        const { error } = await removeMyAvatar({ id: userId, avatar_path: avatarPath })
        setIsPhotoBusy(false)
        if (error) return "Couldn't remove your photo. Please try again."
        showToast("Photo removed.")
        return null
    }

    return (
        <>
            <Sidebar onCollapsedChange={setSidebarCollapsed} />
            <Header />
            <Toast toast={toast} onClose={closeToast} />
            <main className={`${sidebarCollapsed ? "md:ml-[72px]" : "md:ml-[260px]"} flex-1 flex flex-col min-h-screen bg-canvas text-white transition-all duration-300 ease-out`}>
                <div className="p-4 md:p-lg w-full max-w-6xl mx-auto space-y-8">
                    {profile ? (
                        <ProfileHeader
                            profile={profile}
                            roleName={roleName}
                            awayPeriod={awayPeriods.get(userId)}
                            avatarUrl={avatarUrl}
                            onAvatarError={handleImageError}
                            isPhotoBusy={isPhotoBusy}
                            canChangePhoto={Boolean(userId) && !isAvatarLoading}
                            onPickPhoto={pickPhoto}
                            onRemovePhoto={removePhoto}
                            onError={(message) => showToast(message, "error")}
                        />
                    ) : <HeaderSkeleton />}

                    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] gap-6 lg:gap-8 items-start">
                        <div className="space-y-6">
                            {profile ? <AboutPanel profile={profile} saveField={saveField} saveEmail={saveEmail} /> : <Skeleton className="h-96 rounded-xl" />}
                            {userId && <AvailabilityCard userId={userId} period={awayPeriods.get(userId)} />}
                        </div>
                        <ProfileWork summary={summary} />
                    </div>
                </div>
            </main>
        </>
    )
}

function AboutPanel({ profile, saveField, saveEmail }) {
    const field = (key, extra = {}) => (
        <InlineField
            id={`profile-${key}`}
            label={PROFILE_FIELDS[key].label}
            value={profile[key]}
            placeholder={PROFILE_FIELDS[key].placeholder}
            maxLength={PROFILE_FIELDS[key].maxLength}
            onSave={saveField(key)}
            {...extra}
        />
    )
    const pendingNote = profile.pendingEmail && (
        <p className="text-caption text-warning">Waiting for you to confirm {profile.pendingEmail} from both inboxes.</p>
    )

    return (
        <section aria-labelledby="profile-about-title" className="rounded-xl border border-line bg-panel">
            <div className="px-5 pt-4 pb-3 flex items-center justify-between gap-3 border-b border-line">
                <h2 id="profile-about-title" className="text-large font-semibold text-white">About</h2>
                <Button to="/settings" size="sm" variant="ghost" icon="settings">Settings</Button>
            </div>
            <div className="px-5 py-4 space-y-4">
                {field("name")}
                {field("job_title")}
                {field("location")}
                {field("timezone", { kind: "select", options: timeZoneOptions(profile.timezone) })}
                <InlineField
                    id="profile-email"
                    label="Email"
                    kind="email"
                    value={profile.email}
                    placeholder="Add your email"
                    onSave={saveEmail}
                    note={pendingNote}
                />
                {field("description", { kind: "textarea" })}
            </div>
        </section>
    )
}

function HeaderSkeleton() {
    return (
        <div className="flex items-center gap-5">
            <span role="status" className="sr-only">Loading your profile</span>
            <Skeleton className="w-20 h-20 rounded-full shrink-0" />
            <div className="flex-1 space-y-2.5">
                <Skeleton className="h-7 w-56" />
                <Skeleton className="h-4 w-40" />
            </div>
        </div>
    )
}

export default Profile
