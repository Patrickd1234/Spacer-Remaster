import { SettingsSection, SettingsGroup, SettingRow, ComingSoonTag } from "./SettingsParts"

const APPS = [
    { id: "github", icon: "code", label: "GitHub", description: "Link pull requests and commits to tasks." },
    { id: "slack", icon: "chat", label: "Slack", description: "Post a daily digest of tasks to a channel." },
]

export default function AppsSection() {
    return (
        <SettingsSection title="Connected apps" description="Connect Spacer to the tools your team already uses.">
            <SettingsGroup>
                {APPS.map((app) => (
                    <SettingRow
                        key={app.id}
                        label={(
                            <span className="flex items-center gap-2">
                                <span className="material-symbols-outlined text-[18px] text-muted" aria-hidden="true">{app.icon}</span>
                                {app.label}
                            </span>
                        )}
                        description={app.description}
                    >
                        <ComingSoonTag />
                    </SettingRow>
                ))}
            </SettingsGroup>
        </SettingsSection>
    )
}
