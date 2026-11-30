// Run with: npm test
import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { recordTypeOf } from "./templateEngine.js"
import { valueText, countByOption, overviewCounts, TEMPLATE_TEAMS, templatesForTeam } from "./templateFormat.js"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DEFINITION = JSON.parse(fs.readFileSync(path.join(HERE, "definitions/marketing.customer_log.v1.json"), "utf8"))
const CUSTOMER = recordTypeOf(DEFINITION, "customer")
const field = (key) => CUSTOMER.fields.find((f) => f.key === key)

test("values read as people would say them", () => {
    const people = new Map([["u1", { id: "u1", name: "Daniel O." }]])
    assert.equal(valueText(field("status"), "engaged", people), "Engaged")
    assert.equal(valueText(field("assigned_to"), "u1", people), "Daniel O.")
    assert.equal(valueText(field("assigned_to"), "u9", people), "Someone outside the workspace")
    assert.equal(valueText(field("tags"), ["VIP", "Event"], people), "VIP, Event")
    assert.equal(valueText(field("company"), "", people), "—")
    assert.equal(valueText(field("first_contact_date"), "2026-11-27", people), new Date(2026, 10, 27).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }))
})

test("counts per option keep the definition's order and include zeros; unset is its own row", () => {
    const rows = [{ status: "new" }, { status: "engaged" }, { status: "new" }, { status: null }]
    const counts = countByOption(CUSTOMER, "status", rows)
    assert.deepEqual(counts.slice(0, 3).map((c) => [c.label, c.count]), [["New", 2], ["Contacted", 0], ["Engaged", 1]])
    assert.deepEqual(counts.at(-1), { value: null, label: "Not set", tone: "muted", count: 1 })
})

test("counts from fields work the same as from columns", () => {
    const rows = [{ fields: { customer_type: "lead" } }, { fields: { customer_type: "lead" } }, { fields: {} }]
    const lead = countByOption(CUSTOMER, "customer_type", rows).find((c) => c.value === "lead")
    assert.equal(lead.count, 2)
})

test("the overview counts each record type and the ones added this month", () => {
    const now = new Date("2026-11-30T12:00:00Z")
    const rows = [
        { record_type: "customer", created_at: "2026-11-02T10:00:00Z" },
        { record_type: "customer", created_at: "2026-10-30T10:00:00Z" },
        { record_type: "interaction", created_at: "2026-11-29T10:00:00Z" },
    ]
    assert.deepEqual(overviewCounts(DEFINITION, rows, now), [
        { key: "customer", label: "Customers", icon: "person", total: 2, thisMonth: 1 },
        { key: "interaction", label: "Interactions", icon: "forum", total: 1, thisMonth: 1 },
    ])
})

test("the gallery filters by team; All shows everything", () => {
    const templates = [{ key: "a", team: "marketing" }, { key: "b", team: "qa" }]
    assert.deepEqual(templatesForTeam(templates, "qa").map((t) => t.key), ["b"])
    assert.deepEqual(templatesForTeam(templates, "all").map((t) => t.key), ["a", "b"])
    assert.deepEqual(templatesForTeam(templates, "nope").map((t) => t.key), ["a", "b"])
    assert.deepEqual(TEMPLATE_TEAMS.map((t) => t.value), ["all", "marketing", "bi", "qa"])
})
