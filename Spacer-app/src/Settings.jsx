import { useState, useEffect, useCallback } from "react"
import { useSearchParams } from "react-router-dom"
import Sidebar from "./partials/SidebarRouter"
import Header from "./partials/header"
import { supabase, getSessionUser } from "./supabase"
import { usePreferences } from "./PreferencesContext"
import { useRole } from "./RoleContext"
import { useMyAvatar } from "./avatars/myAvatar"
import { PageHeader } from "./components/ui"
import Toast from "./components/Toast"
import { SettingsNav } from "./settings/SettingsParts"
import { sectionFromParam } from "./settings/settingsSections"
import AccountSection from "./settings/AccountSection"
import NotificationsSection from "./settings/NotificationsSection"
import AppearanceSection from "./settings/AppearanceSection"
import SecuritySection from "./settings/SecuritySection"
import WorkspaceSection from "./settings/WorkspaceSection"
import AppsSection from "./settings/AppsSection"

// Settings: a side menu of sections (personal, then the organization's) and
// one section at a time, its id in the URL (?section=…). Layout and rows in
// settings/; docs/DESIGN_SYSTEM.md, "Settings and Profile".
export default function Settings() {
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
    const [searchParams, setSearchParams] = useSearchParams()
    const section = sectionFromParam(searchParams.get("section"))
    const [toast, setToast] = useState(null)
    const { preferences, updatePreferences } = usePreferences()
    const { roleName, can } = useRole()
    const { url: avatarUrl, handleImageError } = useMyAvatar()

    const [user, setUser] = useState({ id: "", name: "", email: "" })
    const [organization, setOrganization] = useState({ id: null, name: "", memberCount: null })
    const canEditWorkspace = can("organization.update")

    const showToast = useCallback((title, type = "success") => setToast({ title, type }), [])
    const closeToast = useCallback(() => setToast(null), [])

    useEffect(() => {
        let active = true
        const load = async () => {
            const authUser = await getSessionUser()
            if (!authUser || !active) return
            const { data: profile, error: profileError } = await supabase
                .from("users")
                .select("id, name, email, organization_id")
                .eq("id", authUser.id)
                .maybeSingle()
            if (profileError) console.error("Loading your profile failed:", profileError)
            if (!active) return
            setUser({
                id: authUser.id,
                name: profile?.name || authUser.user_metadata?.full_name || "",
                email: authUser.email || profile?.email || "",
            })

            const orgId = profile?.organization_id
            if (!orgId) return
            const [{ data: org, error: orgError }, { count, error: countError }] = await Promise.all([
                supabase.from("organizations").select("name").eq("id", orgId).maybeSingle(),
                supabase.from("users").select("id", { count: "exact", head: true }).eq("organization_id", orgId),
            ])
            if (orgError) console.error("Loading the organization failed:", orgError)
            if (countError) console.error("Counting members failed:", countError)
            if (!active) return
            setOrganization({ id: orgId, name: org?.name || "", memberCount: countError ? null : count })
        }
        load()
        return () => { active = false }
    }, [])

    const openSection = (id) => {
        // Replace rather than stack each click; Back leaves Settings
        setSearchParams(id === "account" ? {} : { section: id }, { replace: true })
    }

    const savePreferences = async (key, value, failure) => {
        const { error } = await updatePreferences(key, value)
        if (error) showToast(failure, "error")
    }

    const renameOrganization = async (name) => {
        if (!organization.id) return false
        // .select() returns the updated row; the database skips the update
        // without an error when the user isn't allowed to rename
        const { data: rows, error } = await supabase
            .from("organizations")
            .update({ name })
            .eq("id", organization.id)
            .select("id")
        if (error) {
            console.error("Renaming the organization failed:", error)
            showToast("Couldn't save the name. Please try again.", "error")
            return false
        }
        if (!rows?.length) {
            showToast("Only organization admins signed in with two-factor authentication can rename it.", "error")
            return false
        }
        showToast("Name saved.")
        // Reload so the new name shows everywhere (sidebar, header, caches)
        setTimeout(() => window.location.reload(), 1000)
        return true
    }

    const sections = {
        account: <AccountSection user={{ ...user, role: roleName }} avatarUrl={avatarUrl} onAvatarError={handleImageError} />,
        notifications: (
            <NotificationsSection
                notifications={preferences?.notifications || {}}
                onSave={(next) => savePreferences("notifications", next, "Couldn't save your notification settings. Please try again.")}
            />
        ),
        appearance: (
            <AppearanceSection
                appearance={preferences?.appearance || {}}
                onSave={(next) => savePreferences("appearance", next, "Couldn't save your appearance settings. Please try again.")}
            />
        ),
        security: <SecuritySection onNotice={showToast} />,
        workspace: (
            <WorkspaceSection
                // Starts again from the saved name once it loads
                key={organization.name}
                organizationId={organization.id}
                savedName={organization.name}
                memberCount={organization.memberCount}
                canEdit={canEditWorkspace}
                onRename={renameOrganization}
                onNotice={showToast}
            />
        ),
        apps: <AppsSection />,
    }

    return (
        <>
            <Sidebar onCollapsedChange={setSidebarCollapsed} />
            <Header />
            <Toast toast={toast} onClose={closeToast} />

            <main className={`${sidebarCollapsed ? "md:ml-[72px]" : "md:ml-[260px]"} flex-1 flex flex-col min-h-screen bg-canvas text-white transition-all duration-300 ease-out`}>
                <div className="p-4 md:p-lg w-full max-w-6xl mx-auto space-y-6 lg:space-y-8">
                    <PageHeader title="Settings" description="Your account and preferences, and your organization's workspace." />
                    <div className="grid grid-cols-1 lg:grid-cols-[200px_minmax(0,1fr)] gap-6 lg:gap-10 items-start">
                        <SettingsNav value={section} onChange={openSection} />
                        <div className="min-w-0 max-w-3xl">{sections[section]}</div>
                    </div>
                </div>
            </main>
        </>
    )
}
