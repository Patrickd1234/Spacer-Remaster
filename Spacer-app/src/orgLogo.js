// The organization's logo (sidebar, Settings > General & Workspace): which
// files are accepted and where they're stored. Kept free of Supabase so
// `npm test` can load it; the uploads are in orgLogoData.js.
//
// Files go to the private general-media bucket under logos/<organization id>/
// (migration 20261201140000_organization_logo). The bucket takes jpeg, png,
// webp and gif up to 5 MB; a logo is held to 2 MB so the sidebar stays quick.
// No SVG: it can carry scripts.

export const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"]
export const LOGO_ACCEPT = LOGO_TYPES.join(",")
export const LOGO_MAX_BYTES = 2 * 1024 * 1024

// Why a file can't be the logo, or null when it can
export function logoFileProblem(file) {
    if (!file) return "Choose an image file."
    if (!LOGO_TYPES.includes(file.type)) return "Use a PNG, JPG, WebP or GIF image."
    if (file.size > LOGO_MAX_BYTES) return "That image is over 2 MB. Use a smaller one."
    return null
}

// A new path for each upload (logos/<org>/<time>-<name>), so a changed logo
// never shows the old image from a cached link
export function logoPath(organizationId, fileName, now = Date.now()) {
    const safeName = String(fileName || "logo").replace(/[^\w.-]+/g, "_").slice(-60) || "logo"
    return `logos/${organizationId}/${now}-${safeName}`
}

// What the sidebar shows without a logo: the first letter of the name
export const orgInitial = (name) => (String(name || "").trim().charAt(0) || "?").toUpperCase()
