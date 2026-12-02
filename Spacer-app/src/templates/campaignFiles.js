// A campaign's files and cover image (docs/TEMPLATES.md, T3b): what's
// accepted (the user's limits of 1 Dec 2026: files up to 25 MB, a cover up to
// 5 MB, folders one level deep), how names are stored, and the list's search,
// type filter and sorting. The database checks size and placement again
// (migration 20261201120000_campaign_files). No imports, so `npm test` can
// load it.

export const FILE_MAX_MB = 25
export const COVER_MAX_MB = 5
const MB = 1024 * 1024
const NAME_MAX = 120

const KINDS = {
    pdf: "document", doc: "document", docx: "document", txt: "document",
    xls: "spreadsheet", xlsx: "spreadsheet", csv: "spreadsheet",
    ppt: "presentation", pptx: "presentation",
    png: "image", jpg: "image", jpeg: "image", webp: "image", gif: "image",
    mp4: "video", mov: "video", webm: "video",
}
const COVER_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp"])
const ACCEPTED_LIST = "PDF, Word, Excel, PowerPoint, CSV, images, video"

export const FILE_ACCEPT = Object.keys(KINDS).map((ext) => `.${ext}`).join(",")
export const COVER_ACCEPT = ".png,.jpg,.jpeg,.webp"

const extensionOf = (name) => (String(name).includes(".") ? String(name).split(".").pop().toLowerCase() : "")
const megabytes = (size) => `${(size / MB).toFixed(1)} MB`

// First bytes each kind must start with (null matches anything)
const SIGNATURES = {
    pdf: [[0x25, 0x50, 0x44, 0x46]],
    png: [[0x89, 0x50, 0x4e, 0x47]],
    jpg: [[0xff, 0xd8, 0xff]],
    jpeg: [[0xff, 0xd8, 0xff]],
    gif: [[0x47, 0x49, 0x46, 0x38]],
    webp: [[0x52, 0x49, 0x46, 0x46]],
    docx: [[0x50, 0x4b, 0x03, 0x04], [0x50, 0x4b, 0x05, 0x06]],
    xlsx: [[0x50, 0x4b, 0x03, 0x04], [0x50, 0x4b, 0x05, 0x06]],
    pptx: [[0x50, 0x4b, 0x03, 0x04], [0x50, 0x4b, 0x05, 0x06]],
    mp4: [[null, null, null, null, 0x66, 0x74, 0x79, 0x70]],
    mov: [[null, null, null, null, 0x66, 0x74, 0x79, 0x70], [null, null, null, null, 0x6d, 0x6f, 0x6f, 0x76]],
}
const startsWith = (bytes, signature) => signature.every((b, i) => b === null || bytes[i] === b)
const isProgram = (bytes) => (bytes[0] === 0x4d && bytes[1] === 0x5a) || (bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46)

function contentProblem(name, ext, bytes) {
    if (!bytes) return null
    if (isProgram(bytes)) return `${name} looks like a program, not a document, so it can't be uploaded.`
    const signatures = SIGNATURES[ext]
    if (signatures && !signatures.some((s) => startsWith(bytes, s))) return `${name} isn't really a ${ext.toUpperCase()} file.`
    return null
}

/** Why a file can't be added to a campaign, or null. `bytes`: its first 8 bytes. */
// takers: what the files are for, in the message ("campaigns", "evidence")
export function checkCampaignFile(file, bytes, takers = "campaigns") {
    const ext = extensionOf(file.name)
    if (!KINDS[ext]) return `${file.name} isn't a kind of file ${takers} take${takers.endsWith("s") ? "" : "s"} (${ACCEPTED_LIST}).`
    if (!file.size) return `${file.name} is empty.`
    if (file.size > FILE_MAX_MB * MB) return `${file.name} is ${megabytes(file.size)}; files can be at most ${FILE_MAX_MB} MB.`
    return contentProblem(file.name, ext, bytes)
}

/** Why a picture can't be a campaign's cover, or null */
export function checkCoverImage(file, bytes) {
    const ext = extensionOf(file.name)
    if (!COVER_EXTENSIONS.has(ext)) return "Use a JPG, PNG or WebP picture."
    if (!file.size) return `${file.name} is empty.`
    if (file.size > COVER_MAX_MB * MB) return `${file.name} is ${megabytes(file.size)}; a cover can be at most ${COVER_MAX_MB} MB.`
    return contentProblem(file.name, ext, bytes)
}

/** "image", "document", "spreadsheet", "presentation", "video" or "other" */
export function fileKind(name, mime = "") {
    const kind = KINDS[extensionOf(name)]
    if (kind) return kind
    if (mime.startsWith("image/")) return "image"
    if (mime.startsWith("video/")) return "video"
    return "other"
}

/** A name safe as a storage key: letters, digits, dots, dashes, underscores; at most 120 characters, extension kept */
export function safeStorageName(name) {
    const clean = String(name).replace(/[^A-Za-z0-9._-]+/g, "-")
    if (clean.length <= NAME_MAX) return clean
    const ext = extensionOf(clean)
    return ext ? `${clean.slice(0, NAME_MAX - ext.length - 1)}.${ext}` : clean.slice(0, NAME_MAX)
}

export const totalSize = (files) => files.reduce((sum, f) => sum + (Number(f.size) || 0), 0)

const SORTS = {
    newest: (a, b) => String(b.created_at).localeCompare(String(a.created_at)),
    oldest: (a, b) => String(a.created_at).localeCompare(String(b.created_at)),
    name: (a, b) => a.name.localeCompare(b.name),
    size: (a, b) => (Number(b.size) || 0) - (Number(a.size) || 0),
}

/**
 * The rows the Files tab shows: at the top, its folders (with how many files
 * each holds) then the files outside any folder; inside a folder, its files.
 * Search and the kind filter apply to files; folders hide while filtering by
 * kind or searching.
 */
export function visibleFiles({ folders, files, folderId, query, kind, sort }) {
    const term = query.trim().toLowerCase()
    const inPlace = files
        .filter((f) => (f.folder_id ?? null) === (folderId ?? null))
        .filter((f) => !term || f.name.toLowerCase().includes(term))
        .filter((f) => kind === "all" || fileKind(f.name, f.type ?? "") === kind)
        .sort(SORTS[sort] ?? SORTS.newest)
    if (folderId || term || kind !== "all") return inPlace
    const folderRows = folders
        .map((folder) => ({ ...folder, isFolder: true, count: files.filter((f) => f.folder_id === folder.id).length }))
        .sort(sort === "name" || sort === "size" ? SORTS.name : SORTS[sort] ?? SORTS.newest)
    return [...folderRows, ...inPlace]
}
