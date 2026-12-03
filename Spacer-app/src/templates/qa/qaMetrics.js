// The numbers on the Test Case Management Overview (docs/TEMPLATES.md section
// 11): status counts, cases per category, ISTQB design coverage and the most
// recently changed cases. Worked out from the open records, never stored.
// No imports from React or Supabase, so `npm test` can load it.

const CASE_TYPE = "testcase"
export const TOP_CATEGORIES = 6
export const RECENT_CASES = 8

const fieldOf = (recordType, key) => recordType.fields.find((f) => f.key === key)
const percentOf = (count, total) => (total ? Math.round((count / total) * 100) : 0)

/** How many cases have each option of a choice field, in the definition's order */
function countOptions(field, cases, valueOf) {
    return field.options.map((option) => {
        const count = cases.filter((c) => valueOf(c) === option.value).length
        return { value: option.value, label: option.label, tone: option.tone ?? null, count, percent: percentOf(count, cases.length) }
    })
}

/** How many cases use each technique (a case can use several, or none) */
function countTechniques(field, cases) {
    const counts = field.options.map((option) => ({
        value: option.value,
        label: option.label,
        count: cases.filter((c) => (c.fields?.techniques ?? []).includes(option.value)).length,
    }))
    const none = cases.filter((c) => (c.fields?.techniques ?? []).length === 0).length
    return { counts, none }
}

/**
 * Cases per category, biggest first; past the top six the rest are "Other
 * categories". A category that's archived or gone reads as "Archived category".
 */
export function casesByCategory(cases, categories) {
    const names = new Map(categories.map((c) => [c.id, c.title]))
    const counts = new Map()
    for (const c of cases) {
        const id = c.fields?.category ?? null
        counts.set(id, (counts.get(id) ?? 0) + 1)
    }
    const rows = [...counts.entries()]
        .map(([id, count]) => ({ id, label: id && names.has(id) ? names.get(id) : "Archived category", count }))
        .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    if (rows.length <= TOP_CATEGORIES) return rows
    const rest = rows.slice(TOP_CATEGORIES - 1)
    return [...rows.slice(0, TOP_CATEGORIES - 1), { id: "other", label: `${rest.length} other categories`, count: rest.reduce((sum, r) => sum + r.count, 0) }]
}

/**
 * Everything the Overview shows, from the workspace's open records:
 * { total, byStatus, byCategory, coverage: { scenarios, techniques,
 * techniquesNone, testTypes, gaps }, recent }. Obsolete cases count in the
 * status breakdown but not in design coverage (they're no longer in use).
 */
export function qaSummary(definition, rows) {
    const caseType = definition.recordTypes.find((t) => t.key === CASE_TYPE)
    const cases = rows.filter((r) => r.record_type === CASE_TYPE && !r.archived_at)
    const categories = rows.filter((r) => r.record_type === "category")
    const inUse = cases.filter((c) => c.status !== "obsolete")
    const scenarios = countOptions(fieldOf(caseType, "scenario_type"), inUse, (c) => c.fields?.scenario_type)
    const techniques = countTechniques(fieldOf(caseType, "techniques"), inUse)
    const testTypes = countOptions(fieldOf(caseType, "test_type"), inUse, (c) => c.fields?.test_type)
    const byUpdate = (a, b) => String(b.updated_at ?? b.created_at).localeCompare(String(a.updated_at ?? a.created_at))
    return {
        total: cases.length,
        byStatus: countOptions(fieldOf(caseType, "status"), cases, (c) => c.status),
        byCategory: casesByCategory(cases, categories),
        coverage: {
            scenarios,
            techniques: techniques.counts,
            techniquesNone: techniques.none,
            testTypes,
            // Scenario types and techniques no case in use covers yet
            gaps: [...scenarios, ...techniques.counts].filter((item) => item.count === 0).map((item) => item.label),
        },
        recent: [...cases].sort(byUpdate).slice(0, RECENT_CASES),
    }
}
