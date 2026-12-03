// Database calls for a Team Space's pending invites (migration
// 20261203090000_department_pending_invites). Each resolves to
// { data, error } with error a sentence for the person. (Not pendingInvites.js:
// the disk ignores case, and PendingInvites.jsx would resolve to it.)
import { supabase } from "../supabase"
import { isMissingFunction } from "../missingFunction"
import { toPendingInvites } from "./pendingInviteList"

/** Who's invited and hasn't joined; an empty list until the migration is applied. */
export async function fetchPendingInvites(teamSpaceId) {
    const { data, error } = await supabase.rpc("department_pending_invites", { p_team_space_id: teamSpaceId })
    if (!error) return { data: toPendingInvites(data), error: null }
    if (isMissingFunction(error)) return { data: [], error: null }
    console.error("Loading pending invites failed:", error)
    return { data: [], error: "Couldn't load the pending invites." }
}

/** Takes one invite back (see the migration for what that removes). */
export async function revokePendingInvite(teamSpaceId, invite) {
    const { error } = await supabase.rpc("revoke_department_invite", {
        p_team_space_id: teamSpaceId,
        p_kind: invite.kind,
        p_id: invite.id,
    })
    if (!error) return { error: null }
    console.error("Revoking an invite failed:", error)
    if (isMissingFunction(error)) return { error: "This needs a database update: run the 20261203090000_department_pending_invites migration in Supabase." }
    // The function's own messages are written for people (already joined, no permission…)
    return { error: error.message || "Couldn't take the invite back. Please try again." }
}
