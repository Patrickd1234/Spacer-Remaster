import { useEffect, useState } from "react"
import { Avatar, Modal, Field, INPUT_CLASS, PrimaryButton, ErrorNote } from "./GeneralParts"
import { Button, IconButton } from "../components/ui"
import PhotoField from "../avatars/PhotoField"
import Select from "../components/Select"
import { RemoveFromOrganizationButton } from "../components/OrgExitControls"
import ResetTwoFactorButton from "../components/ResetTwoFactorButton"
import { roleKey, roleName } from "../permissions"
import { canEditRoles } from "./roleAssignment"
import RoleEditor from "./RoleEditor"
import AwayBadge, { AwayDot } from "../availability/AwayBadge"
const MAX_TAGS = 2
const TIME_ZONES = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : []

// "10:42 AM (WAT)" in the person's time zone; null if unset or unknown
function localTime(timezone) {
    if (!timezone) return null
    try {
        return new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit", timeZone: timezone, timeZoneName: "short" })
    } catch {
        return null
    }
}

function TeamTags({ teams }) {
    if (teams.length === 0) return null
    return (
        <div className="flex flex-wrap gap-1">
            {teams.slice(0, MAX_TAGS).map((t) => (
                <span key={t.id} className="inline-flex items-center h-6 px-2 rounded-md bg-line/60 text-small text-soft whitespace-nowrap">{t.name}</span>
            ))}
            {teams.length > MAX_TAGS && <span className="inline-flex items-center h-6 px-1 text-small text-muted">+{teams.length - MAX_TAGS}</span>}
        </div>
    )
}

const Dash = () => <span className="text-faint">—</span>

export function PersonCard({ person, isSelected, onOpen }) {
    return (
        <button
            type="button"
            onClick={onOpen}
            aria-current={isSelected ? "true" : undefined}
            className={`w-full text-left p-4 rounded-xl border bg-panel transition-colors cursor-pointer flex flex-col items-start gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ink/50 ${isSelected ? "border-accent-ink/60" : "border-line hover:border-line-strong"}`}
        >
            <div className="flex items-center gap-3 min-w-0 w-full">
                <span className="relative inline-flex shrink-0"><Avatar name={person.name} url={person.avatarUrl} /><AwayDot person={person} isDecorative /></span>
                <div className="min-w-0">
                    <p className="text-ui font-semibold text-white truncate">{person.name}</p>
                    <p className="text-small text-muted truncate">{person.job_title || "No job title yet"}</p>
                </div>
            </div>
            <AwayBadge person={person} />
            <TeamTags teams={person.teams} />
        </button>
    )
}

/**
 * Everyone as one table, like Jira's people list: name and email, job title,
 * Team Spaces, location and local time. A row (or its name, by keyboard) opens
 * the profile; isCompact drops the last columns while the profile is open.
 */
export function PeopleTable({ people, selectedId, isCompact, onOpen }) {
    const wide = isCompact ? "hidden" : "hidden xl:table-cell"
    const teamsColumn = isCompact ? "hidden" : "hidden lg:table-cell"
    return (
        <div className="rounded-xl border border-line bg-panel overflow-hidden">
            <table className="w-full text-left">
                <thead className="border-b border-line">
                    <tr className="text-caption font-semibold uppercase tracking-wider text-faint">
                        <th scope="col" className="px-4 py-2.5 font-semibold">Name</th>
                        <th scope="col" className="hidden md:table-cell px-4 py-2.5 font-semibold">Job title</th>
                        <th scope="col" className={`${teamsColumn} px-4 py-2.5 font-semibold`}>Team Spaces</th>
                        <th scope="col" className={`${wide} px-4 py-2.5 font-semibold`}>Location</th>
                        <th scope="col" className={`${wide} px-4 py-2.5 font-semibold`}>Local time</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-line">
                    {people.map((person) => {
                        const isSelected = person.id === selectedId
                        return (
                            <tr
                                key={person.id}
                                onClick={() => onOpen(person.id)}
                                className={`cursor-pointer transition-colors ${isSelected ? "bg-accent/5" : "hover:bg-raised/50"}`}
                            >
                                <td className="px-4 py-3 max-w-0 w-full md:max-w-none md:w-auto md:min-w-[15rem]">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <span className="relative inline-flex shrink-0"><Avatar name={person.name} url={person.avatarUrl} size="sm" /><AwayDot person={person} isDecorative /></span>
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2 min-w-0">
                                                <button
                                                    type="button"
                                                    aria-current={isSelected ? "true" : undefined}
                                                    onClick={(e) => { e.stopPropagation(); onOpen(person.id) }}
                                                    className="text-ui font-medium text-white truncate hover:underline cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ink/50"
                                                >
                                                    {person.name}
                                                </button>
                                                <AwayBadge person={person} />
                                            </div>
                                            <p className="text-small text-muted truncate">{person.email}</p>
                                            {person.job_title && <p className="md:hidden text-small text-soft truncate">{person.job_title}</p>}
                                        </div>
                                    </div>
                                </td>
                                <td className="hidden md:table-cell px-4 py-3 text-ui text-soft">{person.job_title || <Dash />}</td>
                                <td className={`${teamsColumn} px-4 py-3`}>{person.teams.length ? <TeamTags teams={person.teams} /> : <Dash />}</td>
                                <td className={`${wide} px-4 py-3 text-ui text-soft`}>{person.location || <Dash />}</td>
                                <td className={`${wide} px-4 py-3 text-ui text-soft whitespace-nowrap tabular-nums`}>{localTime(person.timezone) || <Dash />}</td>
                            </tr>
                        )
                    })}
                </tbody>
            </table>
        </div>
    )
}

function DrawerSection({ title, children }) {
    return (
        <section className="px-5 py-4 space-y-2.5">
            <h3 className="text-caption font-semibold uppercase tracking-wider text-faint">{title}</h3>
            {children}
        </section>
    )
}

// One label / value line in the profile panel
function Detail({ label, children }) {
    return (
        <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 items-baseline text-ui">
            <dt className="text-muted">{label}</dt>
            <dd className="text-soft min-w-0 break-words">{children}</dd>
        </div>
    )
}

// Right-side profile panel. Shows only what the viewer's access returns.
export function ProfileDrawer({ person, people, isMe, canSetManager, canRemove, canResetTwoFactor = false, canAssignRoles = false, departments = [], onClose, onMessage, onEdit, onSetManager, onRemoved, onRolesChanged }) {
    const manager = people.find((p) => p.id === person.reports_to)
    const time = localTime(person.timezone)
    const showRoleEditor = canEditRoles({ person, viewerId: isMe ? person.id : null, canAssign: canAssignRoles })

    useEffect(() => {
        // An open dialog (Edit profile) handles Escape itself
        const onKey = (e) => { if (e.key === "Escape" && !document.querySelector('[role="dialog"]')) onClose() }
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [onClose])

    return (
        <aside aria-label={`${person.name}'s profile`} className="bg-panel border border-line rounded-xl divide-y divide-line lg:sticky lg:top-20 motion-safe:animate-fade-in">
            <div className="relative px-5 pt-5 pb-4 space-y-4">
                <IconButton icon="close" label="Close profile" size="sm" onClick={onClose} className="absolute top-3 right-3" />
                <div className="flex items-center gap-4 pr-8 min-w-0">
                    <Avatar name={person.name} url={person.avatarUrl} size="lg" />
                    <div className="min-w-0">
                        <h2 className="text-title font-semibold text-white break-words">{person.name}</h2>
                        <p className="text-ui text-muted">{person.job_title || "No job title yet"}</p>
                        <AwayBadge person={person} className="mt-1.5" />
                    </div>
                </div>
                {person.away_back_on && person.away_note && <p className="text-small text-muted">{person.away_note}</p>}
                {isMe
                    ? <Button icon="edit" onClick={onEdit}>Edit profile</Button>
                    : <Button variant="primary" icon="chat" onClick={onMessage}>Message</Button>}
            </div>

            <DrawerSection title="About">
                {person.description && <p className="text-ui text-soft whitespace-pre-line">{person.description}</p>}
                <dl className="space-y-1.5">
                    <Detail label="Email"><a href={`mailto:${person.email}`} className="hover:text-white hover:underline">{person.email}</a></Detail>
                    {person.location && <Detail label="Location">{person.location}</Detail>}
                    {time && <Detail label="Local time">{time}</Detail>}
                </dl>
            </DrawerSection>

            {showRoleEditor ? (
                <DrawerSection title="Roles">
                    <RoleEditor key={person.id} person={person} departments={departments} onChanged={onRolesChanged} />
                </DrawerSection>
            ) : person.teams.length > 0 && (
                <DrawerSection title={`Team Spaces (${person.teams.length})`}>
                    <ul className="space-y-1.5">
                        {person.teams.map((t) => (
                            <li key={t.id} className="flex items-center justify-between gap-3 text-ui">
                                <span className="truncate text-soft">{t.name}</span>
                                <span className="text-small text-muted shrink-0">{roleName(roleKey(t.id, t.role))}</span>
                            </li>
                        ))}
                    </ul>
                </DrawerSection>
            )}

            <DrawerSection title="Access and reporting">
                <dl className="space-y-1.5">
                    <Detail label="Access">{person.orgRole ? roleName(person.orgRole) : "Team Space roles only"}</Detail>
                    <Detail label="Reports to">
                        {canSetManager ? (
                            <Select
                                aria-label={`Who ${person.name} reports to`}
                                className={`${INPUT_CLASS} py-1`}
                                value={person.reports_to || ""}
                                onChange={(e) => onSetManager(e.target.value || null)}
                            >
                                <option value="">No one</option>
                                {people.filter((p) => p.id !== person.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                            </Select>
                        ) : (manager?.name || <Dash />)}
                    </Detail>
                </dl>
            </DrawerSection>

            {/* The database also refuses if the person holds an organization role */}
            {(canRemove || canResetTwoFactor) && !isMe && (
                <div className="px-5 py-4 space-y-2">
                    {canResetTwoFactor && <ResetTwoFactorButton key={`2fa-${person.id}`} person={person} />}
                    {canRemove && <RemoveFromOrganizationButton key={person.id} person={person} onRemoved={onRemoved} />}
                </div>
            )}
        </aside>
    )
}

export function EditProfileForm({ person, onSave, onClose }) {
    const [form, setForm] = useState({
        name: person.name || "",
        job_title: person.job_title || "",
        location: person.location || "",
        timezone: person.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "",
        description: person.description || "",
    })
    const [avatarFile, setAvatarFile] = useState(null)
    const [errorMsg, setErrorMsg] = useState("")
    const [isSaving, setIsSaving] = useState(false)
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (!form.name.trim()) {
            setErrorMsg("Add your name.")
            return
        }
        setIsSaving(true)
        const fields = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim() || null]))
        const error = await onSave({ ...fields, name: form.name.trim() }, avatarFile)
        setIsSaving(false)
        if (error) setErrorMsg("Couldn't save your profile. Please try again.")
    }

    return (
        <Modal title="Edit your profile" onClose={onClose}>
            <form onSubmit={handleSubmit} className="space-y-4">
                {/* The file is kept until Save, so Cancel leaves the photo as it was */}
                <PhotoField name={form.name || person.name} url={person.avatarUrl} onPick={setAvatarFile} />
                <Field label="Name"><input className={INPUT_CLASS} value={form.name} onChange={set("name")} maxLength={100} required /></Field>
                <Field label="Job title"><input className={INPUT_CLASS} value={form.job_title} onChange={set("job_title")} maxLength={100} placeholder="e.g. Product Designer" /></Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Location"><input className={INPUT_CLASS} value={form.location} onChange={set("location")} maxLength={100} placeholder="e.g. Lagos, Nigeria" /></Field>
                    <Field label="Time zone">
                        <Select className={INPUT_CLASS} value={form.timezone} onChange={set("timezone")}>
                            <option value="">Not set</option>
                            {/* The browser's own zone (e.g. "UTC") can be missing from the list */}
                            {form.timezone && !TIME_ZONES.includes(form.timezone) && <option value={form.timezone}>{form.timezone}</option>}
                            {TIME_ZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
                        </Select>
                    </Field>
                </div>
                <Field label="About"><textarea className={`${INPUT_CLASS} min-h-[90px]`} value={form.description} onChange={set("description")} maxLength={1000} /></Field>
                {errorMsg && <ErrorNote>{errorMsg}</ErrorNote>}
                <div className="flex justify-end">
                    <PrimaryButton type="submit" icon="save" disabled={isSaving}>{isSaving ? "Saving…" : "Save"}</PrimaryButton>
                </div>
            </form>
        </Modal>
    )
}
