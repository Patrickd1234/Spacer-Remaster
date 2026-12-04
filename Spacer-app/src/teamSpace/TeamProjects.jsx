import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { supabase, getSessionUser } from "../supabase"
import { useRole } from "../RoleContext"
import { mergeProjects } from "../partials/projectMemberships"
import { visibleProjects } from "../projectVisibility"
import { PROJECT_CREATED_EVENT } from "../appEvents"
import CreateProjectModal from "../partials/CreateProjectModal"
import { Button, EmptyState, SkeletonRows } from "../components/ui"

const PROJECT_COLUMNS = "id, name, description, team_space_id, due_date, team_lead"

function formatDeadline(iso) {
    if (!iso) return null
    const datePart = String(iso).slice(0, 10)
    const [year, month, day] = datePart.split("-").map(Number)
    if (!year || !month || !day) return null
    const d = new Date(year, month - 1, day)
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })
}

async function loadMyProjectIds(projectIds) {
    const user = await getSessionUser()
    if (!user || projectIds.length === 0) return { userId: user?.id ?? null, ids: new Set() }
    const [added, assigned] = await Promise.all([
        supabase.from("project_members").select("project_id").eq("user_id", user.id),
        supabase.from("tasks").select("project_id").eq("assignee_id", user.id).in("project_id", projectIds),
    ])
    const rows = [...(added.data || []), ...(assigned.data || [])]
    return { userId: user.id, ids: new Set(rows.map((r) => String(r.project_id))) }
}

/**
 * Projects belonging to a Team Space (owned by this department or shared via
 * an active cross-department link), filtered by the user's project visibility.
 */
export default function TeamProjects({ teamId, canCreateProject }) {
    const { isSuperAdmin, departments } = useRole()
    const [projects, setProjects] = useState([])
    const [loading, setLoading] = useState(true)
    const [searchQuery, setSearchQuery] = useState("")
    const [showCreateModal, setShowCreateModal] = useState(false)

    const roleKey = departments
        .map((d) => `${d.team_space_id}:${d.role}`)
        .sort()
        .join(",")

    useEffect(() => {
        if (!teamId) return undefined
        let active = true
        const load = async () => {
            setLoading(true)
            const { data: linkRows, error: linkError } = await supabase
                .from("project_departments")
                .select("project_id, team_space_id")
                .eq("team_space_id", teamId)
                .neq("status", "invited")

            const links = linkError ? [] : (linkRows || [])
            const linkedIds = [...new Set(links.map((l) => l.project_id))]

            const [main, linked] = await Promise.all([
                supabase.from("project_spaces").select(PROJECT_COLUMNS).eq("team_space_id", teamId),
                linkedIds.length > 0
                    ? supabase.from("project_spaces").select(PROJECT_COLUMNS).in("id", linkedIds)
                    : Promise.resolve({ data: [], error: null }),
            ])

            if (!active) return
            const allProjects = mergeProjects(
                main.error ? [] : (main.data || []),
                linked.error ? [] : (linked.data || [])
            )
            const mine = isSuperAdmin
                ? { userId: null, ids: new Set() }
                : await loadMyProjectIds(allProjects.map((p) => p.id))
            if (!active) return

            const myDepartments = roleKey
                ? roleKey.split(",").map((entry) => {
                    const [team_space_id, role] = entry.split(":")
                    return { team_space_id, role }
                })
                : []

            const allowed = visibleProjects({
                projects: allProjects,
                links,
                userId: mine.userId,
                isOrgAdmin: isSuperAdmin,
                myDepartments,
                myProjectIds: mine.ids,
            })
            setProjects(allowed)
            setLoading(false)
        }
        load()
        return () => { active = false }
    }, [teamId, isSuperAdmin, roleKey])

    useEffect(() => {
        if (!teamId) return undefined
        const onCreated = (event) => {
            const { project, extraDepartmentIds = [] } = event.detail || {}
            if (!project?.id) return
            const belongsHere = String(project.team_space_id) === String(teamId)
                || extraDepartmentIds.some((id) => String(id) === String(teamId))
            if (!belongsHere) return
            setProjects((prev) => mergeProjects(prev, [project]))
        }
        window.addEventListener(PROJECT_CREATED_EVENT, onCreated)
        return () => window.removeEventListener(PROJECT_CREATED_EVENT, onCreated)
    }, [teamId])

    const query = searchQuery.trim().toLowerCase()
    const visible = query
        ? projects.filter((p) => (p.name || "").toLowerCase().includes(query) || (p.description || "").toLowerCase().includes(query))
        : projects

    return (
        <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative w-full sm:max-w-xs">
                    <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-[18px] text-muted" aria-hidden="true">search</span>
                    <input
                        type="search"
                        aria-label="Search projects"
                        placeholder="Search projects"
                        className="w-full h-9 bg-field border border-line rounded-lg pl-9 pr-3 text-body text-white placeholder:text-faint focus:outline-none focus:border-accent-ink transition-colors"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>
                {canCreateProject && (
                    <Button icon="add" onClick={() => setShowCreateModal(true)}>
                        New project
                    </Button>
                )}
            </div>

            {loading ? (
                <SkeletonRows count={4} label="Loading projects" />
            ) : visible.length === 0 ? (
                <EmptyState
                    icon="folder_open"
                    isFramed
                    title={query ? "No projects match" : "No projects yet"}
                    description={query
                        ? "Try a different project name."
                        : "Projects in this Team Space will show up here."}
                    action={!query && canCreateProject ? (
                        <Button size="sm" icon="add" onClick={() => setShowCreateModal(true)}>
                            New project
                        </Button>
                    ) : null}
                />
            ) : (
                <div className="rounded-xl border border-line bg-panel overflow-hidden">
                    <table className="w-full text-left">
                        <thead className="border-b border-line">
                            <tr className="text-caption font-semibold uppercase tracking-wider text-faint">
                                <th scope="col" className="px-4 py-2.5 font-semibold">Project</th>
                                <th scope="col" className="hidden sm:table-cell px-4 py-2.5 font-semibold">Due date</th>
                                <th scope="col" className="w-px px-4 py-2.5"><span className="sr-only">Open</span></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                            {visible.map((project) => {
                                const isShared = String(project.team_space_id) !== String(teamId)
                                const deadline = formatDeadline(project.due_date)
                                return (
                                    <tr key={project.id} className="hover:bg-raised/50 transition-colors">
                                        <td className="px-4 py-3 max-w-0 w-full sm:max-w-none sm:w-auto">
                                            <Link
                                                to={`/project_page/${project.id}`}
                                                className="flex items-center gap-3 min-w-0 group"
                                            >
                                                <span className="w-8 h-8 rounded-lg bg-[var(--primary-color)]/15 text-accent-ink flex items-center justify-center shrink-0">
                                                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">folder</span>
                                                </span>
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <span className="text-ui font-medium text-white truncate group-hover:underline">
                                                            {project.name}
                                                        </span>
                                                        {isShared && (
                                                            <span className="inline-flex items-center h-5 px-1.5 rounded bg-info/10 text-info text-caption font-medium shrink-0">
                                                                Collab
                                                            </span>
                                                        )}
                                                    </div>
                                                    {project.description && (
                                                        <p className="text-small text-muted truncate mt-0.5">{project.description}</p>
                                                    )}
                                                    {deadline && (
                                                        <p className="sm:hidden text-caption text-muted mt-1">Due {deadline}</p>
                                                    )}
                                                </div>
                                            </Link>
                                        </td>
                                        <td className="hidden sm:table-cell px-4 py-3 text-ui text-soft whitespace-nowrap">
                                            {deadline || <span className="text-faint">—</span>}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <Link
                                                to={`/project_page/${project.id}`}
                                                aria-label={`Open ${project.name}`}
                                                className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-muted hover:text-white hover:bg-white/5 transition-colors"
                                            >
                                                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">chevron_right</span>
                                            </Link>
                                        </td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            {showCreateModal && (
                <CreateProjectModal
                    initialDepartmentId={teamId}
                    onClose={() => setShowCreateModal(false)}
                />
            )}
        </div>
    )
}
