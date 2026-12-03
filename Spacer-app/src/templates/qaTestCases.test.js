// Run with: npm test
import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { workspaceTabs, validateRecord, toRecordRow, normalizeSteps } from "./templateEngine.js"
import { recordChanges, stepChanges, historyKind } from "./templateRecordView.js"
import { recordQueryPlan } from "./recordQuery.js"
import { valueText } from "./templateFormat.js"
import { referencedRecordTypes } from "./bi/recordRefsContext.js"
import { qaSummary, casesByCategory } from "./qa/qaMetrics.js"
import { STARTER_CATEGORIES, STARTER_MODULES, STARTER_TEST_CASES } from "./qa/fintechStarterSet.js"
import { caseRow, idsByName, missingCases, missingLists } from "./qa/starterPlan.js"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const read = (file) => JSON.parse(fs.readFileSync(path.join(HERE, file), "utf8"))
const DEFINITION = read("definitions/qa.test_cases.v1.json")
const typeOf = (key) => DEFINITION.recordTypes.find((t) => t.key === key)
const CASE = typeOf("testcase")
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`

const validValues = (overrides = {}) => ({
    name: "Transfer the minimum amount", description: "Checks the lower boundary.", project: id(1), module: id(2), category: id(3),
    priority: "high", requirement_ref: "", steps: [{ action: "Enter MIN", data: "MIN", expected: "Accepted" }],
    scenario_type: "edge", techniques: ["bva"], test_type: "functional", test_level: "system", interface: "ui",
    status: "draft", assignee: "", estimated_minutes: "", environment: "", preconditions: "", postconditions: "",
    ...overrides,
})

test("the definition the QA migration seeds is this file, unchanged", () => {
    const migration = fs.readFileSync(path.join(HERE, "../../supabase/migrations/20261202130000_qa_test_cases.sql"), "utf8")
    const match = /\$definition\$([\s\S]*?)\$definition\$/.exec(migration)
    assert.ok(match)
    assert.deepEqual(JSON.parse(match[1]), DEFINITION)
})

test("the workspace has the designed screens: Overview, Test Cases, Categories and Modules; a test case has its own page", () => {
    assert.deepEqual(workspaceTabs(DEFINITION).main.map((t) => t.label), ["Overview", "Test Cases", "Categories", "Modules"])
    assert.equal(CASE.page, true)
    assert.deepEqual(CASE.profileTabs.map((t) => t.kind), ["overview", "files", "history"])
})

test("every list, filter, summary and rule names a field its type has, and record fields point at types the template has", () => {
    const types = new Set(DEFINITION.recordTypes.map((t) => t.key))
    for (const type of DEFINITION.recordTypes) {
        const keys = new Set(type.fields.map((f) => f.key))
        const named = [...type.listFields, ...(type.filterFields ?? []), ...(type.summaryFields ?? []), ...(type.searchFields ?? []), ...(type.rules ?? []).map((r) => r.field)]
        for (const key of named) assert.ok(keys.has(key), `${type.key}: ${key}`)
        for (const field of type.fields.filter((f) => f.type === "record")) assert.ok(types.has(field.recordType), `${type.key}.${field.key}`)
        for (const column of type.countColumns ?? []) assert.ok(typeOf(column.recordType).fields.some((f) => f.key === column.field), column.key)
    }
    assert.deepEqual(referencedRecordTypes(DEFINITION), ["category", "module"])
})

test("pickers load the BI template's periods and units as before", () => {
    assert.deepEqual(referencedRecordTypes(read("definitions/bi.business_performance.v1.json")), ["period", "unit"])
})

test("steps: blank rows are dropped, test data is optional, and each step needs an action and an expected result", () => {
    assert.deepEqual(normalizeSteps([{ action: " Open ", data: "", expected: "Shown " }, { action: "", data: "", expected: "" }]), [{ action: "Open", expected: "Shown" }])
    assert.deepEqual(validateRecord(CASE, validValues()), {})
    assert.equal(validateRecord(CASE, validValues({ steps: [{ action: "", data: "", expected: "" }] })).steps, "Test steps is required.")
    assert.equal(validateRecord(CASE, validValues({ steps: [{ action: "Open", expected: "Shown" }, { action: "Pay", expected: "" }] })).steps, "Step 2 needs an expected result (at most 500 characters).")
    const many = Array.from({ length: 31 }, (_, i) => ({ action: `Step ${i}`, expected: "Done" }))
    assert.equal(validateRecord(CASE, validValues({ steps: many })).steps, "Test steps can have at most 30 steps.")
    assert.deepEqual(toRecordRow(CASE, validValues()).fields.steps, [{ action: "Enter MIN", data: "MIN", expected: "Accepted" }])
})

test("a test case too big to store is caught before saving, beside its biggest field", () => {
    const long = Array.from({ length: 30 }, () => ({ action: "a".repeat(500), data: "d".repeat(300), expected: "e".repeat(500) }))
    assert.match(validateRecord(CASE, validValues({ steps: long })).steps, /too long to save/)
})

test("the history says what changed in the steps, and what kind of change each entry was", () => {
    const before = [{ action: "Open", expected: "Shown" }, { action: "Pay", expected: "Paid" }]
    const after = [{ action: "Open", expected: "Form shown" }, { action: "Pay", expected: "Paid" }, { action: "Check history", expected: "Listed" }]
    assert.deepEqual(stepChanges(before, after), ["Step 1: expected result changed", "Added step 3: Check history"])
    assert.deepEqual(stepChanges(after, before), ["Step 1: expected result changed", "Removed step 3: Check history"])
    const row = (prior, next) => ({ action: "updated", prior_state: prior, new_state: next })
    const stored = (status, steps) => ({ title: "T", status, fields: { steps } })
    assert.equal(historyKind(CASE, row(stored("draft", before), stored("ready", after))), "status")
    assert.equal(historyKind(CASE, row(stored("draft", before), stored("draft", after))), "steps")
    assert.equal(historyKind(CASE, { action: "created" }), "created")
    assert.deepEqual(recordChanges(CASE, stored("draft", before), stored("draft", after)), ["Step 1: expected result changed", "Added step 3: Check history"])
    assert.equal(valueText(CASE.fields.find((f) => f.key === "steps"), [{ action: "Open", data: "x", expected: "Shown" }]), "1. Open [x] → Shown")
})

test("the library filters by category, module and project, which are record and Team Space fields", () => {
    const plan = recordQueryPlan(CASE, { filters: { category: id(3), status: "approved" } })
    assert.deepEqual(plan.eq, [["fields->>category", id(3)], ["status", "approved"]])
})

const record = (n, type, extra = {}) => ({ id: id(n), record_type: type, title: `R${n}`, status: null, fields: {}, created_at: `2026-12-0${n % 9 + 1}T10:00:00Z`, ...extra })

test("the Overview counts statuses, categories and ISTQB coverage; obsolete cases don't count as coverage", () => {
    const rows = [
        record(1, "category", { title: "Payments" }),
        record(2, "testcase", { status: "approved", fields: { category: id(1), scenario_type: "positive", techniques: ["ep"], test_type: "functional" } }),
        record(3, "testcase", { status: "draft", fields: { category: id(1), scenario_type: "negative", techniques: ["ep", "bva"], test_type: "security" } }),
        record(4, "testcase", { status: "obsolete", fields: { category: id(9), scenario_type: "edge", techniques: ["decision_table"], test_type: "functional" } }),
    ]
    const summary = qaSummary(DEFINITION, rows)
    assert.equal(summary.total, 3)
    assert.deepEqual(summary.byStatus.map((s) => [s.value, s.count]), [["draft", 1], ["ready", 0], ["approved", 1], ["obsolete", 1]])
    assert.deepEqual(summary.byCategory.map((c) => [c.label, c.count]), [["Payments", 2], ["Archived category", 1]])
    assert.deepEqual(summary.coverage.scenarios.map((s) => s.count), [1, 1, 0, 0])
    assert.equal(summary.coverage.techniques.find((t) => t.value === "ep").count, 2)
    assert.equal(summary.coverage.techniques.find((t) => t.value === "decision_table").count, 0)
    assert.ok(summary.coverage.gaps.includes("Edge case"))
    assert.equal(summary.recent.length, 3)
})

test("past six categories the rest are grouped", () => {
    const cats = Array.from({ length: 8 }, (_, i) => record(i + 1, "category", { title: `C${i + 1}` }))
    const cases = cats.map((c, i) => record(20 + i, "testcase", { fields: { category: c.id } }))
    const rows = casesByCategory(cases, cats)
    assert.equal(rows.length, 6)
    assert.deepEqual(rows.at(-1), { id: "other", label: "3 other categories", count: 3 })
})

test("every starter test case saves as the form would, and names a starter category and module", () => {
    const categories = new Set(STARTER_CATEGORIES.map((c) => c.name))
    const modules = new Set(STARTER_MODULES.map((m) => m.name))
    const titles = new Set()
    for (const item of STARTER_TEST_CASES) {
        assert.ok(categories.has(item.category), `${item.name}: ${item.category}`)
        assert.ok(modules.has(item.module), `${item.name}: ${item.module}`)
        assert.ok(!titles.has(item.name.toLowerCase()), `duplicate title ${item.name}`)
        titles.add(item.name.toLowerCase())
        // The set names its category and module; the form saves their ids
        const values = { ...validValues(), ...item, category: id(3), module: id(2), status: "draft" }
        assert.deepEqual(validateRecord(CASE, values), {}, item.name)
    }
})

test("the starter set covers what was asked: positive, negative, edge and end-to-end scenarios, EP, BVA, security and API tests", () => {
    const has = (pred) => STARTER_TEST_CASES.some(pred)
    for (const scenario of ["positive", "negative", "edge", "e2e"]) assert.ok(has((c) => c.scenario_type === scenario), scenario)
    for (const technique of ["ep", "bva", "decision_table", "state_transition", "error_guessing", "checklist"]) assert.ok(has((c) => c.techniques.includes(technique)), technique)
    assert.ok(has((c) => c.test_type === "security"))
    assert.ok(STARTER_TEST_CASES.filter((c) => c.interface === "api").length >= 4)
    // No product limit is made up: boundary cases name the requirement they need
    for (const c of STARTER_TEST_CASES.filter((t) => t.techniques.includes("bva") && t.scenario_type === "edge")) {
        assert.ok(/<[^>]+>|requirements|contract/.test(`${c.preconditions} ${c.description}`), c.name)
    }
})

test("adding the starter set again only adds what's missing, as Draft, with the workspace's records", () => {
    const rows = [
        record(1, "category", { title: "payments & transfers" }),
        record(2, "module", { title: "Funds transfer" }),
        record(3, "testcase", { title: STARTER_TEST_CASES[0].name }),
    ]
    const lists = missingLists(rows)
    assert.equal(lists.categories.length, STARTER_CATEGORIES.length - 1)
    assert.equal(lists.modules.length, STARTER_MODULES.length - 1)
    assert.equal(missingCases(rows).length, STARTER_TEST_CASES.length - 1)
    const transfer = STARTER_TEST_CASES.find((c) => c.module === "Funds transfer" && c.category === "Payments & transfers")
    const row = caseRow(CASE, transfer, { teamSpaceId: id(7), categoryIds: idsByName(rows, "category"), moduleIds: idsByName(rows, "module") })
    assert.equal(row.status, "draft")
    assert.equal(row.title, transfer.name)
    assert.equal(row.fields.category, id(1))
    assert.equal(row.fields.module, id(2))
    assert.equal(row.fields.project, id(7))
})
