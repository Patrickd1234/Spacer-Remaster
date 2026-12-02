// Run with: npm test
import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { workspaceTabs } from "./templateEngine.js"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DEFINITION = JSON.parse(fs.readFileSync(path.join(HERE, "definitions/bi.business_performance.v1.json"), "utf8"))
const typeOf = (key) => DEFINITION.recordTypes.find((t) => t.key === key)

test("the definition the T4 migration seeds is this file, unchanged", () => {
    const migration = fs.readFileSync(path.join(HERE, "../../supabase/migrations/20261202090000_business_performance.sql"), "utf8")
    const match = /\$definition\$([\s\S]*?)\$definition\$/.exec(migration)
    assert.ok(match)
    assert.deepEqual(JSON.parse(match[1]), DEFINITION)
})

test("the workspace has the seven designed screens: six tabs, KPI Details is the KPI's own page", () => {
    assert.deepEqual(workspaceTabs(DEFINITION).main.map((t) => t.label), [
        "Overview", "KPI Management", "Performance Analysis", "Department Performance", "Performance by Period", "Reports",
    ])
    assert.equal(typeOf("kpi").page, true)
})

test("every rule names fields its type has", () => {
    for (const type of DEFINITION.recordTypes) {
        const keys = new Set(type.fields.map((f) => f.key))
        for (const rule of type.rules ?? []) {
            for (const key of [rule.start, rule.end, rule.field, rule.whenField, rule.low, rule.high, rule.groupBy].filter(Boolean)) {
                assert.ok(keys.has(key), `${type.key}: ${key}`)
            }
        }
    }
})

test("record and business-unit fields point at record types the template has", () => {
    for (const type of DEFINITION.recordTypes) {
        for (const field of type.fields) {
            if (field.type === "record") assert.ok(typeOf(field.recordType), `${type.key}.${field.key}`)
            if (field.type === "businessUnit") assert.ok(typeOf(field.unitType), `${type.key}.${field.key}`)
        }
    }
})

test("a target's and an actual's period must match the KPI's frequency, which uses the period types", () => {
    const frequency = typeOf("kpi").fields.find((f) => f.key === "frequency")
    const periodType = typeOf("period").fields.find((f) => f.key === "period_type")
    assert.deepEqual(frequency.options, periodType.options)
    for (const key of ["target", "actual"]) {
        const rule = typeOf(key).rules.find((r) => r.type === "linkedMatches")
        assert.deepEqual([rule.field, rule.linkedField, rule.parentField], ["period", "period_type", "frequency"])
    }
})

test("actuals are add-only and added by the KPI owner or a manager; targets are one per period", () => {
    assert.equal(typeOf("actual").appendOnly, true)
    assert.equal(typeOf("actual").addedBy, "parentOwnerOrManager")
    assert.ok(typeOf("target").rules.some((r) => r.type === "uniquePerParent" && r.field === "period"))
    assert.equal(typeOf("target").appendOnly, undefined)
})

test("thresholds default to 95% and 85%, and at most 4 KPIs are pinned", () => {
    const rules = typeOf("kpi").rules
    const order = rules.find((r) => r.type === "numberOrder")
    assert.deepEqual([order.low, order.lowDefault, order.high, order.highDefault], ["at_risk_at", 85, "on_track_at", 95])
    assert.ok(rules.some((r) => r.type === "countLimit" && r.field === "pinned" && r.max === 4))
})

test("the app checks what it can before saving: picked records, thresholds in order, currency for money", async () => {
    const { validateRecord, defaultValues } = await import("./templateEngine.js")
    const kpi = typeOf("kpi")
    const base = { ...defaultValues(kpi), name: "Revenue", business_unit: "7d4bbb56-2949-4f01-a36c-e4dc7ad3fcb4", category: "financial", owner: "2f152a5e-415c-4f0c-8756-8d93aa2bd4c6" }
    assert.deepEqual(validateRecord(kpi, base), {})
    assert.equal(validateRecord(kpi, { ...base, business_unit: "Sales" }).business_unit, "Pick a business unit from the list.")
    assert.equal(validateRecord(kpi, { ...base, at_risk_at: 96 }).at_risk_at, "At Risk must start below On Track.")
    assert.deepEqual(validateRecord(kpi, { ...base, at_risk_at: 90, on_track_at: 100 }), {})
    assert.equal(validateRecord(kpi, { ...base, measure: "currency" }).currency, "Pick the currency this KPI is measured in.")
    const target = typeOf("target")
    assert.equal(validateRecord(target, { period: "January", target_value: 5, note: "" }).period, "Pick a reporting period from the list.")
    assert.deepEqual(validateRecord(target, { period: "7d4bbb56-2949-4f01-a36c-e4dc7ad3fcb4", target_value: -500, note: "" }), {})
})

test("a new actual's update date starts as today", async () => {
    const { newRecordValues } = await import("./templateEngine.js")
    assert.equal(newRecordValues(typeOf("actual"), "u1", new Date(2026, 11, 2, 15, 0)).update_date, "2026-12-02")
})
