// Run with: npm test
import { test } from "node:test"
import assert from "node:assert/strict"
import { achievementTrend, unitSummary, measureNames, unitMeasure, kpiSeries, priorityRows, reportRows } from "./biAnalysis.js"
import { kpiRows } from "./kpiTable.js"

const kpi = (id, title, fields, extra = {}) => ({ id, record_key: id.toUpperCase(), title, status: "active", owner_id: "u1", fields: { direction: "higher", frequency: "month", category: "financial", business_unit: "sales", measure: "currency", currency: "NGN", ...fields }, ...extra })
const period = (id, type, start) => ({ id, title: id, archived_at: null, fields: { period_type: type, start_date: start, end_date: start } })
const target = (k, p, v) => ({ id: `t${k}${p}`, parent_record_id: k, title: p, fields: { target_value: v }, archived_at: null })
const actual = (k, p, v) => ({ id: `a${k}${p}`, parent_record_id: k, title: p, fields: { actual_value: v }, created_at: "2026-01-01T00:00:00Z" })

const periods = [period("jan", "month", "2026-01-01"), period("feb", "month", "2026-02-01"), period("mar", "month", "2026-03-01"), period("q1", "quarter", "2026-01-01")]
const kpis = [
    kpi("k1", "Revenue", {}),
    kpi("k2", "Revenue", { business_unit: "retail" }),
    kpi("k3", "Cost", { direction: "lower" }),
    kpi("k4", "NPS", { frequency: "quarter", measure: "percent", business_unit: "retail" }),
    kpi("k5", "Revenue", { business_unit: "online", currency: "USD" }),
]
const targets = [target("k1", "jan", 100), target("k1", "feb", 100), target("k2", "feb", 50), target("k3", "feb", 10), target("k4", "q1", 50), target("k5", "feb", 10)]
const actuals = [actual("k1", "jan", 80), actual("k1", "feb", 110), actual("k2", "feb", 40), actual("k3", "feb", 12), actual("k4", "q1", 50), actual("k5", "feb", 12)]
const data = { kpis, targets, actuals, periods }

test("achievement trend: the average over KPIs of that frequency, per period, oldest first; periods without data are gaps", () => {
    const trend = achievementTrend({ ...data, periodType: "month" })
    assert.deepEqual(trend.map((t) => [t.periodId, t.achievement === null ? null : Math.round(t.achievement), t.kpiCount]), [["jan", 80, 1], ["feb", 98, 4], ["mar", null, 0]])
})

test("business units: KPIs, average achievement, and how many are in each status, named by the labels", () => {
    const rows = kpiRows({ ...data, periodId: "feb" })
    const units = unitSummary(rows, new Map([["sales", "Sales"], ["retail", "Retail"], ["online", "Online"]]))
    assert.deepEqual(units.map((u) => [u.name, u.kpiCount, Math.round(u.achievement), u.counts.on_track, u.counts.below_target]), [
        ["Online", 1, 120, 1, 0], ["Retail", 1, 80, 0, 1], ["Sales", 2, 97, 1, 1],
    ])
    assert.equal(units.find((u) => u.name === "Sales").status, "on_track")
})

test("measures to compare across units are KPI names, with how many units use each", () => {
    assert.deepEqual(measureNames(kpis), [{ name: "Revenue", unitCount: 3 }, { name: "Cost", unitCount: 1 }, { name: "NPS", unitCount: 1 }])
})

test("one measure across units: target and actual per unit; money in another currency is kept apart, never added", () => {
    const rows = kpiRows({ ...data, periodId: "feb" })
    const compared = unitMeasure(rows, "revenue", new Map([["sales", "Sales"], ["retail", "Retail"], ["online", "Online"]]))
    assert.deepEqual(compared.map((u) => [u.name, u.target, u.actual, u.variance, Math.round(u.achievement), u.currency]), [
        ["Online", 10, 12, 2, 120, "USD"], ["Retail", 50, 40, -10, 80, "NGN"], ["Sales", 100, 110, 10, 110, "NGN"],
    ])
})

test("one KPI period by period: oldest first, with the change in actual from the period before", () => {
    const series = kpiSeries(kpis[0], data)
    assert.deepEqual(series.map((s) => [s.periodId, s.actual, s.change, s.changePercent === null ? null : Math.round(s.changePercent)]), [
        ["jan", 80, null, null], ["feb", 110, 30, 38], ["mar", null, null, null],
    ])
})

test("priority KPIs: worst status first, then lowest achievement; no data last", () => {
    const rows = kpiRows({ ...data, periodId: "" })
    assert.deepEqual(priorityRows(rows, 3).map((r) => r.kpi.id), ["k2", "k3", "k4"])
})

test("a saved report's rows follow its period, business unit, categories and statuses", () => {
    const report = { fields: { period: "feb", business_unit: "sales", categories: ["financial"], kpi_statuses: ["on_track", "at_risk"] } }
    assert.deepEqual(reportRows(report, data).map((r) => r.kpi.id), ["k1"])
    assert.deepEqual(reportRows({ fields: { period: "q1" } }, data).map((r) => r.kpi.id), ["k4"])
})

test("a KPI's related reports: matching unit (or none), category (or none) and a period of its frequency", async () => {
    const { relatedReports } = await import("./biAnalysis.js")
    const reports = [
        { id: "r1", fields: { period: "feb" } },
        { id: "r2", fields: { period: "feb", business_unit: "retail" } },
        { id: "r3", fields: { period: "feb", categories: ["customer"] } },
        { id: "r4", fields: { period: "q1" } },
        { id: "r5", fields: { period: "jan", business_unit: "sales", categories: ["financial", "growth"] } },
    ]
    assert.deepEqual(relatedReports(reports, kpis[0], periods).map((r) => r.id), ["r1", "r5"])
})

test("change in average achievement skips periods without data", async () => {
    const { withAchievementChange } = await import("./biAnalysis.js")
    assert.deepEqual(withAchievementChange([{ achievement: 90 }, { achievement: null }, { achievement: 95.5 }]).map((t) => t.change), [null, null, 5.5])
})
