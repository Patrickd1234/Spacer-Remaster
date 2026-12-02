// Run with: npm test
import { test } from "node:test"
import assert from "node:assert/strict"
import { formatKpiValue, formatVariance, formatPercent, kpiRows, filterKpiRows, sortKpiRows } from "./kpiTable.js"

const kpi = (id, title, fields, extra = {}) => ({ id, record_key: id.toUpperCase(), title, status: "active", owner_id: "u1", fields: { direction: "higher", frequency: "month", category: "financial", business_unit: "t1", ...fields }, ...extra })
const period = (id, title, type, start) => ({ id, title, archived_at: null, fields: { period_type: type, start_date: start, end_date: start } })
const target = (kpiId, periodId, value) => ({ id: `t${kpiId}${periodId}`, parent_record_id: kpiId, title: periodId, fields: { target_value: value }, archived_at: null })
const actual = (kpiId, periodId, value, at = "2026-02-02T00:00:00Z") => ({ id: `a${kpiId}${periodId}${at}`, parent_record_id: kpiId, title: periodId, fields: { actual_value: value }, created_at: at, created_by: "u2" })

const periods = [period("jan", "January 2026", "month", "2026-01-01"), period("feb", "February 2026", "month", "2026-02-01"), period("q1", "Q1 2026", "quarter", "2026-01-01")]
const kpis = [
    kpi("k1", "Revenue", { measure: "currency", currency: "NGN" }),
    kpi("k2", "Cost", { direction: "lower", business_unit: "u9", category: "operational" }),
    kpi("k3", "NPS", { frequency: "quarter", measure: "percent", category: "customer" }),
]
const targets = [target("k1", "jan", 100), target("k1", "feb", 100), target("k2", "feb", 50), target("k3", "q1", 40)]
const actuals = [actual("k1", "jan", 120), actual("k1", "feb", 80), actual("k2", "feb", 55), actual("k3", "q1", 41)]

test("values read in the KPI's unit: money with its currency, percentages, plain numbers with a unit name", () => {
    assert.equal(formatKpiValue(kpis[0], 92000), "NGN 92,000")
    assert.equal(formatKpiValue(kpis[2], 41.5), "41.5%")
    assert.equal(formatKpiValue(kpi("x", "Customers", { unit_label: "customers" }), 1200), "1,200 customers")
    assert.equal(formatKpiValue(kpis[0], null), "—")
    assert.equal(formatVariance(kpis[0], -8000), "−NGN 8,000")
    assert.equal(formatVariance(kpis[1], 5), "+5")
    assert.equal(formatPercent(90.909), "90.9%")
    assert.equal(formatPercent(null), "N/A")
})

test("without a chosen period, each KPI shows its newest period with data", () => {
    const rows = kpiRows({ kpis, targets, actuals, periods, periodId: "" })
    assert.deepEqual(rows.map((r) => [r.kpi.id, r.period?.id, r.status]), [["k1", "feb", "below_target"], ["k2", "feb", "at_risk"], ["k3", "q1", "on_track"]])
})

test("a chosen period shows the KPIs reported in that kind of period, with no data where nothing was recorded", () => {
    const rows = kpiRows({ kpis, targets, actuals, periods, periodId: "jan" })
    assert.deepEqual(rows.map((r) => [r.kpi.id, r.status]), [["k1", "on_track"], ["k2", "no_data"]])
})

test("filters: search by name or key, business unit, category and status", () => {
    const rows = kpiRows({ kpis, targets, actuals, periods, periodId: "" })
    assert.deepEqual(filterKpiRows(rows, { search: "rev" }).map((r) => r.kpi.id), ["k1"])
    assert.deepEqual(filterKpiRows(rows, { search: "K3" }).map((r) => r.kpi.id), ["k3"])
    assert.deepEqual(filterKpiRows(rows, { unit: "u9" }).map((r) => r.kpi.id), ["k2"])
    assert.deepEqual(filterKpiRows(rows, { category: "customer" }).map((r) => r.kpi.id), ["k3"])
    assert.deepEqual(filterKpiRows(rows, { status: "at_risk" }).map((r) => r.kpi.id), ["k2"])
})

test("sorting by achievement or status puts KPIs without data last either way", () => {
    const rows = kpiRows({ kpis, targets, actuals, periods, periodId: "jan" })
    assert.deepEqual(sortKpiRows(rows, { key: "achievement", ascending: true }).map((r) => r.kpi.id), ["k1", "k2"])
    assert.deepEqual(sortKpiRows(rows, { key: "achievement", ascending: false }).map((r) => r.kpi.id), ["k1", "k2"])
    const all = kpiRows({ kpis, targets, actuals, periods, periodId: "" })
    assert.deepEqual(sortKpiRows(all, { key: "status", ascending: true }).map((r) => r.status), ["on_track", "at_risk", "below_target"])
    assert.deepEqual(sortKpiRows(all, { key: "name", ascending: false }).map((r) => r.kpi.title), ["Revenue", "NPS", "Cost"])
})

test("chart axes use short values in the KPI's unit", async () => {
    const { formatCompact } = await import("./kpiTable.js")
    assert.equal(formatCompact(kpis[0], 30000000), "NGN 30M")
    assert.equal(formatCompact(kpi("x", "Customers", { unit_label: "customers" }), 1200), "1.2K customers")
    assert.equal(formatCompact(kpis[2], -5), "−5%")
})
