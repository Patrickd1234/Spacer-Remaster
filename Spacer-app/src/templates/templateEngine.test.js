// Run with: npm test
import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import {
    recordTypeOf, defaultValues, recordValues, toRecordRow, validateRecord, workspaceTabs, optionOf, isEmptyValue, newRecordValues,
} from "./templateEngine.js"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DEFINITION = JSON.parse(fs.readFileSync(path.join(HERE, "definitions/marketing.customer_log.v1.json"), "utf8"))
const CUSTOMER = recordTypeOf(DEFINITION, "customer")
const INTERACTION = recordTypeOf(DEFINITION, "interaction")
const USER = "11111111-1111-4111-8111-111111111111"

const validCustomer = (changes = {}) => ({
    ...defaultValues(CUSTOMER),
    full_name: "Ada Example",
    email: "ada@example.com",
    customer_type: "lead",
    ...changes,
})

test("record types are found by key; an unknown one is null", () => {
    assert.equal(CUSTOMER.label, "Customer")
    assert.equal(recordTypeOf(DEFINITION, "nope"), null)
    assert.equal(recordTypeOf(null, "customer"), null)
})

test("defaults fill the status and leave the rest empty", () => {
    const values = defaultValues(CUSTOMER)
    assert.equal(values.status, "new")
    assert.equal(values.full_name, "")
    assert.deepEqual(values.tags, [])
})

test("a valid customer has no problems", () => {
    assert.deepEqual(validateRecord(CUSTOMER, validCustomer()), {})
})

test("required fields are named when empty or only spaces", () => {
    const problems = validateRecord(CUSTOMER, validCustomer({ full_name: "   ", email: "", customer_type: "" }))
    assert.deepEqual(Object.keys(problems).sort(), ["customer_type", "email", "full_name"])
    assert.equal(problems.full_name, "Full name is required.")
})

test("an email must look like one; a phone may have +, spaces and dashes", () => {
    assert.equal(validateRecord(CUSTOMER, validCustomer({ email: "ada@" })).email, "Enter a valid email address.")
    assert.deepEqual(validateRecord(CUSTOMER, validCustomer({ phone: "+234 803-461 7290" })), {})
    assert.equal(validateRecord(CUSTOMER, validCustomer({ phone: "call me" })).phone, "Enter a valid phone number.")
})

test("a choice must be one of its options", () => {
    assert.equal(validateRecord(CUSTOMER, validCustomer({ status: "vip" })).status, "Pick one of the Status options.")
})

test("text longer than its limit is refused", () => {
    assert.equal(validateRecord(CUSTOMER, validCustomer({ full_name: "x".repeat(121) })).full_name, "Full name can be at most 120 characters.")
})

test("dates must be real days from 2000 to 2099", () => {
    assert.equal(validateRecord(CUSTOMER, validCustomer({ first_contact_date: "0002-11-27" })).first_contact_date, "Use a date between 2000 and 2099.")
    assert.deepEqual(validateRecord(CUSTOMER, validCustomer({ first_contact_date: "2026-11-27" })), {})
})

test("tags: at most the limit, each 1 to 40 characters, no repeats", () => {
    const tooMany = Array.from({ length: 11 }, (_, i) => `t${i}`)
    assert.equal(validateRecord(CUSTOMER, validCustomer({ tags: tooMany })).tags, "Tags can have at most 10 items.")
    assert.equal(validateRecord(CUSTOMER, validCustomer({ tags: ["x".repeat(41)] })).tags, "Each tag can be at most 40 characters.")
    assert.equal(validateRecord(CUSTOMER, validCustomer({ tags: ["VIP", "vip"] })).tags, "Each tag only once.")
})

test("a person field takes an id", () => {
    assert.equal(validateRecord(CUSTOMER, validCustomer({ assigned_to: "Daniel" })).assigned_to, "Pick someone from the list.")
    assert.deepEqual(validateRecord(CUSTOMER, validCustomer({ assigned_to: USER })), {})
})

test("an interaction needs its date and time", () => {
    const values = {
        ...defaultValues(INTERACTION), subject: "Intro call", interaction_type: "initial_contact", channel: "phone",
        summary: "Talked about needs.", assigned_staff: USER, occurred_at: "",
    }
    assert.equal(validateRecord(INTERACTION, values).occurred_at, "Date & time is required.")
    assert.deepEqual(validateRecord(INTERACTION, { ...values, occurred_at: "2026-11-29T14:30" }), {})
    assert.equal(validateRecord(INTERACTION, { ...values, occurred_at: "1999-12-31T10:00" }).occurred_at, "Use a date between 2000 and 2099.")
})

test("shared parts go to their own columns, the rest to fields", () => {
    const row = toRecordRow(CUSTOMER, validCustomer({ full_name: "  Ada Example ", assigned_to: USER, company: "", tags: [] }))
    assert.equal(row.title, "Ada Example")
    assert.equal(row.status, "new")
    assert.equal(row.owner_id, USER)
    assert.equal(row.occurred_at, null)
    assert.equal(row.fields.email, "ada@example.com")
    assert.equal("full_name" in row.fields, false)
    assert.equal("company" in row.fields, false, "empty values aren't stored")
    assert.equal("tags" in row.fields, false)
})

test("a date and time is sent as an instant", () => {
    const row = toRecordRow(INTERACTION, { subject: "Call", occurred_at: "2026-11-29T14:30" })
    assert.equal(row.occurred_at, new Date("2026-11-29T14:30").toISOString())
})

test("a stored row reads back as the form's values", () => {
    const row = { title: "Ada", status: "engaged", owner_id: USER, occurred_at: null, fields: { email: "a@b.co", tags: ["VIP"] } }
    const values = recordValues(CUSTOMER, row)
    assert.equal(values.full_name, "Ada")
    assert.equal(values.status, "engaged")
    assert.equal(values.assigned_to, USER)
    assert.equal(values.email, "a@b.co")
    assert.deepEqual(values.tags, ["VIP"])
    assert.equal(values.company, "")
})

test("options are found by value", () => {
    const status = CUSTOMER.fields.find((f) => f.key === "status")
    assert.equal(optionOf(status, "lost").label, "Lost")
    assert.equal(optionOf(status, "nope"), null)
})

test("empty means null, blank text or an empty list", () => {
    assert.equal(isEmptyValue(null), true)
    assert.equal(isEmptyValue("  "), true)
    assert.equal(isEmptyValue([]), true)
    assert.equal(isEmptyValue(0), false)
    assert.equal(isEmptyValue(false), false)
})

test("workspace tabs come from the definition, with Files and Members after", () => {
    const tabs = workspaceTabs(DEFINITION)
    assert.deepEqual(tabs.main.map((t) => t.id), ["tpl:overview", "tpl:customers", "tpl:interactions", "tasks", "tpl:reports"])
    assert.equal(tabs.main.find((t) => t.id === "tasks").label, "Follow-ups")
    assert.deepEqual(tabs.overflow.map((t) => t.id), ["files", "members", "messages"])
    assert.equal(workspaceTabs(null), null)
})

test("the definition the migration seeds is this file, unchanged", () => {
    const migration = fs.readFileSync(path.join(HERE, "../../supabase/migrations/20261201090000_templates_foundation.sql"), "utf8")
    const match = /\$definition\$([\s\S]*?)\$definition\$/.exec(migration)
    assert.ok(match, "the migration seeds the definition between $definition$ markers")
    assert.deepEqual(JSON.parse(match[1]), DEFINITION)
})

test("a new record starts now, with required people set to whoever adds it", () => {
    const now = new Date(2026, 10, 29, 14, 30)
    const interaction = newRecordValues(INTERACTION, USER, now)
    assert.equal(interaction.occurred_at, "2026-11-29T14:30")
    assert.equal(interaction.assigned_staff, USER)
    const customer = newRecordValues(CUSTOMER, USER, now)
    assert.equal(customer.assigned_to, "", "an optional person field stays empty")
    assert.equal(customer.status, "new")
})

test("the version 2 definition the T2 migration seeds is that file, unchanged", () => {
    const migration = fs.readFileSync(path.join(HERE, "../../supabase/migrations/20261201100000_customer_log_v2.sql"), "utf8")
    const match = /\$definition\$([\s\S]*?)\$definition\$/.exec(migration)
    assert.ok(match, "the migration seeds the definition between $definition$ markers")
    const v2 = JSON.parse(fs.readFileSync(path.join(HERE, "definitions/marketing.customer_log.v2.json"), "utf8"))
    assert.deepEqual(JSON.parse(match[1]), v2)
})


test("a cover image must be a picture stored in the workspace's covers folder", () => {
    const cover = { key: "cover_image", label: "Cover image", type: "image" }
    const type = { titleField: "name", fields: [{ key: "name", label: "Name", type: "text", required: true }, cover] }
    const ok = "88888888-8888-4888-8888-888888888889/covers/2026-launch.png"
    assert.deepEqual(validateRecord(type, { name: "Launch", cover_image: ok }), {})
    assert.deepEqual(validateRecord(type, { name: "Launch", cover_image: "" }), {}, "optional")
    assert.equal(validateRecord(type, { name: "Launch", cover_image: "https://evil.example/x.png" }).cover_image, "Cover image must be an image uploaded to this workspace.")
    assert.equal(validateRecord(type, { name: "Launch", cover_image: "abc/covers/../x.png" }).cover_image, "Cover image must be an image uploaded to this workspace.")
})
