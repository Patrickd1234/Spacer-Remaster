import { useCallback, useEffect, useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { filterPeople, sortPeople, scopeDirectory } from "./generalFormat"
import { fetchPeople, fetchDepartments, updateMyProfile, updateMyAvatar, setReportsTo } from "./generalData"
import { useMyProfile } from "./useMyProfile"
import { useRole } from "../RoleContext"
import { GeneralShell, ErrorNote } from "./GeneralParts"
import { PersonCard, PeopleTable, ProfileDrawer, EditProfileForm } from "./DirectoryParts"
import Select from "../components/Select"
import { Button, EmptyState, PageHeader, SegmentedControl, SkeletonRows } from "../components/ui"
import { useAwayPeriods } from "../availability/availabilityData"
import { withAvailability } from "../availability/availability"

const LAYOUT_KEY = "directory_layout"
const LAYOUTS = [{ id: "list", label: "List", icon: "view_list" }, { id: "grid", label: "Cards", icon: "grid_view" }]
const TOOLBAR_INPUT_CLASS = "h-9 bg-field border border-line rounded-lg text-body text-white placeholder:text-faint focus:outline-none focus:border-accent-ink transition-colors"
const TOOLBAR_SELECT_CLASS = `${TOOLBAR_INPUT_CLASS} px-3 hover:border-line-strong`

// A list, like Jira's people table, unless cards were picked before
function readLayout() {
    try {
        return localStorage.getItem(LAYOUT_KEY) === "grid" ? "grid" : "list"
    } catch {
        return "list"
    }
}

// Screen 4: the people the viewer may see (see scopeDirectory). ?person=<id> opens a profile drawer;
// search, filters and layout stay as they were when it closes.
export default function Directory() {
    const { profile, error: profileError, reload: reloadProfile } = useMyProfile()
    const [searchParams, setSearchParams] = useSearchParams()
    const { isSuperAdmin, roleLoading, can } = useRole()
    // Everyone in the organization; the drawer still names managers outside the scope
    const [everyone, setEveryone] = useState([])
    const [orgTeams, setOrgTeams] = useState([])
    const [loadStatus, setStatus] = useState("loading")
    const [query, setQuery] = useState("")
    const [teamId, setTeamId] = useState("all")
    const [jobTitle, setJobTitle] = useState("all")
    const [order, setOrder] = useState("az")
    const [layout, setLayout] = useState(readLayout)
    const [isEditing, setIsEditing] = useState(false)
    const [actionError, setActionError] = useState("")

    const load = useCallback(async () => {
        const result = await fetchPeople()
        setEveryone(result.data)
        setOrgTeams(result.teams)
        setStatus(result.error ? "error" : "ready")
    }, [])

    useEffect(() => {
        let active = true
        fetchPeople().then((result) => {
            if (!active) return
            setEveryone(result.data)
            setOrgTeams(result.teams)
            setStatus(result.error ? "error" : "ready")
        })
        return () => { active = false }
    }, [])

    // Every department, for the role editor (only people who may assign roles see it)
    const canAssignRoles = can("member.assign_role")
    const [departments, setDepartments] = useState([])
    useEffect(() => {
        if (!canAssignRoles) return undefined
        let active = true
        fetchDepartments().then((result) => { if (active) setDepartments(result.data) })
        return () => { active = false }
    }, [canAssignRoles])

    const changeLayout = (next) => {
        setLayout(next)
        try { localStorage.setItem(LAYOUT_KEY, next) } catch { /* private mode: layout just isn't remembered */ }
    }

    // Who to list depends on your role and departments, so wait for both
    const status = loadStatus !== "ready" ? loadStatus
        : profileError ? "error"
        : roleLoading || !profile ? "loading"
        : "ready"
    // Away periods are loaded separately, so the Directory still works before
    // migration 20261120130000 is applied (nobody shows as away then)
    const awayPeriods = useAwayPeriods()
    const { people, teams } = useMemo(
        () => scopeDirectory(withAvailability(everyone, awayPeriods), orgTeams, { viewerId: profile?.id ?? null, isSuperAdmin }),
        [everyone, awayPeriods, orgTeams, profile?.id, isSuperAdmin]
    )
    const jobTitles = useMemo(() => [...new Set(people.map((p) => p.job_title).filter(Boolean))].sort(), [people])
    const visible = useMemo(() => sortPeople(filterPeople(people, { query, teamId, jobTitle }), order), [people, query, teamId, jobTitle, order])
    const selected = people.find((p) => p.id === searchParams.get("person")) || null
    // Plain ids for the handlers below. The React Compiler re-checks what a
    // handler reads on every render, so `selected.id` there would throw while
    // no profile is open, and `profile.id` before your profile has loaded.
    const selectedId = selected?.id ?? null
    const myId = profile?.id ?? null
    const clearFilters = () => {
        setQuery("")
        setTeamId("all")
        setJobTitle("all")
    }
    const hasFilters = teamId !== "all" || jobTitle !== "all" || query.trim() !== ""
    const open = (id) => setSearchParams({ person: id }, { replace: true })
    const close = useCallback(() => setSearchParams({}, { replace: true }), [setSearchParams])

    const handleSaveProfile = async (fields, avatarFile) => {
        if (!myId) return "Your profile hasn't loaded yet."
        const saved = await updateMyProfile(myId, fields)
        if (saved.error) return saved.error
        if (avatarFile) {
            const uploaded = await updateMyAvatar(profile, avatarFile)
            if (uploaded.error) {
                // The text fields did save; show them even though the photo didn't
                await load()
                return uploaded.error
            }
        }
        setIsEditing(false)
        await Promise.all([load(), reloadProfile()])
        return null
    }

    const handleSetManager = async (managerId) => {
        setActionError("")
        if (!selectedId) return
        const { error } = await setReportsTo(selectedId, managerId)
        if (error) setActionError("Couldn't change who they report to.")
        await load()
    }

    const handleRemoved = async () => {
        close()
        await load()
    }

    const openChat =(person) => window.dispatchEvent(new CustomEvent("open_coworker_chat", { detail: { user_id: person.id, name: person.name } }))

    return (
        <GeneralShell page="Directory">
            <PageHeader
                title="People"
                meta={status === "ready" && (
                    <span className="inline-flex items-center h-6 px-2 rounded-md bg-line/60 text-small font-medium text-soft">
                        {people.length} {people.length === 1 ? "person" : "people"}
                    </span>
                )}
                description="Everyone you work with: what they do, which Team Spaces they're in, and when they're away."
            />

            <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-72">
                    <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-[18px] text-muted" aria-hidden="true">search</span>
                    <input
                        type="search"
                        aria-label="Search people"
                        placeholder="Search name, job title or Team Space"
                        className={`${TOOLBAR_INPUT_CLASS} w-full pl-9 pr-3`}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                    />
                </div>
                <Select aria-label="Team Space" className={TOOLBAR_SELECT_CLASS} value={teamId} onChange={(e) => setTeamId(e.target.value)}>
                    <option value="all">All Team Spaces</option>
                    {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </Select>
                <Select aria-label="Job title" className={TOOLBAR_SELECT_CLASS} value={jobTitle} onChange={(e) => setJobTitle(e.target.value)}>
                    <option value="all">All job titles</option>
                    {jobTitles.map((t) => <option key={t} value={t}>{t}</option>)}
                </Select>
                <Select aria-label="Sort" className={TOOLBAR_SELECT_CLASS} value={order} onChange={(e) => setOrder(e.target.value)}>
                    <option value="az">Name A–Z</option>
                    <option value="za">Name Z–A</option>
                </Select>
                {hasFilters && <Button variant="ghost" icon="close" onClick={clearFilters}>Clear filters</Button>}
                <div className="sm:ml-auto">
                    <SegmentedControl label="Layout" value={layout} onChange={changeLayout} items={LAYOUTS} />
                </div>
            </div>

            {status === "error" && <ErrorNote onRetry={() => { load(); reloadProfile() }}>Couldn't load the directory.</ErrorNote>}
            {actionError && <ErrorNote>{actionError}</ErrorNote>}

            <div className="grid grid-cols-12 gap-4 items-start">
                <section aria-label="People" className={selected ? "col-span-12 lg:col-span-8" : "col-span-12"}>
                    {status === "loading" && <SkeletonRows count={6} label="Loading people" />}
                    {status === "ready" && visible.length === 0 && (
                        <EmptyState
                            icon="person_search"
                            isFramed
                            title="No one matches"
                            description="Try a different name, Team Space or job title."
                            action={hasFilters ? <Button size="sm" onClick={clearFilters}>Clear filters</Button> : null}
                        />
                    )}
                    {status === "ready" && visible.length > 0 && (layout === "grid" ? (
                        <div className={`grid gap-3 grid-cols-1 sm:grid-cols-2 ${selected ? "xl:grid-cols-3" : "lg:grid-cols-3 xl:grid-cols-4"}`}>
                            {visible.map((p) => <PersonCard key={p.id} person={p} isSelected={selectedId === p.id} onOpen={() => open(p.id)} />)}
                        </div>
                    ) : (
                        <PeopleTable people={visible} selectedId={selectedId} isCompact={Boolean(selected)} onOpen={open} />
                    ))}
                </section>
                {selected && (
                    <div className="col-span-12 lg:col-span-4">
                        <ProfileDrawer
                            person={selected}
                            people={everyone}
                            isMe={myId !== null && selectedId === myId}
                            canSetManager={can("directory.manage")}
                            canRemove={can("member.remove_from_organization")}
                            canResetTwoFactor={can("member.reset_two_factor")}
                            canAssignRoles={canAssignRoles}
                            departments={departments}
                            onRolesChanged={load}
                            onClose={close}
                            onMessage={() => openChat(selected)}
                            onEdit={() => setIsEditing(true)}
                            onSetManager={handleSetManager}
                            onRemoved={handleRemoved}
                        />
                    </div>
                )}
            </div>

            {isEditing && selected && <EditProfileForm person={selected} onSave={handleSaveProfile} onClose={() => setIsEditing(false)} />}
        </GeneralShell>
    )
}
