import { useCallback, useState } from "react"
import { usePreferences } from "../PreferencesContext"
import { IconButton } from "../components/ui"
import Toast from "../components/Toast"
import { nextTheme, themeToggleLabel } from "./themeChoice"

// Light / dark switch in the header bar, so the theme is one click away
// instead of inside Settings > Appearance (which still has it). The choice is
// saved to the account like the other appearance preferences; if saving
// fails, the theme switches back and a notice says so.
export default function ThemeToggle() {
    const { preferences, updatePreferences } = usePreferences()
    const [isSaving, setIsSaving] = useState(false)
    const [toast, setToast] = useState(null)
    const closeToast = useCallback(() => setToast(null), [])
    const theme = preferences?.appearance?.theme || "dark"
    const label = themeToggleLabel(theme)

    const toggle = async () => {
        if (isSaving) return
        setIsSaving(true)
        const { error } = await updatePreferences("appearance", { theme: nextTheme(theme) })
        setIsSaving(false)
        if (error) setToast({ type: "error", title: "Couldn't change the theme.", message: "Check your connection and try again." })
    }

    return (
        <>
            <IconButton
                icon={theme === "light" ? "dark_mode" : "light_mode"}
                label={label}
                onClick={toggle}
                aria-busy={isSaving || undefined}
                className="rounded-full"
            />
            <Toast toast={toast} onClose={closeToast} />
        </>
    )
}
