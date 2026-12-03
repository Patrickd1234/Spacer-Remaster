import Sidebar from "./partials/SidebarRouter";
import Header from "./partials/header";
import { supabase, getSessionUser } from "./supabase";
import { useEffect, useState, useCallback, useRef } from 'react';
import { useLocation } from "react-router-dom";
import { useRole } from "./RoleContext";
import GroupChat from "./components/LazyGroupChat";
import Toast from "./components/Toast";
import DepartmentSwitcher from "./partials/DepartmentSwitcher";
import CreateDepartmentModal from "./partials/CreateDepartmentModal";
import InvitePeopleModal from "./invite/InvitePeopleModal";
import { deleteWorkspaceItem } from "./workspaceDelete";
import { createdToast, failedToast } from "./createDepartment";
import { DEPARTMENT_CREATED_EVENT } from "./appEvents";
import PlanetLoader from "./components/PlanetLoader";
import { Chip, PageHeader, Tabs } from "./components/ui";
import { useAwayPeriods } from "./availability/availabilityData";
import { withAvailability } from "./availability/availability";
import TeamMembers from "./teamSpace/TeamMembers";
import TeamSpaceActions from "./teamSpace/TeamSpaceActions";
import RemoveMemberDialog from "./teamSpace/RemoveMemberDialog";
import { filterMembers, sortMembers } from "./teamSpace/memberList";
import PendingInvites from "./teamSpace/PendingInvites";
import { fetchPendingInvites } from "./teamSpace/pendingInvitesData";
import { withoutPending } from "./teamSpace/pendingInviteList";

const MEMBERSHIP_COLUMNS = "user_id, role"
const MEMBER_PROFILE_COLUMNS = "id, name, email, job_title"

function Department() {
    const [userId, setUserId] = useState(null)
    const [allTeams, setAllTeams] = useState([])
    const [activeTeam, setActiveTeam] = useState(null)
    const [mem_info, setMem_info] = useState([])
    const [loading, setLoading] = useState(true)
    const [searchQuery, setSearchQuery] = useState("")
    const { isSuperAdmin, roleLoading, membershipData, activeDepartment, orgDepartmentId, setOrgDepartment, departments, can } = useRole()
    // Admins of any department switch departments from the sidebar, not the page dropdown
    const isAdminAnywhere = departments.some(d => d.role === "admin")
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
    const [organizationId, setOrganizationId] = useState(null)
    const [showCreateDeptModal, setShowCreateDeptModal] = useState(false)
    const [toast, setToast] = useState(null)
    const closeToast = useCallback(() => setToast(null), [])
    const [showAddMemberModal, setShowAddMemberModal] = useState(false)
    // Department awaiting delete confirmation ({ id, name } or null)
    const [deptToDelete, setDeptToDelete] = useState(null)
    const [deletingDept, setDeletingDept] = useState(false)
    const [deleteDeptError, setDeleteDeptError] = useState("")
    // Member awaiting removal confirmation ({ userId, name } or null)
    const [memberToRemove, setMemberToRemove] = useState(null)
    const [removingMember, setRemovingMember] = useState(false)
    const [removeMemberError, setRemoveMemberError] = useState("")
    const [activeTab, setActiveTab] = useState("directory")
    // People invited who haven't signed in yet ({ teamId, items, error }), for those who may see them
    const [pendingInvites, setPendingInvites] = useState({ teamId: null, items: [], error: "" })
    const [invitesVersion, setInvitesVersion] = useState(0)
    // Who's away, shown on the member list (empty before migration 20261120130000)
    const awayPeriods = useAwayPeriods()
    const location = useLocation()
    const requestedTeamId = location.state?.teamSpaceId ?? null
    const requestedTeamIdRef = useRef(requestedTeamId)
    // The department whose members were asked for last. Switching quickly starts
    // several loads; only the newest one may fill the page or end the loading state.
    const teamRequestRef = useRef(null)

    useEffect(() => {
        const init = async () => {
            try {
                const sessionUser = await getSessionUser()
                const uid = sessionUser?.id
                if (!uid) { setLoading(false); return }
                setUserId(uid)

                const teamId = membershipData?.team_space_id
                // Members switching department: show the loading state, not the last department's people
                if (!isSuperAdmin) setLoading(true)

                // The department (name + members) only needs the membership, so it
                // loads alongside the organisation lookup instead of after it.
                // fetchTeamMembers also sets activeTeam, which titles the page.
                const departmentWork = isSuperAdmin ? [] : [fetchTeamMembers(teamId)]

                const orgWork = (async () => {
                    // Query DB user to get organization_id
                    const { data: dbUser } = await supabase
                        .from("users")
                        .select("organization_id")
                        .eq("id", uid)
                        .maybeSingle();

                    // Only from the users table: user_metadata is editable by the user (D-06)
                    let orgId = dbUser?.organization_id;

                    if (!orgId && teamId) {
                        const { data: tsData } = await supabase
                            .from("team_spaces")
                            .select("organization_id")
                            .eq("id", teamId)
                            .maybeSingle();
                        orgId = tsData?.organization_id;
                    }

                    setOrganizationId(orgId);
                    if (isSuperAdmin) await fetchAllTeams(orgId)
                })()

                await Promise.all([orgWork, ...departmentWork])
            } catch (err) {
                console.error("Department init error:", err)
            } finally {
                // A newer switch is still loading: leave the loading state to it
                const teamId = membershipData?.team_space_id ?? null
                if (isSuperAdmin || teamRequestRef.current === teamId) setLoading(false)
            }
        }

        if (!roleLoading) {
            init()
        }
    }, [isSuperAdmin, roleLoading, membershipData])


    // Super admins: follow a department change made in the sidebar
    useEffect(() => {
        if (!isSuperAdmin || !orgDepartmentId) return undefined
        const team = allTeams.find(t => String(t.id) === orgDepartmentId)
        if (!team || String(activeTeam?.id) === orgDepartmentId) return undefined
        let cancelled = false
        const followSidebar = async () => {
            await null
            if (cancelled) return
            setActiveTeam(team)
            setLoading(true)
            await fetchTeamMembers(team.id)
            if (!cancelled && teamRequestRef.current === team.id) setLoading(false)
        }
        followSidebar()
        return () => { cancelled = true }
    }, [isSuperAdmin, orgDepartmentId, allTeams])

    async function fetchAllTeams(orgId) {
        let teamQuery = supabase.from("team_spaces").select("id, name")
        if (orgId) teamQuery = teamQuery.eq("organization_id", orgId)
        
        const { data: teams, error } = await teamQuery

        if (error) { console.warn("team_spaces error:", error); return }

        setAllTeams(teams || [])
        if (teams && teams.length > 0) {
            // The sidebar's Team Spaces passes the department to open; otherwise reopen the last one chosen
            const requested = teams.find(t => String(t.id) === String(requestedTeamIdRef.current))
            const remembered = teams.find(t => String(t.id) === orgDepartmentId)
            const team = requested || remembered || teams[0]
            setActiveTeam(team)
            setOrgDepartment(team.id)
            await fetchTeamMembers(team.id)
        }
    }

    async function fetchTeamMembers(teamId) {
        const requested = teamId ?? null
        teamRequestRef.current = requested
        const isSuperseded = () => teamRequestRef.current !== requested
        if (!teamId) { setMem_info([]); return }

        if (!activeTeam || activeTeam.id !== teamId) {
            const { data: teamSpace } = await supabase
                .from("team_spaces")
                .select("id, name")
                .eq("id", teamId)
                .maybeSingle();
            if (isSuperseded()) return
            if (teamSpace) {
                setActiveTeam(teamSpace);
            } else {
                setActiveTeam({ id: teamId, name: "Your Department" });
            }
        }

        // Only the columns the page shows (it used to read every column of both)
        const { data: memberships, error: mErr } = await supabase
            .from("memberships")
            .select(MEMBERSHIP_COLUMNS)
            .eq("team_space_id", teamId)

        if (isSuperseded()) return
        if (mErr) { console.warn("memberships error:", mErr); setMem_info([]); return }
        if (!memberships || memberships.length === 0) { setMem_info([]); return }

        // Everyone's profile in one request (it was one request per person)
        const { data: profiles, error: pErr } = await supabase
            .from("users")
            .select(MEMBER_PROFILE_COLUMNS)
            .in("id", memberships.map((row) => row.user_id))
        if (isSuperseded()) return
        if (pErr) console.warn("member profiles error:", pErr)

        // One entry per person: their profile, the membership's role, and `id`
        // as the user's id (chat, photos and away status look people up by it)
        const profileById = new Map((profiles || []).map((profile) => [profile.id, profile]))
        setMem_info(memberships.map((row) => ({
            ...(profileById.get(row.user_id) || {}),
            user_id: row.user_id,
            id: row.user_id,
            role: row.role,
        })))
    }

    // Who's invited and hasn't joined, in the department on screen (invitation.view)
    const shownTeamId = activeTeam?.id ?? null
    const canSeeInvites = Boolean(shownTeamId) && can("invitation.view", shownTeamId)
    const reloadPendingInvites = () => setInvitesVersion((v) => v + 1)
    useEffect(() => {
        if (!canSeeInvites) return undefined
        let cancelled = false
        fetchPendingInvites(shownTeamId).then(({ data, error }) => {
            if (!cancelled) setPendingInvites({ teamId: shownTeamId, items: data, error: error || "" })
        })
        return () => { cancelled = true }
    }, [canSeeInvites, shownTeamId, invitesVersion])
    // Only the department on screen's (a switch shows nothing until its own list arrives)
    const isInvitesCurrent = canSeeInvites && pendingInvites.teamId === shownTeamId
    const shownPendingInvites = isInvitesCurrent ? pendingInvites.items : []

    const switchTeam = async (team) => {
        setActiveTeam(team)
        setOrgDepartment(team.id) // keeps the super admin sidebar in step
        setLoading(true)
        await fetchTeamMembers(team.id)
        if (teamRequestRef.current === team.id) setLoading(false)
    }

    // The modal has already created the department and added its people
    const handleDeptCreated = async ({ department, failedEmails }) => {
        setShowCreateDeptModal(false);
        setToast(createdToast(failedEmails));
        setAllTeams(prev => prev.some(t => t.id === department.id) ? prev : [...prev, department]);
        setActiveTeam(department);
        await fetchTeamMembers(department.id);
    };

    // Picking another department in the sidebar while this page is already open
    useEffect(() => {
        requestedTeamIdRef.current = requestedTeamId
        if (!isSuperAdmin || !requestedTeamId) return
        const team = allTeams.find(t => String(t.id) === String(requestedTeamId))
        // Syncing to a navigation (external to this component), so updating state here is intended
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (team && String(team.id) !== String(activeTeam?.id)) switchTeam(team)
        // Only react to a new request from the sidebar, not to team list changes
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.key])

    // Departments created from the header's Create menu while this page is open
    useEffect(() => {
        const handleCreatedElsewhere = (e) => {
            const department = e.detail;
            if (department) setAllTeams(prev => prev.some(t => t.id === department.id) ? prev : [...prev, department]);
        };
        window.addEventListener(DEPARTMENT_CREATED_EVENT, handleCreatedElsewhere);
        return () => window.removeEventListener(DEPARTMENT_CREATED_EVENT, handleCreatedElsewhere);
    }, []);

    // Opens the confirmation modal; the delete itself runs in confirmDeleteDept
    const handleDeleteDept = (teamId) => {
        if (!teamId || !canDeleteDepartment) return;
        const name = allTeams.find(t => t.id === teamId)?.name || "this department";
        setDeleteDeptError("");
        setDeptToDelete({ id: teamId, name });
    };

    const closeDeleteDept = () => {
        if (deletingDept) return;
        setDeptToDelete(null);
        setDeleteDeptError("");
    };

    const confirmDeleteDept = async () => {
        if (!deptToDelete) return;
        const teamId = deptToDelete.id;
        setDeletingDept(true);
        setDeleteDeptError("");
        try {
            // Server-side delete: also removes stored files and chat channels
            const { error } = await deleteWorkspaceItem("department", teamId);
            if (error) {
                setDeleteDeptError(`Couldn't delete the department: ${error}`);
                return;
            }
            const updated = allTeams.filter(t => t.id !== teamId);
            setAllTeams(updated);
            setDeptToDelete(null);
            if (updated.length > 0) {
                setActiveTeam(updated[0]);
                setOrgDepartment(updated[0].id);
                await fetchTeamMembers(updated[0].id);
            } else {
                setActiveTeam(null);
                setOrgDepartment(null);
                setMem_info([]);
            }
        } catch (err) {
            console.error("Delete department error:", err);
            setDeleteDeptError("Couldn't delete the department. Please try again.");
        } finally {
            setDeletingDept(false);
        }
    };

    // Opens the confirmation window; the removal itself runs in confirmRemoveMember
    const handleRemoveMember = (targetUserId, name) => {
        if (!targetUserId || !activeTeam?.id || !canRemoveMembers) return;
        setRemoveMemberError("");
        setMemberToRemove({ userId: targetUserId, name: name || "this member" });
    };

    const closeRemoveMember = () => {
        if (removingMember) return;
        setMemberToRemove(null);
        setRemoveMemberError("");
    };

    const confirmRemoveMember = async () => {
        if (!memberToRemove || !activeTeam?.id) return;
        setRemovingMember(true);
        setRemoveMemberError("");
        try {
            const { error } = await supabase
                .from("memberships")
                .delete()
                .eq("user_id", memberToRemove.userId)
                .eq("team_space_id", activeTeam.id);

            if (error) {
                setRemoveMemberError("Couldn't remove the member: " + error.message);
                return;
            }
            setMemberToRemove(null);
            await fetchTeamMembers(activeTeam.id);
        } catch (err) {
            console.error("Remove member error:", err);
            setRemoveMemberError("Couldn't remove the member. Please try again.");
        } finally {
            setRemovingMember(false);
        }
    };

    const handleOpenChat = (recipient) => {
        // Dispatch custom event to notify SidebarRouter's global chat widget
        const event = new CustomEvent("open_coworker_chat", { detail: recipient });
        window.dispatchEvent(event);
    };

    // What the database allows in the department on screen (docs/RBAC.md)
    const shownDepartmentId = shownTeamId
    const canAddMembers = can("member.add", shownDepartmentId)
    const canRemoveMembers = can("member.remove", shownDepartmentId)
    const canCreateDepartment = can("department.create")
    // Templates start a workspace in this department (docs/TEMPLATES.md)
    const canUseTemplates = Boolean(shownDepartmentId) && can("project.create", shownDepartmentId)
    const canDeleteDepartment = can("department.delete")

// People still pending show under Pending invites, not as members
const joinedMembers = withoutPending(mem_info, shownPendingInvites)
const visibleMembers = sortMembers(filterMembers(withAvailability(joinedMembers, awayPeriods), searchQuery))

const pageTitle = isSuperAdmin
    ? (activeTeam ? activeTeam.name : "All Teams")
    : (activeDepartment?.name || activeTeam?.name || "Department Directory")
// Until the department is known, show a placeholder rather than a fallback title
const isTitleLoading = roleLoading || (loading && !activeTeam)
const openAddMember = () => setShowAddMemberModal(true)
const memberCount = loading ? null : joinedMembers.length

return (
    <div className="bg-canvas min-h-screen text-white font-sans antialiased flex flex-col">
        <Sidebar onCollapsedChange={setSidebarCollapsed} />
        <Header />
        <main className={`${sidebarCollapsed ? "md:ml-[72px]" : "md:ml-[260px]"} flex-1 flex flex-col transition-all duration-300 ease-out`}>
            <div className="p-4 md:p-lg flex-1 space-y-6 max-w-[1400px] w-full mx-auto">
                {loading && <span role="status" className="sr-only">Loading {isTitleLoading ? "Team Space" : pageTitle}…</span>}
                <PageHeader
                    title={pageTitle}
                    isTitleLoading={isTitleLoading}
                    meta={memberCount != null && (
                        <span className="inline-flex items-center h-6 px-2 rounded-md bg-line/60 text-small font-medium text-soft">
                            {memberCount} member{memberCount === 1 ? "" : "s"}
                        </span>
                    )}
                    // Members of several Team Spaces switch here; admins use the sidebar
                    description={!isSuperAdmin && !isAdminAnywhere ? <DepartmentSwitcher /> : null}
                    actions={(
                        <TeamSpaceActions
                            canUseTemplates={canUseTemplates}
                            templatesHref={`/templates?department=${encodeURIComponent(shownDepartmentId)}`}
                            canAddMembers={canAddMembers || canCreateDepartment}
                            canCreateDepartment={canCreateDepartment}
                            canDelete={isSuperAdmin && canDeleteDepartment && Boolean(activeTeam)}
                            isDeleting={deletingDept}
                            onAddMember={openAddMember}
                            onCreateDepartment={() => setShowCreateDeptModal(true)}
                            onDelete={() => handleDeleteDept(activeTeam.id)}
                        />
                    )}
                >
                    <Tabs
                        label="Team Space sections"
                        value={activeTab}
                        onChange={setActiveTab}
                        items={[
                            { id: "directory", label: "Members", icon: "groups" },
                            { id: "messages", label: "Messages", icon: "chat" },
                        ]}
                    />
                </PageHeader>

                {activeTab === "directory" && (
                    <div className="space-y-4">
                        {/* Owners and organization admins can look at any Team Space */}
                        {isSuperAdmin && allTeams.length > 1 && (
                            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Team Spaces">
                                {allTeams.map((team) => (
                                    <Chip key={team.id} isActive={activeTeam?.id === team.id} onClick={() => switchTeam(team)}>{team.name}</Chip>
                                ))}
                            </div>
                        )}
                        <div className="relative w-full sm:max-w-xs">
                            <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-[18px] text-muted" aria-hidden="true">search</span>
                            <input
                                type="search"
                                aria-label="Search members"
                                placeholder="Search name, email or job title"
                                className="w-full h-9 bg-field border border-line rounded-lg pl-9 pr-3 text-body text-white placeholder:text-faint focus:outline-none focus:border-accent-ink transition-colors"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>
                        <TeamMembers
                            members={visibleMembers}
                            teamId={shownDepartmentId}
                            isLoading={loading}
                            hasQuery={Boolean(searchQuery.trim())}
                            currentUserId={userId}
                            canRemove={canRemoveMembers}
                            onMessage={handleOpenChat}
                            onRemove={(member) => handleRemoveMember(member.user_id, member.name || member.email)}
                        />
                        {!loading && (
                            <PendingInvites
                                invites={shownPendingInvites}
                                teamId={shownDepartmentId}
                                teamName={activeTeam?.name}
                                canRevoke={canAddMembers}
                                error={isInvitesCurrent ? pendingInvites.error : ""}
                                onRevoked={() => {
                                    reloadPendingInvites()
                                    fetchTeamMembers(activeTeam.id)
                                }}
                            />
                        )}
                    </div>
                )}

                {/* Messages Tab */}
                {/* While switching, the last department's chat must not show under the new name */}
                {activeTab === "messages" && loading && (
                    <div role="status" className="flex flex-col items-center justify-center gap-3 py-20 text-muted text-sm">
                        <PlanetLoader className="text-[44px] text-accent-ink" />
                        Loading messages…
                    </div>
                )}
                {activeTab === "messages" && !loading && activeTeam && (
                    <div className="h-full">
                        <GroupChat 
                            departmentId={activeTeam.id} 
                            currentUserId={userId} 
                            members={mem_info} 
                        />
                    </div>
                )}
            </div>
        </main>

        {/* Create Department Modal */}
        {memberToRemove && (
            <RemoveMemberDialog
                name={memberToRemove.name}
                teamName={activeTeam?.name}
                error={removeMemberError}
                isRemoving={removingMember}
                onConfirm={confirmRemoveMember}
                onClose={closeRemoveMember}
            />
        )}

        {/* ── Delete department confirmation modal ── */}
        {deptToDelete && (
            <div
                className="fixed inset-0 z-[150] flex items-center justify-center p-4"
                style={{ background: "rgba(0,0,0,0.75)", backdropFilter: "blur(6px)" }}
                onClick={closeDeleteDept}
            >
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="delete-dept-title"
                    className="bg-surface1 border border-line rounded-2xl shadow-2xl w-full max-w-sm p-6"
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="flex items-center justify-center w-14 h-14 rounded-full bg-danger/10 border border-danger/20 mx-auto mb-4">
                        <span className="material-symbols-outlined text-danger text-[32px]" aria-hidden="true">delete_forever</span>
                    </div>

                    <h2 id="delete-dept-title" className="text-white font-semibold text-title text-center mb-2">Delete this department?</h2>
                    <p className="text-muted text-ui text-center mb-1">You are about to permanently delete</p>
                    <p className="text-white font-semibold text-body text-center mb-3">"{deptToDelete.name}"</p>
                    <p className="text-muted text-small text-center mb-6">
                        Every project in it, with all their tasks, files and chat channels, will also be removed, and everyone's membership of the department ends. This cannot be undone.
                    </p>
                    {deleteDeptError && (
                        <p role="alert" className="text-danger text-small text-center -mt-3 mb-4">{deleteDeptError}</p>
                    )}

                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={closeDeleteDept}
                            disabled={deletingDept}
                            className="flex-1 py-2.5 rounded-xl border border-line text-muted hover:bg-line hover:text-white text-ui font-semibold transition-colors cursor-pointer disabled:opacity-50"
                        >
                            No, keep it
                        </button>
                        <button
                            type="button"
                            onClick={confirmDeleteDept}
                            disabled={deletingDept}
                            className="flex-1 py-2.5 rounded-xl bg-danger-fill hover:bg-danger-fill/90 text-[#ffffff] text-ui font-semibold transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
                        >
                            {deletingDept ? (
                                <><PlanetLoader className="text-[16px]" />Deleting…</>
                            ) : (
                                <><span className="material-symbols-outlined text-[16px]" aria-hidden="true">delete</span>Yes, delete</>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        )}

        {showCreateDeptModal && canCreateDepartment && (
            <CreateDepartmentModal
                organizationId={organizationId}
                canAssignPeople={can("member.assign_role")}
                onClose={() => setShowCreateDeptModal(false)}
                onCreated={handleDeptCreated}
                onFailed={() => setToast(failedToast)}
            />
        )}
        <Toast toast={toast} onClose={closeToast} />

        {/* Invite several people at once: organization people join, new addresses get an email */}
        {showAddMemberModal && activeTeam && (
            <InvitePeopleModal
                organizationId={organizationId}
                teamSpaceId={activeTeam.id}
                teamSpaceName={activeTeam.name}
                onClose={() => setShowAddMemberModal(false)}
                onInvited={(teamId) => {
                    if (teamId !== activeTeam.id) return
                    fetchTeamMembers(teamId)
                    reloadPendingInvites()
                }}
            />
        )}

    </div>
)
}

export default Department;
