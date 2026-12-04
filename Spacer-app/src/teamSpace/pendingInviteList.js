// A Team Space's pending invites: people invited who haven't signed in yet
// (migration 20261203090000_department_pending_invites). Pure so `npm test`
// can check it; the database calls are in pendingInvitesData.js.

/**
 * department_pending_invites() rows as the page uses them. `key` is unique
 * across both kinds ('account': an account made but never signed in, id is
 * the user's; 'invite': an invites row waiting for a first sign-in).
 */
export function toPendingInvites(rows) {
    return (rows || [])
        .filter((row) => row?.id && (row.kind === "account" || row.kind === "invite"))
        .map((row) => ({
            key: `${row.kind}:${row.id}`,
            kind: row.kind,
            id: row.id,
            email: row.email || "",
            name: row.name || "",
            role: row.role || "member",
            invitedAt: row.invited_at || null,
            invitedByName: row.invited_by_name || "",
        }))
}

/** The members list without people still pending (they show under Pending invites). */
export function withoutPending(members, pendingInvites) {
    const pendingIds = new Set(pendingInvites.filter((p) => p.kind === "account").map((p) => p.id))
    if (pendingIds.size === 0) return members
    return members.filter((m) => !pendingIds.has(m.user_id))
}

/** "Invited 3 days ago by Dana", "Invited today", … */
export function invitedLine(invite, timeAgo) {
    const when = invite.invitedAt ? `Invited ${timeAgo(invite.invitedAt).replace(/^Yesterday$/, "yesterday")}` : "Invited"
    return invite.invitedByName ? `${when} by ${invite.invitedByName}` : when
}
