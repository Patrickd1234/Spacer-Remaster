// Files picked on a new record's form (a test case's attachments), kept in
// the browser until the record is saved, then uploaded to it one by one.
// No imports from React or Supabase, so `npm test` can load it.

export const MAX_PENDING_FILES = 10

/** One key per picked file: the same file picked twice has the same key */
export const pendingFileKey = (file) => `${file.name}|${file.size}|${file.lastModified ?? 0}`

/**
 * The list with the newly picked files added: a file already in the list is
 * skipped, and past `max` the rest are left out with a problem saying so.
 * Returns { files, problems } (problems: sentences for the person).
 */
export function addPendingFiles(current, picked, max = MAX_PENDING_FILES) {
    const files = [...current]
    const problems = []
    for (const file of picked) {
        if (files.some((f) => pendingFileKey(f) === pendingFileKey(file))) continue
        if (files.length >= max) {
            problems.push(`At most ${max} files can be added here; add the others from the record's page once it's saved.`)
            break
        }
        files.push(file)
    }
    return { files, problems }
}

/**
 * Uploads the files one after another with `uploadOne(file)` (resolving to
 * { error }), telling `onProgress` "2 of 3" before each. Resolves to the
 * problems, one sentence per file that wasn't added; [] when all were.
 */
export async function uploadPendingFiles(files, uploadOne, onProgress = () => {}) {
    const problems = []
    for (const [index, file] of files.entries()) {
        onProgress(`${index + 1} of ${files.length}`)
        try {
            const { error } = await uploadOne(file)
            if (error) problems.push(error)
        } catch (error) {
            console.error("Uploading a file failed:", error)
            problems.push(`Couldn't upload ${file.name}.`)
        }
    }
    return problems
}
