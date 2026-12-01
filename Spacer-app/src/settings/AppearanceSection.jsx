import { SegmentedControl } from "../components/ui"
import { SettingsSection, SettingsGroup, SettingRow } from "./SettingsParts"

// Keys and values are the ones PreferencesContext applies (preferences.appearance);
// `fallback` is what it uses when nothing is saved
const APPEARANCE_SETTINGS = [
    {
        key: "theme", label: "Theme", fallback: "dark",
        description: "The sun / moon button in the top bar switches it too.",
        options: [{ id: "dark", label: "Dark", icon: "dark_mode" }, { id: "light", label: "Light", icon: "light_mode" }],
    },
    {
        key: "density", label: "Density", fallback: "comfortable",
        description: "How much space rows, cards and lists take.",
        options: [{ id: "compact", label: "Compact" }, { id: "comfortable", label: "Comfortable" }, { id: "spacious", label: "Spacious" }],
    },
    {
        key: "sidebarPosition", label: "Sidebar", fallback: "left",
        description: "Which side of the screen the sidebar sits on.",
        options: [{ id: "left", label: "Left" }, { id: "right", label: "Right" }],
    },
    {
        key: "animationSpeed", label: "Motion", fallback: "smooth",
        description: "How menus, dialogs and panels move. None turns it off.",
        options: [{ id: "smooth", label: "Smooth" }, { id: "fast", label: "Fast" }, { id: "none", label: "None" }],
    },
    {
        // Stored as `glassmorphism` (soft = solid), see docs/DESIGN_SYSTEM.md "Depth"
        key: "glassmorphism", label: "Cards", fallback: "soft",
        description: "Solid, frosted glass that lets the background show through, or flat without hover.",
        options: [{ id: "soft", label: "Solid" }, { id: "intense", label: "Frosted" }, { id: "flat", label: "Flat" }],
    },
]

export default function AppearanceSection({ appearance, onSave }) {
    return (
        <SettingsSection title="Appearance" description="How Spacer looks for you, on every device you sign in on.">
            <SettingsGroup>
                {APPEARANCE_SETTINGS.map((setting) => (
                    <SettingRow key={setting.key} label={setting.label} description={setting.description}>
                        <SegmentedControl
                            label={setting.label}
                            items={setting.options}
                            value={appearance[setting.key] || setting.fallback}
                            onChange={(id) => onSave({ ...appearance, [setting.key]: id })}
                        />
                    </SettingRow>
                ))}
            </SettingsGroup>
        </SettingsSection>
    )
}
