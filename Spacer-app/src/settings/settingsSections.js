// The sections of the Settings page, in the order the side menu shows them.
// Personal sections first (everyone uses them), then the organization's.
// The open section is in the URL (?section=…), so a link can open one and
// Back returns to the one before.

export const SETTINGS_GROUPS = [
    { id: "personal", label: "Personal" },
    { id: "organization", label: "Organization" },
]

export const SETTINGS_SECTIONS = [
    { id: "account", group: "personal", label: "Account", icon: "person" },
    { id: "notifications", group: "personal", label: "Notifications", icon: "notifications" },
    { id: "appearance", group: "personal", label: "Appearance", icon: "palette" },
    { id: "security", group: "personal", label: "Security", icon: "shield_lock" },
    { id: "workspace", group: "organization", label: "General", icon: "domain" },
    { id: "apps", group: "organization", label: "Connected apps", icon: "extension" },
]

export const DEFAULT_SECTION = "account"

// Older links and names for a section (the page used to call them tabs)
const ALIASES = { team: "workspace", members: "workspace", integrations: "apps", general: "workspace" }

/** The section a ?section= value opens: a known id, an old name, or the default. */
export function sectionFromParam(value) {
    const key = String(value || "").trim().toLowerCase()
    if (SETTINGS_SECTIONS.some((s) => s.id === key)) return key
    return ALIASES[key] || DEFAULT_SECTION
}

/** The sections of one group, for the side menu. */
export const sectionsInGroup = (groupId) => SETTINGS_SECTIONS.filter((s) => s.group === groupId)
