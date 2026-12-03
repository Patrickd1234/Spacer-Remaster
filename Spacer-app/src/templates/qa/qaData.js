// Saving the fintech starter set (docs/TEMPLATES.md section 11). Each call
// returns { data, error } with error a sentence for the person.
import { supabase } from "../../supabase"
import { failed } from "../templatesData"
import { STARTER_TEST_CASES } from "./fintechStarterSet"
import { caseRow, idsByName, listRow, missingCases, missingLists } from "./starterPlan"

const LIST_COLUMNS = "id, record_type, title, archived_at"

async function insertLists(projectId, type, items, teamSpaceId) {
    if (items.length === 0) return { data: [], error: null }
    return supabase.from("template_records")
        .insert(items.map((item) => ({ ...listRow(item, teamSpaceId), project_id: projectId, record_type: type })))
        .select(LIST_COLUMNS)
}

/**
 * Adds the starter set to a workspace: first the categories and modules it
 * doesn't have yet, then the test cases it doesn't have yet, all as Draft in
 * the workspace's Team Space. `rows` are the workspace's open records. The
 * test cases go in as one insert, so either all of them are added or none.
 * Returns { added, skipped, lists } (lists: categories and modules added).
 */
export async function addStarterSet(projectId, testCaseType, rows) {
    const project = await supabase.from("project_spaces").select("team_space_id").eq("id", projectId).single()
    if (project.error || !project.data?.team_space_id) {
        return { data: null, error: failed(project.error ?? new Error("No team space"), "Reading the workspace", "Couldn't read this workspace's Team Space.") }
    }
    const teamSpaceId = project.data.team_space_id
    const lists = missingLists(rows)
    const [categories, modules] = await Promise.all([
        insertLists(projectId, "category", lists.categories, teamSpaceId),
        insertLists(projectId, "module", lists.modules, teamSpaceId),
    ])
    const listError = categories.error || modules.error
    if (listError) return { data: null, error: failed(listError, "Adding the starter categories and modules", "Couldn't add the starter categories and modules.") }

    const known = [...rows, ...categories.data, ...modules.data]
    const cases = missingCases(rows)
    const listCount = categories.data.length + modules.data.length
    if (cases.length === 0) return { data: { added: 0, skipped: STARTER_TEST_CASES.length, lists: listCount }, error: null }
    const ids = { teamSpaceId, categoryIds: idsByName(known, "category"), moduleIds: idsByName(known, "module") }
    const { error } = await supabase.from("template_records")
        .insert(cases.map((item) => ({ ...caseRow(testCaseType, item, ids), project_id: projectId, record_type: "testcase" })))
    if (error) return { data: null, error: failed(error, "Adding the starter test cases", "Couldn't add the starter test cases.") }
    return { data: { added: cases.length, skipped: STARTER_TEST_CASES.length - cases.length, lists: listCount }, error: null }
}
