// Run with: npm test
// Test Case Management: an approved case changed by a non-manager goes back
// for review; files picked on the Create form; files in the history.
import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { fileChangeLine, filesTabOf, filesViewText, historyKind, historyKinds, reviewOnEditRule } from "./templateRecordView.js"
import { addPendingFiles, pendingFileKey, uploadPendingFiles, MAX_PENDING_FILES } from "./pendingFiles.js"
import { describeActivity } from "../activityLabels.js"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const read = (file) => JSON.parse(fs.readFileSync(path.join(HERE, file), "utf8"))
const CASE = read("definitions/qa.test_cases.v1.json").recordTypes.find((t) => t.key === "testcase")
const CAMPAIGN = read("definitions/marketing.campaign_planner.v1.json").recordTypes.find((t) => t.key === "campaign")
const MIGRATION = fs.readFileSync(path.join(HERE, "../../supabase/migrations/20261202130000_qa_test_cases.sql"), "utf8")

test("the review rule sends an approved case back to a status a member may set", () => {
    const rule = CASE.rules.find((r) => r.type === "reviewOnEdit")
    const status = CASE.fields.find((f) => f.key === CASE.statusField)
    const managerOnly = CASE.rules.find((r) => r.type === "managerOnlyValues").values
    assert.equal(rule.field, CASE.statusField)
    assert.ok(status.options.some((o) => o.value === rule.to))
    assert.ok(!managerOnly.includes(rule.to), "a member's edit must not set a manager-only status")
    assert.ok(rule.from.every((v) => status.options.some((o) => o.value === v)))
})

test("the form warns a member editing an approved case, not a manager, and not other statuses", () => {
    const approved = { id: "r1", status: "approved" }
    assert.match(reviewOnEditRule(CASE, approved, false).message, /back to Ready for review/)
    assert.equal(reviewOnEditRule(CASE, approved, true), null)
    assert.equal(reviewOnEditRule(CASE, { ...approved, status: "ready" }, false), null)
    assert.equal(reviewOnEditRule(CASE, null, false), null)
    assert.equal(reviewOnEditRule(CAMPAIGN, { id: "c1", status: "active" }, false), null)
})

test("the migration applies the review rule and logs record files", () => {
    assert.match(MIGRATION, /r ->> 'type' = 'reviewOnEdit'/)
    assert.match(MIGRATION, /new\.status := v_rule ->> 'to'/)
    assert.match(MIGRATION, /'managerOnlyValues', 'reviewOnEdit'/)
    assert.match(MIGRATION, /after insert or delete or update of name, folder_id on public\.project_files/)
})

test("files added, removed, renamed and moved show in the history in the record type's own words", () => {
    const added = { action: "file_added", new_state: { name: "evidence.pdf" } }
    const removed = { action: "file_removed", new_state: { name: "evidence.pdf" } }
    assert.equal(historyKind(CASE, added), "files")
    assert.equal(historyKind(CASE, removed), "files")
    assert.equal(fileChangeLine(CASE, added), "Added attachment “evidence.pdf”")
    assert.equal(fileChangeLine(CAMPAIGN, removed), "Removed file “evidence.pdf”")
    assert.equal(fileChangeLine(CASE, { action: "updated" }), null)
    assert.equal(fileChangeLine(CASE, { action: "file_renamed", new_state: { name: "b.pdf", old_name: "a.pdf" } }), "Renamed attachment “a.pdf” → “b.pdf”")
    assert.equal(fileChangeLine(CASE, { action: "file_moved", new_state: { name: "b.pdf", folder: "Evidence" } }), "Moved attachment “b.pdf” to Evidence")
    assert.equal(fileChangeLine(CASE, { action: "file_moved", new_state: { name: "b.pdf", folder: null } }), "Moved attachment “b.pdf” out of its folder")
    assert.equal(historyKind(CASE, { action: "file_moved", new_state: {} }), "files")
    assert.equal(historyKinds(CASE).find((k) => k.value === "files").label, "Attachments changed")
    assert.equal(historyKinds(CAMPAIGN).find((k) => k.value === "files").label, "Files changed")
    const entry = { entity_type: "template_record", action: "file_removed", new_state: { name: "evidence.pdf", record_key: "TC-004" } }
    assert.equal(describeActivity(entry).title, "Removed “evidence.pdf” from TC-004")
    assert.equal(describeActivity({ ...entry, action: "file_renamed", new_state: { ...entry.new_state, old_name: "a.pdf" } }).title, "Renamed “a.pdf” to “evidence.pdf” on TC-004")
    assert.equal(describeActivity({ ...entry, action: "file_moved", new_state: { ...entry.new_state, folder: "Evidence" } }).title, "Moved “evidence.pdf” to Evidence on TC-004")
})

test("the files tab names itself after the record type", () => {
    assert.equal(filesTabOf(CASE).label, "Attachments")
    assert.deepEqual(filesViewText(CASE), { title: "Test Case Attachments", description: filesTabOf(CASE).description, takers: "test cases" })
    assert.deepEqual(filesViewText(CAMPAIGN), { title: "Campaign Files", takers: "campaigns" })
    assert.deepEqual(filesViewText({ label: "Period", plural: "Periods" }), {})
})

const file = (name, size = 10, lastModified = 1) => ({ name, size, lastModified })

test("files picked on the Create form: no duplicates, and at most ten", () => {
    const first = addPendingFiles([], [file("a.pdf"), file("a.pdf"), file("b.png")])
    assert.deepEqual(first.files.map((f) => f.name), ["a.pdf", "b.png"])
    assert.deepEqual(first.problems, [])
    assert.notEqual(pendingFileKey(file("a.pdf")), pendingFileKey(file("a.pdf", 11)))
    const many = Array.from({ length: MAX_PENDING_FILES + 2 }, (_, i) => file(`f${i}.pdf`))
    const capped = addPendingFiles([], many)
    assert.equal(capped.files.length, MAX_PENDING_FILES)
    assert.equal(capped.problems.length, 1)
})

test("after saving, files upload one by one and the ones that fail are named", async () => {
    const progress = []
    const problems = await uploadPendingFiles([file("a.pdf"), file("b.pdf"), file("c.pdf")], async (f) => {
        if (f.name === "b.pdf") return { error: "Couldn't upload b.pdf." }
        if (f.name === "c.pdf") throw new Error("network")
        return { error: null }
    }, (p) => progress.push(p))
    assert.deepEqual(progress, ["1 of 3", "2 of 3", "3 of 3"])
    assert.deepEqual(problems, ["Couldn't upload b.pdf.", "Couldn't upload c.pdf."])
})

test("the test case form's ⓘ tips point at real fields and real help topics", async () => {
    const { FIELD_HELP_ENTRIES, fieldHelp } = await import("./fieldHelp.js")
    const { helpTopic } = await import("../help/helpTopics.js")
    for (const [type, field, topic] of FIELD_HELP_ENTRIES) {
        const recordType = read("definitions/qa.test_cases.v1.json").recordTypes.find((t) => t.key === type)
        assert.ok(recordType?.fields.some((f) => f.key === field), `${type}.${field} isn't a field`)
        assert.ok(helpTopic(topic), `${topic} isn't a help topic`)
    }
    assert.equal(fieldHelp(CASE, { key: "steps" }), "qa-steps")
    assert.equal(fieldHelp(CAMPAIGN, { key: "status" }), null)
})

test("a module or category can be added from its picker by name; a period can't", async () => {
    const { quickAddType } = await import("./bi/recordRefsContext.js")
    const QA = read("definitions/qa.test_cases.v1.json")
    const BI = read("definitions/bi.business_performance.v1.json")
    assert.equal(quickAddType(QA, CASE.fields.find((f) => f.key === "module")).key, "module")
    assert.equal(quickAddType(QA, CASE.fields.find((f) => f.key === "category")).key, "category")
    assert.equal(quickAddType(QA, CASE.fields.find((f) => f.key === "project")), null)
    const periodField = BI.recordTypes.flatMap((t) => t.fields).find((f) => f.type === "record" && f.recordType === "period")
    assert.equal(quickAddType(BI, periodField), null)
})

test("members see Approved and Obsolete as managers-only; managers don't", async () => {
    const { managerOnlyOptions } = await import("./templateRecordView.js")
    const status = CASE.fields.find((f) => f.key === "status")
    assert.deepEqual([...managerOnlyOptions(CASE, status, false)].sort(), ["approved", "obsolete"])
    assert.equal(managerOnlyOptions(CASE, status, true).size, 0)
    assert.equal(managerOnlyOptions(CASE, CASE.fields.find((f) => f.key === "priority"), false).size, 0)
})

test("saving a starter case unchanged sends the same title and fields, so it isn't sent back for review", async () => {
    const { recordValues, toRecordRow } = await import("./templateEngine.js")
    const { STARTER_TEST_CASES } = await import("./qa/fintechStarterSet.js")
    const { caseRow } = await import("./qa/starterPlan.js")
    const ids = { teamSpaceId: "11111111-1111-4111-8111-111111111111", categoryIds: new Map(), moduleIds: new Map() }
    for (const item of STARTER_TEST_CASES) {
        const stored = { ...caseRow(CASE, item, ids), status: "approved" }
        const resaved = toRecordRow(CASE, recordValues(CASE, stored))
        assert.deepEqual(resaved.fields, stored.fields, item.name)
        assert.equal(resaved.title, stored.title)
    }
})

test("categories and modules can't share a name; a customer's email only warns", async () => {
    const { duplicateCheckOf } = await import("./appRecordRules.js")
    const QA = read("definitions/qa.test_cases.v1.json")
    for (const key of ["category", "module"]) {
        const type = QA.recordTypes.find((t) => t.key === key)
        const rule = duplicateCheckOf(type)
        assert.equal(rule.mode, "block")
        assert.equal(rule.field, type.titleField)
    }
    assert.equal(duplicateCheckOf(CASE), null)
    const CUSTOMER = read("definitions/marketing.customer_log.v1.json").recordTypes.find((t) => t.key === "customer")
    assert.equal(duplicateCheckOf(CUSTOMER).mode, "warn")
})

test("a module added from the test case form takes the test case's Team Space", async () => {
    const { quickAddValues } = await import("./bi/recordRefsContext.js")
    const MODULE = read("definitions/qa.test_cases.v1.json").recordTypes.find((t) => t.key === "module")
    const team = "22222222-2222-4222-8222-222222222222"
    assert.deepEqual(quickAddValues(MODULE, "Funds transfer", { project: team, priority: "high" }), { name: "Funds transfer", project: team })
    assert.deepEqual(quickAddValues(MODULE, "Cards", { project: "" }), { name: "Cards" })
    assert.deepEqual(quickAddValues(MODULE, "Cards"), { name: "Cards" })
})

test("the History says when an edit sent an approved case back for review", async () => {
    const { reviewNote } = await import("./templateRecordView.js")
    const before = { title: "T", status: "approved", fields: { priority: "high" } }
    const row = (prior, next, action = "updated") => ({ action, prior_state: prior, new_state: next })
    assert.equal(reviewNote(CASE, row(before, { ...before, status: "ready", fields: { priority: "low" } })),
        "Back to Ready for review: the test case was changed while Approved, so a manager approves it again.")
    assert.equal(reviewNote(CASE, row(before, { ...before, status: "ready" })), null, "a status change alone isn't an edit")
    assert.equal(reviewNote(CASE, row({ ...before, status: "draft" }, { ...before, status: "ready", title: "U" })), null)
    assert.equal(reviewNote(CASE, row(null, before, "created")), null)
    assert.equal(reviewNote(CAMPAIGN, row(before, { ...before, status: "ready", title: "U" })), null)
})
