// What adding the fintech starter set would create in a workspace, worked out
// before anything is saved: the categories and modules it still needs, and
// the test cases whose titles aren't there yet (adding the set twice doesn't
// duplicate it). No imports from React or Supabase, so `npm test` can load it.
import { toRecordRow } from "../templateEngine.js"
import { STARTER_CATEGORIES, STARTER_MODULES, STARTER_TEST_CASES } from "./fintechStarterSet.js"

const key = (text) => String(text ?? "").trim().toLowerCase()

/** { categories, modules } still to add: the starter ones whose names the workspace's open records don't have */
export function missingLists(rows) {
    const open = (type) => new Set(rows.filter((r) => r.record_type === type && !r.archived_at).map((r) => key(r.title)))
    const categories = open("category")
    const modules = open("module")
    return {
        categories: STARTER_CATEGORIES.filter((c) => !categories.has(key(c.name))),
        modules: STARTER_MODULES.filter((m) => !modules.has(key(m.name))),
    }
}

/** The starter test cases whose titles the workspace's open test cases don't have yet */
export function missingCases(rows) {
    const titles = new Set(rows.filter((r) => r.record_type === "testcase" && !r.archived_at).map((r) => key(r.title)))
    return STARTER_TEST_CASES.filter((c) => !titles.has(key(c.name)))
}

/** A category or module of the set as a template_records row (name, description, the Team Space) */
export const listRow = (item, teamSpaceId) => ({
    title: item.name,
    status: null,
    owner_id: null,
    occurred_at: null,
    fields: { description: item.description, project: teamSpaceId },
})

/**
 * A starter test case as a template_records row, as the form would save it:
 * category and module become the ids of the workspace's records of those
 * names (idsByName: Map of lower-case name -> id), the project is the Team
 * Space, the status Draft, nobody assigned.
 */
export function caseRow(testCaseType, item, { teamSpaceId, categoryIds, moduleIds }) {
    const { name, category, module, ...rest } = item
    return toRecordRow(testCaseType, {
        ...rest,
        name,
        status: "draft",
        assignee: "",
        project: teamSpaceId,
        category: categoryIds.get(key(category)) ?? "",
        module: moduleIds.get(key(module)) ?? "",
        requirement_ref: "",
    })
}

/** Map of lower-case title -> id of the workspace's open records of a type */
export function idsByName(rows, type) {
    return new Map(rows.filter((r) => r.record_type === type && !r.archived_at).map((r) => [key(r.title), r.id]))
}
