import { useState } from "react"
import { Button } from "../components/ui"
import OrgLogoField from "../components/OrgLogoField"
import { SettingsSection, SettingsGroup, SettingRow, SETTINGS_INPUT_CLASS } from "./SettingsParts"

const NAME_MAX_LENGTH = 100

/**
 * The organization's name, logo and members. Everyone sees it; only people
 * who may update the organization (`canEdit`) can change it. onRename(name)
 * resolves to true once saved.
 */
export default function WorkspaceSection({ organizationId, savedName, memberCount, canEdit, onRename, onNotice }) {
    const [name, setName] = useState(savedName)
    const [isSaving, setIsSaving] = useState(false)
    const isChanged = name.trim() !== savedName.trim()

    const handleSubmit = async (e) => {
        e.preventDefault()
        setIsSaving(true)
        await onRename(name.trim())
        setIsSaving(false)
    }

    const memberLabel = memberCount == null ? "Counting…" : `${memberCount} ${memberCount === 1 ? "member" : "members"}`

    return (
        <SettingsSection title="General" description="Your organization as everyone in it sees it.">
            <SettingsGroup>
                <SettingRow
                    label="Organization name"
                    htmlFor="workspace-name"
                    description={canEdit ? "Shown in the sidebar and on every invite." : "Only organization admins can rename it."}
                    isStacked
                >
                    <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2 max-w-lg">
                        <input
                            id="workspace-name"
                            type="text"
                            maxLength={NAME_MAX_LENGTH}
                            disabled={!canEdit}
                            className={SETTINGS_INPUT_CLASS}
                            placeholder="e.g. My Organization"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                        />
                        {canEdit && (
                            <div className="flex gap-2 shrink-0">
                                <Button type="submit" variant="primary" isLoading={isSaving} disabled={!isChanged || !name.trim()}>Save</Button>
                                {isChanged && <Button variant="ghost" onClick={() => setName(savedName)} disabled={isSaving}>Cancel</Button>}
                            </div>
                        )}
                    </form>
                </SettingRow>
                <div className="px-4 sm:px-5 py-4">
                    {/* Saves as soon as a file is picked */}
                    <OrgLogoField organizationId={organizationId} organizationName={savedName} canEdit={canEdit} onNotice={onNotice} />
                </div>
            </SettingsGroup>

            <SettingsGroup title="People">
                <SettingRow label="Members" description={`${memberLabel}. Roles and departments are managed in the Directory.`}>
                    <Button to="/general/directory" size="sm" icon="badge">Open Directory</Button>
                </SettingRow>
            </SettingsGroup>
        </SettingsSection>
    )
}
