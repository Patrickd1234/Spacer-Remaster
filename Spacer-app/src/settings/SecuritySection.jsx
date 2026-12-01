import { useState } from "react"
import { Button } from "../components/ui"
import TwoFactorSettings from "../components/TwoFactorSettings"
import { changePassword } from "../passwordChange"
import { passwordStrengthError, PASSWORD_HINT } from "../passwordRules"
import { SettingsSection, SettingsGroup, SettingRow, ComingSoonTag, SETTINGS_INPUT_CLASS } from "./SettingsParts"

const EMPTY_FORM = { current: "", next: "", confirm: "" }

export default function SecuritySection({ onNotice }) {
    return (
        <SettingsSection title="Security" description="How you sign in, and what keeps your account safe.">
            {/* Its own bordered panel, so it sits beside the groups rather than in one */}
            <TwoFactorSettings onNotify={onNotice} />

            <SettingsGroup title="Password">
                <SettingRow label="Change password" description="You'll be signed out on your other devices." isStacked>
                    <PasswordForm onNotice={onNotice} />
                </SettingRow>
            </SettingsGroup>

            <SettingsGroup title="Developer">
                <SettingRow label="Personal access tokens" description="Tokens for the Spacer CLI and API webhooks.">
                    <ComingSoonTag />
                </SettingRow>
            </SettingsGroup>
        </SettingsSection>
    )
}

function PasswordForm({ onNotice }) {
    const [form, setForm] = useState(EMPTY_FORM)
    const [message, setMessage] = useState(null) // { type: "error" | "success", text }
    const [isSaving, setIsSaving] = useState(false)
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (form.next !== form.confirm) {
            setMessage({ type: "error", text: "The new passwords don't match." })
            return
        }
        const strengthError = passwordStrengthError(form.next)
        if (strengthError) {
            setMessage({ type: "error", text: strengthError })
            return
        }
        setIsSaving(true)
        // The server checks the current password, then signs out other devices
        const { error } = await changePassword(form.current, form.next)
        setIsSaving(false)
        if (error) {
            setMessage({ type: "error", text: error })
            return
        }
        setMessage({ type: "success", text: "Password changed. You've been signed out on your other devices." })
        setForm(EMPTY_FORM)
        onNotice("Password changed.")
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-3 max-w-sm">
            <PasswordInput id="password-current" label="Current password" autoComplete="current-password" value={form.current} onChange={set("current")} />
            <PasswordInput id="password-new" label="New password" autoComplete="new-password" value={form.next} onChange={set("next")} hint={PASSWORD_HINT} />
            <PasswordInput id="password-confirm" label="Confirm new password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} />
            {message && (
                <p role={message.type === "error" ? "alert" : "status"} className={`text-small ${message.type === "error" ? "text-danger" : "text-success"}`}>
                    {message.text}
                </p>
            )}
            <Button type="submit" variant="primary" isLoading={isSaving}>Change password</Button>
        </form>
    )
}

function PasswordInput({ id, label, hint = null, ...props }) {
    return (
        <div>
            <label htmlFor={id} className="block text-small font-medium text-soft mb-1">{label}</label>
            <input id={id} type="password" required className={SETTINGS_INPUT_CLASS} {...props} />
            {hint && <p className="text-caption text-muted mt-1">{hint}</p>}
        </div>
    )
}
