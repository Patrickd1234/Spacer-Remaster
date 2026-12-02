import { useEffect, useState } from "react"
import { Button, Dialog, SegmentedControl } from "../components/ui"
import Select from "../components/Select"
import { useRole } from "../RoleContext"
import { MAX_INVITES, addEmails, inviteSummary, resultsLine, DONE_STATES, RETRY_STATES } from "./inviteList"
import { runInvites } from "./inviteSend"
import { fetchMemberIds, fetchOrgPeople, fetchTeamSpaces, inviterFor } from "./inviteData"
import InviteEmailInput from "./InviteEmailInput"
import InviteResults from "./InviteResults"

const ROLES = [{ id: "member", label: "Member" }, { id: "admin", label: "Admin" }]
const ROLE_NOTE = {
    member: "Members work on the team space's projects.",
    admin: "Admins can also add and remove people in the team space.",
}
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

// The team spaces the person may add people to, when the dialog isn't opened from one
function useTeamSpaceChoices(organizationId, fixedId) {
    const { can } = useRole()
    const [state, setState] = useState({ list: [], error: null })
    useEffect(() => {
        if (fixedId || !organizationId) return undefined
        let active = true
        fetchTeamSpaces(organizationId).then(({ data, error }) => { if (active) setState({ list: data, error }) })
        return () => { active = false }
    }, [organizationId, fixedId])
    return { choices: state.list.filter((t) => can("member.add", t.id)), error: state.error }
}

// Who's in the organization, and who's already in the chosen team space
function useInviteContext(organizationId, teamSpaceId) {
    const [people, setPeople] = useState({ list: [], error: null, isLoaded: false })
    const [members, setMembers] = useState({ id: null, ids: new Set(), error: null })
    useEffect(() => {
        if (!organizationId) return undefined
        let active = true
        fetchOrgPeople(organizationId).then(({ data, error }) => { if (active) setPeople({ list: data, error, isLoaded: true }) })
        return () => { active = false }
    }, [organizationId])
    const loadMembers = (id) => fetchMemberIds(id).then(({ data, error }) => setMembers({ id, ids: data, error }))
    useEffect(() => {
        if (!teamSpaceId) return undefined
        let active = true
        fetchMemberIds(teamSpaceId).then(({ data, error }) => { if (active) setMembers({ id: teamSpaceId, ids: data, error }) })
        return () => { active = false }
    }, [teamSpaceId])
    const isCurrent = members.id === teamSpaceId
    // Until both are known everyone would look new, so sending waits
    const isReady = people.isLoaded && (!teamSpaceId || isCurrent)
    return { isReady, people: people.list, memberIds: isCurrent ? members.ids : new Set(), error: people.error || (isCurrent ? members.error : null), reloadMembers: () => loadMembers(teamSpaceId) }
}

function SummaryLine({ summary }) {
    const parts = [
        summary.people > 0 && `${plural(summary.people, "person joins", "people join")} straight away`,
        summary.newPeople > 0 && `${plural(summary.newPeople, "new person gets", "new people get")} an email to set up their account`,
        summary.members > 0 && `${summary.members} already here, skipped`,
    ].filter(Boolean)
    return (
        <div id="invite-people-summary" className="mt-2 space-y-1" aria-live="polite">
            <p className="text-caption text-muted">{parts.length ? parts.join(" · ") : `Paste a list, or type a name or email. Up to ${MAX_INVITES} at a time.`}</p>
            {summary.problem && <p className="text-caption text-danger">{summary.problem}</p>}
        </div>
    )
}

/**
 * Invite several people at once to a team space: people already in the
 * organization join straight away, new addresses get an email invite. Opened
 * from a team space (teamSpaceId given) or from anywhere (pick a team space).
 * onInvited(teamSpaceId) runs after a send where anyone joined or was invited.
 */
export default function InvitePeopleModal({ organizationId, teamSpaceId: fixedId = null, teamSpaceName = "", onClose, onInvited = () => {} }) {
    const { choices, error: choicesError } = useTeamSpaceChoices(organizationId, fixedId)
    const [pickedId, setPickedId] = useState("")
    const teamSpaceId = fixedId || pickedId || (choices.length === 1 ? choices[0].id : "")
    const teamName = fixedId ? teamSpaceName : choices.find((t) => t.id === teamSpaceId)?.name || ""
    const { isReady, people, memberIds, error, reloadMembers } = useInviteContext(organizationId, teamSpaceId)
    const [emails, setEmails] = useState([])
    const [role, setRole] = useState("member")
    const [step, setStep] = useState("compose") // compose | sending | done
    const [rows, setRows] = useState([])

    const entries = addEmails([], emails, people, memberIds)
    const summary = inviteSummary(entries)
    const canSend = summary.canSend && Boolean(teamSpaceId) && isReady

    const send = async () => {
        const toSend = entries.filter((e) => e.state === "person" || e.state === "new")
        // Rows start with no state: a spinner until their answer arrives
        setRows(toSend.map(({ email, name }) => ({ email, name })))
        setStep("sending")
        const results = await runInvites(toSend, inviterFor(teamSpaceId, role), {
            onResult: (email, result) => setRows((prev) => prev.map((r) => (r.email === email ? { ...r, ...result } : r))),
        })
        setStep("done")
        if (results.some((r) => r.state === "added" || r.state === "invited")) {
            reloadMembers()
            onInvited(teamSpaceId)
        }
    }
    const startOver = (keep) => {
        setEmails(keep)
        setRows([])
        setStep("compose")
    }
    const retryEmails = rows.filter((r) => RETRY_STATES.has(r.state)).map((r) => r.email)
    const isSending = step === "sending"

    const footer = step === "compose" ? (
        <>
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button variant="primary" icon="send" disabled={!canSend} onClick={send}>
                {summary.toSend > 0 ? `Invite ${plural(summary.toSend, "person", "people")}` : "Invite"}
            </Button>
        </>
    ) : (
        <>
            {step === "done" && retryEmails.length > 0 && <Button icon="refresh" onClick={() => startOver(retryEmails)}>Try {retryEmails.length} again</Button>}
            {step === "done" && <Button icon="person_add" onClick={() => startOver([])}>Invite more</Button>}
            <Button variant="primary" isLoading={isSending} disabled={isSending} onClick={onClose}>{isSending ? "Sending…" : "Done"}</Button>
        </>
    )

    return (
        <Dialog
            title={teamName ? `Invite people to ${teamName}` : "Invite people"}
            description={step === "compose" ? "People in your organization join straight away; new addresses get an email invite." : step === "done" ? resultsLine(rows) : `Sending ${plural(rows.length, "invite", "invites")}…`}
            onClose={onClose}
            isDismissable={!isSending}
            footer={footer}
            size="md"
        >
            {step === "compose" ? (
                <div className="space-y-5">
                    {!fixedId && (
                        <div>
                            <label htmlFor="invite-team-space" className="block text-small text-soft mb-1.5">Team space</label>
                            <Select id="invite-team-space" value={teamSpaceId} onChange={(e) => setPickedId(e.target.value)} className="w-full bg-canvas border border-line rounded-xl px-3 py-2 text-ui text-white focus:outline-none focus:border-accent-ink/60">
                                <option value="">{choices.length ? "Pick a team space" : "No team space you can add people to"}</option>
                                {choices.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                            </Select>
                        </div>
                    )}
                    <div>
                        <label htmlFor="invite-people-input" className="block text-small text-soft mb-1.5">People</label>
                        <InviteEmailInput
                            entries={entries}
                            people={people}
                            memberIds={memberIds}
                            describedBy="invite-people-summary"
                            onAdd={(added) => setEmails((prev) => [...new Set([...prev, ...added])])}
                            onRemove={(email) => setEmails((prev) => prev.filter((e) => e !== email))}
                        />
                        <SummaryLine summary={summary} />
                    </div>
                    <div>
                        <p className="text-small text-soft mb-1.5">Role in the team space</p>
                        <div className="flex flex-wrap items-center gap-3">
                            <SegmentedControl items={ROLES} value={role} onChange={setRole} label="Role in the team space" />
                            <p className="text-caption text-muted">{ROLE_NOTE[role]}</p>
                        </div>
                    </div>
                    {(error || choicesError) && <p role="alert" className="text-small text-danger">{error || choicesError}</p>}
                </div>
            ) : (
                <InviteResults rows={rows} />
            )}
            {step === "done" && rows.some((r) => !DONE_STATES.has(r.state)) && (
                <p className="text-caption text-muted mt-3">Anyone not sent can be tried again now, or invited later.</p>
            )}
        </Dialog>
    )
}
