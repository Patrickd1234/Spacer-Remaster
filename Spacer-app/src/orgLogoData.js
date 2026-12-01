// Reading, uploading and removing the organization's logo (rules in
// orgLogo.js). Whoever may rename the workspace (organization.update) can
// change it; the database and the storage rules check that, not this file.
import { supabase } from "./supabase"
import { createSignedLinks } from "./storageLinks"
import { GENERAL_MEDIA_BUCKET } from "./general/generalData"
import { ORG_LOGO_CHANGED_EVENT } from "./appEvents"
import { logoFileProblem, logoPath } from "./orgLogo"

const announce = (organizationId, path) =>
    window.dispatchEvent(new CustomEvent(ORG_LOGO_CHANGED_EVENT, { detail: { organizationId, path } }))

// A short-lived link to show the logo (the bucket is private); null if none
export async function signLogo(path) {
    if (!path) return null
    const links = await createSignedLinks(GENERAL_MEDIA_BUCKET, [path])
    return links.get(path) ?? null
}

// Errors when organizations.logo_path doesn't exist yet (migration
// 20261201140000_organization_logo not applied): Postgres and PostgREST codes
const MISSING_COLUMN_CODES = new Set(["42703", "PGRST204"])

// The organization's logo: { path, url, error, isUnavailable }; isUnavailable
// when the database doesn't have logos yet
export async function fetchOrgLogo(organizationId) {
    if (!organizationId) return { path: null, url: null, error: null }
    const { data, error } = await supabase.from("organizations").select("logo_path").eq("id", organizationId).maybeSingle()
    if (error && MISSING_COLUMN_CODES.has(error.code)) return { path: null, url: null, error: null, isUnavailable: true }
    if (error) {
        console.error("Loading the organization logo failed:", error)
        return { path: null, url: null, error: "Couldn't load the logo." }
    }
    const path = data?.logo_path ?? null
    return { path, url: await signLogo(path), error: null }
}

async function removeFile(path) {
    if (!path) return
    const { error } = await supabase.storage.from(GENERAL_MEDIA_BUCKET).remove([path])
    if (error) console.error("Removing the old logo file failed:", error)
}

// Points the organization at `path` (or none); false when the database
// skipped it because this person may not change the workspace
async function setLogoPath(organizationId, path) {
    const { data, error } = await supabase.from("organizations").update({ logo_path: path }).eq("id", organizationId).select("id")
    if (error) {
        console.error("Saving the organization logo failed:", error)
        return { error: "Couldn't save the logo. Please try again." }
    }
    if (!data?.length) return { error: "Only organization admins signed in with two-factor authentication can change the logo." }
    return { error: null }
}

// Uploads `file` as the new logo and removes the old one. Returns { path, url, error }.
export async function saveOrgLogo(organizationId, file, previousPath = null) {
    const problem = logoFileProblem(file)
    if (problem) return { path: null, url: null, error: problem }
    const path = logoPath(organizationId, file.name)
    const { error: uploadError } = await supabase.storage.from(GENERAL_MEDIA_BUCKET).upload(path, file, { contentType: file.type, upsert: false })
    if (uploadError) {
        console.error("Uploading the organization logo failed:", uploadError)
        return { path: null, url: null, error: "Couldn't upload the logo. Only organization admins can change it." }
    }
    const { error } = await setLogoPath(organizationId, path)
    if (error) {
        await removeFile(path)
        return { path: null, url: null, error }
    }
    if (previousPath && previousPath !== path) await removeFile(previousPath)
    announce(organizationId, path)
    return { path, url: await signLogo(path), error: null }
}

// Back to the initial. Returns { error }.
export async function removeOrgLogo(organizationId, path) {
    const { error } = await setLogoPath(organizationId, null)
    if (error) return { error }
    await removeFile(path)
    announce(organizationId, null)
    return { error: null }
}
