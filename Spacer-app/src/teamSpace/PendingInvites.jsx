import { useState } from "react"
import { Button, Dialog } from "../components/ui"
import { Avatar } from "../general/GeneralParts"
import { timeAgo } from "../activityLabels"
import { RoleTag } from "./TeamMembers"
import { invitedLine } from "./pendingInviteList"
import { revokePendingInvite } from "./pendingInvitesData"

/**
 * People invited to a Team Space who haven't signed in yet, under the member
 * list, each with Revoke for people who may invite (member.add). Shown only to
 * people with invitation.view, and only when someone is pending.
 * onRevoked runs after an invite is taken back, to reload the page's lists.
 */
export default function PendingInvites({ invites, teamId, teamName, canRevoke, error, onRevoked }) {
    const [inviteToRevoke, setInviteToRevoke] = useState(null)
    const [isRevoking, setIsRevoking] = useState(false)
    const [revokeError, setRevokeError] = useState("")

    if (invites.length === 0 && !error) return null

    const openRevoke = (invite) => {
        setRevokeError("")
        setInviteToRevoke(invite)
    }
    const closeRevoke = () => {
        if (isRevoking) return
        setInviteToRevoke(null)
        setRevokeError("")
    }
    const confirmRevoke = async () => {
        setIsRevoking(true)
        setRevokeError("")
        const { error: failure } = await revokePendingInvite(teamId, inviteToRevoke)
        setIsRevoking(false)
        if (failure) {
            setRevokeError(failure)
            return
        }
        setInviteToRevoke(null)
        onRevoked()
    }

    return (
        <section aria-labelledby="pending-invites-title" className="space-y-2">
            <div className="flex items-center gap-2">
                <h2 id="pending-invites-title" className="text-ui font-semibold text-white">Pending invites</h2>
                {invites.length > 0 && (
                    <span className="inline-flex items-center h-6 px-2 rounded-md bg-line/60 text-small font-medium text-soft">{invites.length}</span>
                )}
            </div>
            {error && <p role="alert" className="text-small text-danger">{error}</p>}
            {invites.length > 0 && (
                <ul className="rounded-xl border border-line bg-panel divide-y divide-line">
                    {invites.map((invite) => (
                        <li key={invite.key} className="flex items-center gap-3 px-4 py-3">
                            <Avatar name={invite.name || invite.email} size="sm" />
                            <div className="min-w-0 flex-1">
                                <p className="text-ui font-medium text-white truncate">{invite.email}</p>
                                <p className="text-small text-muted truncate">{invitedLine(invite, timeAgo)}</p>
                            </div>
                            <span className="hidden sm:inline-flex"><RoleTag teamId={teamId} role={invite.role} /></span>
                            {canRevoke && (
                                <Button variant="ghost" size="sm" icon="person_cancel" onClick={() => openRevoke(invite)} aria-label={`Revoke the invite to ${invite.email}`}>
                                    Revoke
                                </Button>
                            )}
                        </li>
                    ))}
                </ul>
            )}

            {inviteToRevoke && (
                <Dialog
                    title="Revoke this invite?"
                    size="sm"
                    onClose={closeRevoke}
                    isDismissable={!isRevoking}
                    footer={(
                        <>
                            <Button variant="ghost" onClick={closeRevoke} disabled={isRevoking}>Keep it</Button>
                            <Button variant="danger" icon="person_cancel" isLoading={isRevoking} onClick={confirmRevoke}>Revoke</Button>
                        </>
                    )}
                >
                    <p className="text-ui text-soft">
                        <span className="font-semibold text-white">{inviteToRevoke.email}</span> won't join {teamName || "this Team Space"}. If it was the only Team Space they were invited to, the link in their invite email no longer gives them access to your organization. You can invite them again later.
                    </p>
                    {revokeError && <p role="alert" className="mt-3 text-small text-danger">{revokeError}</p>}
                </Dialog>
            )}
        </section>
    )
}
