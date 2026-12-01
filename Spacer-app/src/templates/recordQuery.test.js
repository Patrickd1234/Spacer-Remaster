// Run with: npm test
import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { recordTypeOf } from "./templateEngine.js"
import { recordQueryPlan, fieldPath, PAGE_SIZE, pageRange, safeSearchTerm } from "./recordQuery.js"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DEFINITION = JSON.parse(fs.readFileSync(path.join(HERE, "definitions/marketing.customer_log.v1.json"), "utf8"))
const CUSTOMER = recordTypeOf(DEFINITION, "customer")

test("a field in its own column is read there; the others from fields", () => {
    assert.equal(fieldPath(CUSTOMER, "full_name"), "title")
    assert.equal(fieldPath(CUSTOMER, "assigned_to"), "owner_id")
    assert.equal(fieldPath(CUSTOMER, "company"), "fields->>company")
})

test("search looks in every search field, matching any part", () => {
    const plan = recordQueryPlan(CUSTOMER, { search: "ada" })
    assert.equal(plan.or, "title.ilike.*ada*,fields->>email.ilike.*ada*,fields->>company.ilike.*ada*")
})

test("search drops characters that would break the filter", () => {
    assert.equal(safeSearchTerm(" a,(b)*c\\ "), "a b c")
    assert.equal(safeSearchTerm('say "hi"'), "say hi")
    assert.equal(recordQueryPlan(CUSTOMER, { search: " ,() " }).or, null)
})

test("filters on choices and people become equality filters; empty ones are skipped", () => {
    const plan = recordQueryPlan(CUSTOMER, { filters: { status: "engaged", customer_type: "", assigned_to: "u1", bogus: "x" } })
    assert.deepEqual(plan.eq, [["status", "engaged"], ["owner_id", "u1"]])
})

test("archived records are left out unless asked for", () => {
    assert.equal(recordQueryPlan(CUSTOMER, {}).isArchived, false)
    assert.equal(recordQueryPlan(CUSTOMER, { showArchived: true }).isArchived, true)
})

test("sorting by a field uses its column or path; newest first by default", () => {
    assert.deepEqual(recordQueryPlan(CUSTOMER, {}).order, { column: "created_at", ascending: false })
    assert.deepEqual(recordQueryPlan(CUSTOMER, { sort: { key: "company", ascending: true } }).order, { column: "fields->>company", ascending: true })
    assert.deepEqual(recordQueryPlan(CUSTOMER, { sort: { key: "nope", ascending: true } }).order, { column: "created_at", ascending: false })
})

test("pages are 25 rows; page 0 is the first", () => {
    assert.equal(PAGE_SIZE, 25)
    assert.deepEqual(pageRange(0), [0, 24])
    assert.deepEqual(pageRange(2), [50, 74])
    assert.deepEqual(pageRange(-3), [0, 24])
})
