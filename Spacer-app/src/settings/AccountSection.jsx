import { Button } from "../components/ui"
import { Avatar } from "../general/GeneralParts"
import { LeaveOrganizationButton } from "../components/OrgExitControls"
import { SettingsSection, SettingsGroup, SettingRow } from "./SettingsParts"

// Who you're signed in as (details are edited on the Profile page) and leaving the organization
export default function AccountSection({ user, avatarUrl, onAvatarError }) {
    return (
        <SettingsSection title="Account" description="Who you're signed in as. Your name, photo and details are on your profile.">
            <SettingsGroup>
                <div className="px-4 sm:px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={user.name || user.email} url={avatarUrl} size="md" onError={onAvatarError} />
                        <div className="min-w-0">
                            <p className="text-body font-medium text-white truncate">{user.name || "Your name"}</p>
                            <p className="text-small text-muted truncate">{user.email}</p>
                        </div>
                    </div>
                    <Button to="/profile" size="sm" icon="person">Edit profile</Button>
                </div>
                <SettingRow label="Role" description="Organization admins change roles in the Directory.">
                    <span className="inline-flex items-center h-6 px-2 rounded-md bg-line/60 text-small font-medium text-soft">{user.role}</span>
                </SettingRow>
            </SettingsGroup>

            <SettingsGroup title="Danger zone" tone="danger">
                <SettingRow label="Leave organization" description="Give up your access to this organization for good. Your sign-in stays yours.">
                    <LeaveOrganizationButton />
                </SettingRow>
            </SettingsGroup>
        </SettingsSection>
    )
}
