import { SettingsSection, SettingsGroup, SettingRow, Switch } from "./SettingsParts"

// Keys are the ones the email functions read (preferences.notifications)
const EMAIL_SETTINGS = [
    { key: "emailAlerts", label: "Email from Spacer", description: "Off stops every email Spacer sends you." },
    { key: "taskAssigned", label: "Task assignments and due dates", description: "When a task is assigned to you, and when one of yours is due today or tomorrow. Also the daily task reminders in the bell." },
    { key: "projectUpdates", label: "Added to a project", description: "When someone adds you to a project." },
]

export default function NotificationsSection({ notifications, onSave }) {
    return (
        <SettingsSection title="Notifications" description="What Spacer emails you. Notifications in the bell always show.">
            <SettingsGroup title="Email">
                {EMAIL_SETTINGS.map((item) => (
                    <SettingRow key={item.key} label={item.label} description={item.description}>
                        <Switch
                            label={item.label}
                            isOn={notifications[item.key]}
                            onChange={(isOn) => onSave({ ...notifications, [item.key]: isOn })}
                        />
                    </SettingRow>
                ))}
            </SettingsGroup>
        </SettingsSection>
    )
}
