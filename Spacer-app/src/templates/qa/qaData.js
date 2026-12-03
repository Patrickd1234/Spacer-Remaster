// Saving the fintech starter set (docs/TEMPLATES.md section 11). Each call
// returns { data, error } with error a sentence for the person.
import { supabase } from "../../supabase"
import { failed } from "../templatesData"
import { STARTER_TEST_CASES } from "./fintechStarterSet"
import { caseRow, idsByName, listRow, missingCases, missingLists } from "./starterPlan"

const LIST_COLUMNS = "id, record_type, title, archived_at"
// Every open test case, category and module is read before adding, not only
// the newest rows the Overview has, so the duplicate check sees them all
const EXISTING_LIMIT = 10000
// Said when the lists went in but the rest didn't: adding the set again finishes it
const PARTLY_ADDED = "Some starter categories and modules were added, but not everything. Add the starter set again to finish: what's already there is skipped."

async function fetchExisting(projectId) {
    return supabase.from("template_records").select(LIST_COLUMNS)
        .eq("project_id", projectId).in("record_type", ["testcase", "category", "module"]).is("archived_at", null)
        .limit(EXISTING_LIMIT)
}

async function insertLists(projectId, type, items, teamSpaceId) {
    if (items.length === 0) return { data: [], error: null }
    return supabase.from("template_records")
        .insert(items.map((item) => ({ ...listRow(item, teamSpaceId), project_id: projectId, record_type: type })))
        .select(LIST_COLUMNS)
}

/**
 * Adds the starter set to a workspace: first the categories and modules it
 * doesn't have yet, then the test cases it doesn't have yet, all as Draft in
 * the workspace's Team Space. What's there is read fresh, every open record of
 * those types. The test cases go in as one insert, so either all of them are
 * added or none; if they fail after the lists went in, the message says to
 * add the set again (nothing is duplicated).
 * Returns { added, skipped, lists } (lists: categories and modules added).
 */
export async function addStarterSet(projectId, testCaseType) {
    const [project, existing] = await Promise.all([
        supabase.from("project_spaces").select("team_space_id").eq("id", projectId).single(),
        fetchExisting(projectId),
    ])
    if (project.error || !project.data?.team_space_id) {
        return { data: null, error: failed(project.error ?? new Error("No team space"), "Reading the workspace", "Couldn't read this workspace's Team Space.") }
    }
    if (existing.error) return { data: null, error: failed(existing.error, "Reading the workspace's test cases", "Couldn't read this workspace's test cases.") }
    const rows = existing.data ?? []
    const teamSpaceId = project.data.team_space_id
    const lists = missingLists(rows)
    const [categories, modules] = await Promise.all([
        insertLists(projectId, "category", lists.categories, teamSpaceId),
        insertLists(projectId, "module", lists.modules, teamSpaceId),
    ])
    const listError = categories.error || modules.error
    if (listError) {
        const isPartial = (categories.data?.length ?? 0) + (modules.data?.length ?? 0) > 0
        return { data: null, error: isPartial ? PARTLY_ADDED : failed(listError, "Adding the starter categories and modules", "Couldn't add the starter categories and modules.") }
    }

    const known = [...rows, ...categories.data, ...modules.data]
    const cases = missingCases(rows)
    const listCount = categories.data.length + modules.data.length
    if (cases.length === 0) return { data: { added: 0, skipped: STARTER_TEST_CASES.length, lists: listCount }, error: null }
    const ids = { teamSpaceId, categoryIds: idsByName(known, "category"), moduleIds: idsByName(known, "module") }
    const { error } = await supabase.from("template_records")
        .insert(cases.map((item) => ({ ...caseRow(testCaseType, item, ids), project_id: projectId, record_type: "testcase" })))
    if (error) {
        if (listCount > 0) { console.error("Adding the starter test cases failed:", error); return { data: null, error: PARTLY_ADDED } }
        return { data: null, error: failed(error, "Adding the starter test cases", "Couldn't add the starter test cases.") }
    }
    return { data: { added: cases.length, skipped: STARTER_TEST_CASES.length - cases.length, lists: listCount }, error: null }
}
