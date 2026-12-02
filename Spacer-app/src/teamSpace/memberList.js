// A Team Space's member list: who matches the search, in what order, and how
// each role reads. Pure so `npm test` can check it. (Not teamMembers.js: the
// disk ignores case, and TeamMembers.jsx would resolve to it.)

import { roleKey, roleName } from "../permissions.js"

// Most responsibility first, like Jira's team list
const ROLE_ORDER = ["admin", "team_lead", "member", "viewer"]

const text = (value) => String(value || "").toLowerCase()

/** Members whose name, email or job title contains the search (any case). */
export function filterMembers(members, query) {
    const wanted = text(query).trim()
    if (!wanted) return members
    return members.filter((m) => [m.name, m.email, m.job_title].some((field) => text(field).includes(wanted)))
}

/** Admins, then team leads, members and viewers; by name within each. */
export function sortMembers(members) {
    const rank = (role) => {
        const at = ROLE_ORDER.indexOf(role)
        return at < 0 ? ROLE_ORDER.length : at
    }
    return [...members].sort((a, b) => rank(a.role) - rank(b.role) || text(a.name || a.email).localeCompare(text(b.name || b.email)))
}

/** "Department Admin", "Team Lead", "Member"… for a role in this department. */
export const memberRoleLabel = (teamSpaceId, role) => roleName(roleKey(teamSpaceId, role || "member"))
