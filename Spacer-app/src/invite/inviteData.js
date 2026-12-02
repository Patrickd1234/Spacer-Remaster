// Reads for the invite dialog, and the one call that adds or invites a person.
// Each read resolves to { data, error } with error a sentence for the person.
// Adding goes through the invite-department-member edge function, which checks
// the caller's member.add permission in the database for every person.
import { supabase } from "../supabase"
import { callEdgeFunction } from "../edgeFunctions"

/** The organization's people: [{ id, name, email }] by name */
export async function fetchOrgPeople(organizationId) {
    const { data, error } = await supabase.from("users").select("id, name, email").eq("organization_id", organizationId).order("name")
    if (error) {
        console.error("Loading the organization's people failed:", error)
        return { data: [], error: "Couldn't load your organization's people." }
    }
    return { data: data ?? [], error: null }
}

/** The user ids already in a team space */
export async function fetchMemberIds(teamSpaceId) {
    const { data, error } = await supabase.from("memberships").select("user_id").eq("team_space_id", teamSpaceId)
    if (error) {
        console.error("Loading the team space's members failed:", error)
        return { data: new Set(), error: "Couldn't load who's already in this team space." }
    }
    return { data: new Set((data ?? []).map((row) => row.user_id)), error: null }
}

/** The organization's team spaces: [{ id, name }] by name */
export async function fetchTeamSpaces(organizationId) {
    const { data, error } = await supabase.from("team_spaces").select("id, name").eq("organization_id", organizationId).order("name")
    if (error) {
        console.error("Loading team spaces failed:", error)
        return { data: [], error: "Couldn't load the team spaces." }
    }
    return { data: data ?? [], error: null }
}

/** A function that adds or invites one email to the team space with the role */
export const inviterFor = (teamSpaceId, role) => (email) =>
    callEdgeFunction("invite-department-member", { email, role, team_space_id: teamSpaceId })
