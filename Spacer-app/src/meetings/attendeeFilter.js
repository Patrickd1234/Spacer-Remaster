// Which attendees a meeting change removes, as one request (meetingData.js)

// The .or() filter matching these attendees: people by user_id, departments
// by team_space_id; null when there's nobody to remove
export function attendeeRemovalFilter(attendees) {
    const idsOf = (kind) => attendees.filter((a) => a.kind === kind).map((a) => a.id)
    const parts = [
        ["user_id", idsOf("user")],
        ["team_space_id", idsOf("team")],
    ].filter(([, ids]) => ids.length > 0).map(([column, ids]) => `${column}.in.(${ids.join(",")})`)
    return parts.length > 0 ? parts.join(",") : null
}
