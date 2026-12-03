import { Link } from "react-router-dom"
import { EmptyState, IconButton, Menu, SkeletonRows } from "../components/ui"
import { Avatar } from "../general/GeneralParts"
import AwayBadge, { AwayDot } from "../availability/AwayBadge"
import { memberRoleLabel } from "./memberList"

// Admin roles get a tint so they stand out in a long list; the rest stay quiet
const ROLE_TONES = {
    admin: "bg-accent/10 text-accent-ink",
    team_lead: "bg-info/10 text-info",
}

export function RoleTag({ teamId, role }) {
    return (
        <span className={`inline-flex items-center h-6 px-2 rounded-md text-small font-medium whitespace-nowrap ${ROLE_TONES[role] || "bg-line/60 text-soft"}`}>
            {memberRoleLabel(teamId, role)}
        </span>
    )
}

/**
 * A Team Space's people as one table, like Jira's team list: name and email,
 * role, job title, and per row Message and (for people who may) Remove.
 * Names open the person's profile in the Directory.
 */
export default function TeamMembers({ members, teamId, isLoading, hasQuery, currentUserId, canRemove, onMessage, onRemove }) {
    if (isLoading) return <SkeletonRows count={6} label="Loading members" />
    if (members.length === 0) {
        return (
            <EmptyState
                icon="person_search"
                isFramed
                title={hasQuery ? "No one matches" : "No members yet"}
                description={hasQuery ? "Try a different name, email or job title." : "Add people to this Team Space and they show up here."}
            />
        )
    }
    return (
        <div className="rounded-xl border border-line bg-panel overflow-hidden">
            <table className="w-full text-left">
                <thead className="border-b border-line">
                    <tr className="text-caption font-semibold uppercase tracking-wider text-faint">
                        <th scope="col" className="px-4 py-2.5 font-semibold">Name</th>
                        <th scope="col" className="hidden sm:table-cell px-4 py-2.5 font-semibold">Role</th>
                        <th scope="col" className="hidden md:table-cell px-4 py-2.5 font-semibold">Job title</th>
                        <th scope="col" className="w-px px-4 py-2.5"><span className="sr-only">Actions</span></th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-line">
                    {members.map((member) => {
                        const id = member.user_id
                        const name = member.name || member.email || "Team member"
                        const isMe = id === currentUserId
                        return (
                            <tr key={id} className="hover:bg-raised/50 transition-colors">
                                <td className="px-4 py-3 max-w-0 w-full sm:max-w-none sm:w-auto sm:min-w-[15rem]">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <span className="relative inline-flex shrink-0">
                                            <Avatar name={name} userId={id} size="sm" />
                                            <AwayDot person={member} isDecorative />
                                        </span>
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2 min-w-0">
                                                <Link to={`/general/directory?person=${encodeURIComponent(id)}`} className="text-ui font-medium text-white truncate hover:underline">
                                                    {name}{isMe && <span className="text-muted font-normal"> (you)</span>}
                                                </Link>
                                                <AwayBadge person={member} />
                                            </div>
                                            <p className="text-small text-muted truncate">{member.email}</p>
                                            <div className="sm:hidden mt-1"><RoleTag teamId={teamId} role={member.role} /></div>
                                        </div>
                                    </div>
                                </td>
                                <td className="hidden sm:table-cell px-4 py-3"><RoleTag teamId={teamId} role={member.role} /></td>
                                <td className="hidden md:table-cell px-4 py-3 text-ui text-soft">
                                    {member.job_title || <span className="text-faint">—</span>}
                                </td>
                                <td className="px-4 py-3">
                                    <div className="flex items-center justify-end gap-1">
                                        {!isMe && <IconButton icon="chat" label={`Message ${name}`} size="sm" onClick={() => onMessage(member)} />}
                                        {canRemove && !isMe && (
                                            <Menu
                                                label={`More for ${name}`}
                                                variant="ghost"
                                                size="sm"
                                                items={[{ label: "Remove from Team Space", icon: "person_remove", isDanger: true, onClick: () => onRemove(member) }]}
                                            />
                                        )}
                                    </div>
                                </td>
                            </tr>
                        )
                    })}
                </tbody>
            </table>
        </div>
    )
}
