// Reads and writes for a record's files, folders and cover image (migration
// 20261201120000_campaign_files). The bucket is private: pictures and
// downloads use links signed for an hour. Each call returns { data, error }
// with error a sentence for the person.
import { supabase } from "../supabase"
import { safeStorageName } from "./campaignFiles"

const BUCKET = "project-files"
const LINK_SECONDS = 60 * 60
const FILE_FIELDS = "id, project_id, record_id, folder_id, name, type, size, path, created_at, uploaded_by_id, uploaded_by"
const FOLDER_FIELDS = "id, project_id, record_id, name, created_by, created_at"
const MISSING_CODES = new Set(["42P01", "PGRST205", "42703"])
const READABLE_CODES = new Set(["42501", "23514", "22023", "P0001"])

function failed(error, action, fallback) {
    console.error(`${action} failed:`, error)
    if (MISSING_CODES.has(error?.code)) return "Campaign files need a database update: run the 20261201120000_campaign_files migration."
    if (error?.code === "23505") return "There's already a folder with that name."
    if (error?.code === "23503") return "Move or delete the folder's files first."
    return READABLE_CODES.has(error?.code) && error.message ? error.message : fallback
}

/** The first 8 bytes of a file, to check its content matches its kind */
export function readFirstBytes(file) {
    return new Promise((resolve) => {
        const reader = new FileReader()
        reader.onload = (e) => resolve(new Uint8Array(e.target.result))
        reader.onerror = () => resolve(null)
        reader.readAsArrayBuffer(file.slice(0, 8))
    })
}

/** Links that open each stored path for an hour: Map of path -> url */
export async function signedUrls(paths) {
    const unique = [...new Set(paths.filter(Boolean))]
    if (unique.length === 0) return new Map()
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(unique, LINK_SECONDS)
    if (error) {
        console.error("Signing file links failed:", error)
        return new Map()
    }
    return new Map((Array.isArray(data) ? data : []).filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl]))
}

/** A record's folders and files */
export async function fetchRecordFiles(recordId) {
    const [folders, files] = await Promise.all([
        supabase.from("record_file_folders").select(FOLDER_FIELDS).eq("record_id", recordId).order("name"),
        supabase.from("project_files").select(FILE_FIELDS).eq("record_id", recordId).order("created_at", { ascending: false }),
    ])
    const error = folders.error || files.error
    if (error) return { data: { folders: [], files: [] }, error: failed(error, "Loading files", "Couldn't load the files.") }
    return { data: { folders: folders.data ?? [], files: files.data ?? [] }, error: null }
}

/** Stores a file, then its row; if the row is refused, the stored file is removed again */
export async function uploadRecordFile({ projectId, recordId, folderId = null, file }) {
    const path = `${projectId}/files/${recordId}/${Date.now()}-${safeStorageName(file.name)}`
    const { error: storageError } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || undefined, upsert: false })
    if (storageError) return { data: null, error: failed(storageError, "Uploading the file", `Couldn't upload ${file.name}.`) }
    const { data, error } = await supabase.from("project_files").insert({
        project_id: projectId, record_id: recordId, folder_id: folderId, name: file.name, type: file.type || null,
        size: file.size, path, url: "",
    }).select(FILE_FIELDS).single()
    if (error) {
        await supabase.storage.from(BUCKET).remove([path])
        return { data: null, error: failed(error, "Saving the file", `Couldn't save ${file.name}.`) }
    }
    return { data, error: null }
}

/** Removes the row first, then the stored file, so a refused delete leaves both */
export async function deleteRecordFile(file) {
    const { data, error } = await supabase.from("project_files").delete().eq("id", file.id).select("id")
    if (error || !data?.length) return { error: error ? failed(error, "Deleting the file", `Couldn't delete ${file.name}.`) : `Couldn't delete ${file.name}. You may not have the right to.` }
    const { error: storageError } = await supabase.storage.from(BUCKET).remove([file.path])
    if (storageError) console.error("Removing the stored file failed:", storageError)
    return { error: null }
}

export async function updateRecordFile(fileId, changes) {
    const { data, error } = await supabase.from("project_files").update(changes).eq("id", fileId).select(FILE_FIELDS).maybeSingle()
    if (error || !data) return { data: null, error: error ? failed(error, "Changing the file", "Couldn't change the file.") : "Couldn't change the file. You may not have the right to." }
    return { data, error: null }
}

export async function createFolder(projectId, recordId, name) {
    const { data, error } = await supabase.from("record_file_folders").insert({ project_id: projectId, record_id: recordId, name }).select(FOLDER_FIELDS).single()
    if (error) return { data: null, error: failed(error, "Creating the folder", "Couldn't create the folder.") }
    return { data, error: null }
}

export async function renameFolder(folderId, name) {
    const { data, error } = await supabase.from("record_file_folders").update({ name }).eq("id", folderId).select(FOLDER_FIELDS).maybeSingle()
    if (error || !data) return { data: null, error: error ? failed(error, "Renaming the folder", "Couldn't rename the folder.") : "Couldn't rename the folder." }
    return { data, error: null }
}

export async function deleteFolder(folderId) {
    const { data, error } = await supabase.from("record_file_folders").delete().eq("id", folderId).select("id")
    if (error || !data?.length) return { error: error ? failed(error, "Deleting the folder", "Couldn't delete the folder.") : "Couldn't delete the folder." }
    return { error: null }
}

/** Stores a cover picture in the workspace's covers folder; resolves to its path */
export async function uploadCover(projectId, file) {
    const path = `${projectId}/covers/${Date.now()}-${safeStorageName(file.name)}`
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || undefined, upsert: false })
    if (error) return { data: null, error: failed(error, "Uploading the cover", "Couldn't upload the picture.") }
    return { data: path, error: null }
}
