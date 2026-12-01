// Run with: npm test
import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { recordTypeOf, validateRecord, defaultValues } from "./templateEngine.js"
import {
    formSections, recordChanges, recordsToCsv, csvCell, lastInteractionByParent, nextFollowUpByRecord,
    childTypesOf, followUpTitle, followUpProblems, initialsOf, profileSummary,
} from "./templateRecordView.js"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const V2 = JSON.parse(fs.readFileSync(path.join(HERE, "definitions/marketing.customer_log.v2.json"), "utf8"))
const CUSTOMER = recordTypeOf(V2, "customer")
const INTERACTION = recordTypeOf(V2, "interaction")
const USER = "11111111-1111-4111-8111-111111111111"

test("version 2 requires what the design stars", () => {
    const problems = validateRecord(CUSTOMER, { ...defaultValues(CUSTOMER), full_name: "Ada", email: "ada@example.com", customer_type: "lead" })
    assert.deepEqual(Object.keys(problems).sort(), ["first_contact_date", "lead_source", "phone"])
})

test("the form's sections come in the definition's order, each with its fields, split into main and side", () => {
    const sections = formSections(CUSTOMER)
    assert.deepEqual(sections.map((s) => [s.key, s.column]), [["info", "main"], ["engagement", "main"], ["details", "side"], ["tags", "side"]])
    assert.deepEqual(sections.find((s) => s.key === "tags").fields.map((f) => f.key), ["tags"])
    assert.ok(sections.find((s) => s.key === "details").fields.some((f) => f.key === "notes"))
})

test("a type without section labels still gets one section per field group", () => {
    const plain = { fields: [{ key: "a", label: "A", type: "text" }, { key: "b", label: "B", type: "text", section: "x" }] }
    assert.deepEqual(formSections(plain).map((s) => [s.key, s.label, s.fields.length]), [["details", "Details", 1], ["x", "X", 1]])
})

test("child record types are the ones whose parent is this type", () => {
    assert.deepEqual(childTypesOf(V2, "customer").map((t) => t.key), ["interaction"])
    assert.deepEqual(childTypesOf(V2, "interaction"), [])
})

test("history names what changed, in words", () => {
    const people = new Map([[USER, { id: USER, name: "Daniel O." }]])
    const prior = { title: "Ada", status: "new", owner_id: null, fields: { email: "a@b.co", tags: ["VIP"] }, version: 1, updated_at: "x" }
    const next = { title: "Ada E", status: "engaged", owner_id: USER, fields: { email: "a@b.co", tags: ["VIP", "Event"] }, version: 2, updated_at: "y" }
    assert.deepEqual(recordChanges(CUSTOMER, prior, next, people), [
        "Full name: Ada → Ada E",
        "Tags: VIP → VIP, Event",
        "Status: New → Engaged",
        "Assigned to: — → Daniel O.",
    ])
    assert.deepEqual(recordChanges(CUSTOMER, null, next, people), [])
})

test("a CSV cell is quoted when needed and never starts a formula", () => {
    assert.equal(csvCell("plain"), "plain")
    assert.equal(csvCell('say "hi", ok'), '"say ""hi"", ok"')
    assert.equal(csvCell("=SUM(A1)"), "'=SUM(A1)")
    assert.equal(csvCell("+234 803"), "'+234 803")
    assert.equal(csvCell("line\nbreak"), '"line\nbreak"')
    assert.equal(csvCell(null), "")
})

test("the export has the key, every field and readable values", () => {
    const rows = [{ record_key: "CUS-1", title: "Ada", status: "new", owner_id: USER, fields: { email: "a@b.co", customer_type: "lead", tags: ["VIP"] } }]
    const csv = recordsToCsv(CUSTOMER, rows, new Map([[USER, { name: "Daniel O." }]]))
    const [header, line] = csv.split("\r\n")
    assert.ok(header.startsWith("Key,Full name,Company / organisation"))
    assert.ok(line.startsWith("CUS-1,Ada,,"))
    assert.ok(line.includes(",Lead,"))
    assert.ok(line.includes("Daniel O."))
})

test("the last interaction is the newest per customer", () => {
    const rows = [
        { parent_record_id: "c1", occurred_at: "2026-11-20T10:00:00Z" },
        { parent_record_id: "c1", occurred_at: "2026-11-25T10:00:00Z" },
        { parent_record_id: "c2", occurred_at: "2026-11-01T10:00:00Z" },
    ]
    const last = lastInteractionByParent(rows)
    assert.equal(last.get("c1"), "2026-11-25T10:00:00Z")
    assert.equal(last.get("c2"), "2026-11-01T10:00:00Z")
})

test("the next follow-up is the soonest open one; done ones and undated ones don't count", () => {
    const tasks = [
        { id: "t1", record_id: "c1", due_date: "2026-12-09", status: "todo", title: "Later" },
        { id: "t2", record_id: "c1", due_date: "2026-12-03", status: "in_progress", title: "Sooner" },
        { id: "t3", record_id: "c1", due_date: "2026-12-01", status: "done", title: "Done" },
        { id: "t4", record_id: "c2", due_date: null, status: "todo", title: "Undated" },
    ]
    const next = nextFollowUpByRecord(tasks)
    assert.equal(next.get("c1").id, "t2")
    assert.equal(next.has("c2"), false)
})

test("a follow-up's default name uses the record's title", () => {
    assert.equal(followUpTitle(CUSTOMER, "Ada Example"), "Follow up with Ada Example")
    assert.equal(followUpTitle(INTERACTION, "Intro call"), "")
})

test("a requested follow-up needs a name and a date from 2000 to 2099", () => {
    assert.deepEqual(followUpProblems({ isOn: false }), {})
    assert.deepEqual(followUpProblems({ isOn: true, title: " ", dueDate: "" }), {
        follow_up_title: "Please name the follow-up.", follow_up_date: "Pick the follow-up date.",
    })
    assert.equal(followUpProblems({ isOn: true, title: "Call", dueDate: "0002-01-01" }).follow_up_date, "Use a date between 2000 and 2099.")
    assert.deepEqual(followUpProblems({ isOn: true, title: "Call", dueDate: "2026-12-05" }), {})
})

test("initials come from the first two words", () => {
    assert.equal(initialsOf("Emily Adebayo"), "EA")
    assert.equal(initialsOf("cher"), "C")
    assert.equal(initialsOf(""), "?")
})

test("a profile's header: the first choice besides status as the badge, job and company below, contact details in the strip", () => {
    const values = { full_name: "Emily Adebayo", job_title: "Product Designer", company: "NovaTech", email: "e@novatech.com", phone: "+234 803", location: "Abuja", customer_type: "prospect", status: "engaged" }
    const summary = profileSummary(CUSTOMER, values)
    assert.equal(summary.badgeField.key, "customer_type")
    assert.equal(summary.subtitle, "Product Designer · NovaTech")
    assert.deepEqual(summary.contacts.map((c) => c.field.key), ["email", "phone", "location"])
})

test("a type can name its badge and the fields of its summary strip", () => {
    const campaignType = {
        titleField: "name", statusField: "status", badgeField: "status", summaryFields: ["objective", "channels", "owner"],
        fields: [
            { key: "name", label: "Name", type: "text" }, { key: "objective", label: "Objective", type: "choice", options: [{ value: "a", label: "A" }] },
            { key: "status", label: "Status", type: "choice", options: [{ value: "active", label: "Active" }] },
            { key: "channels", label: "Channels", type: "multichoice", options: [] }, { key: "owner", label: "Owner", type: "user" },
        ],
    }
    const summary = profileSummary(campaignType, { name: "Launch", objective: "a", status: "active", channels: ["email"], owner: "" })
    assert.equal(summary.badgeField.key, "status")
    assert.deepEqual(summary.strip.map((s) => s.field.key), ["objective", "channels", "owner"], "named fields show even when empty")
    assert.equal(summary.contacts.length, 0)
})
