// The Profile page's editable fields and their rules. The limits match the
// database (users_*_length_check, migration 20261030140000) and the
// Directory's edit form, so a value the page accepts always saves.

export const PROFILE_FIELDS = {
    name: { label: "Full name", maxLength: 100, isRequired: true, placeholder: "Add your name" },
    job_title: { label: "Job title", maxLength: 100, placeholder: "Add your job title" },
    location: { label: "Location", maxLength: 100, placeholder: "Add where you work from" },
    timezone: { label: "Time zone", maxLength: 64, placeholder: "Not set" },
    description: { label: "About", maxLength: 1000, placeholder: "Tell people what you work on" },
}

/**
 * The value to save for a field, or why it can't be saved. Text is trimmed;
 * an optional field left empty saves as null (cleared).
 * Returns { value, error } with exactly one of them set (value may be null).
 */
export function normalizeProfileField(key, raw) {
    const rules = PROFILE_FIELDS[key]
    if (!rules) return { value: null, error: "This field can't be changed here." }
    const text = String(raw ?? "").trim()
    if (!text) {
        return rules.isRequired
            ? { value: null, error: `Add your ${rules.label.toLowerCase()}.` }
            : { value: null, error: null }
    }
    if (text.length > rules.maxLength) {
        return { value: null, error: `Keep it to ${rules.maxLength} characters.` }
    }
    return { value: text, error: null }
}

// Loose on purpose: the sign-in service checks the address properly and sends
// confirmation links to it; this only catches typos before asking it to.
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Why a new sign-in email can't be requested, or null when it can. */
export function emailChangeError(raw, currentEmail) {
    const email = String(raw ?? "").trim()
    if (!email) return "Add an email address."
    if (!EMAIL_SHAPE.test(email)) return "That doesn't look like an email address."
    if (email.toLowerCase() === String(currentEmail || "").trim().toLowerCase()) return "That's already your email."
    return null
}

/**
 * The time zone list: "Not set", then every zone the browser knows. A saved
 * zone missing from that list (the browser's own "UTC" can be) is kept.
 */
export function timeZoneOptions(current, zones = supportedTimeZones()) {
    const extra = current && !zones.includes(current) ? [current] : []
    return [{ value: "", label: "Not set" }, ...[...extra, ...zones].map((zone) => ({ value: zone, label: zone.replaceAll("_", " ") }))]
}

const supportedTimeZones = () => (typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [])

/** "Product Designer · Lagos": the line under the name, from what's filled in. */
export function profileSubtitle(profile) {
    return [profile?.job_title, profile?.location].map((v) => String(v || "").trim()).filter(Boolean).join(" · ")
}
