// Run with: npm test
import { test } from "node:test"
import assert from "node:assert/strict"
import {
    variance, achievement, thresholdsOf, statusOf, latestActual, kpiPeriodRow, kpiHistory, summarize, isGood,
} from "./kpiMetrics.js"

const kpi = (fields = {}, extra = {}) => ({ id: "k1", title: "Revenue", status: "active", owner_id: "u1", fields: { direction: "higher", frequency: "month", ...fields }, ...extra })
const target = (period, value, parent = "k1") => ({ id: `t-${period}-${parent}`, record_type: "target", parent_record_id: parent, title: period, fields: { target_value: value }, archived_at: null })
const actual = (period, value, createdAt, parent = "k1", by = "u1") => ({ id: `a-${period}-${createdAt}`, record_type: "actual", parent_record_id: parent, title: period, fields: { actual_value: value, update_date: createdAt.slice(0, 10) }, created_at: createdAt, created_by: by })

test("variance is actual minus target, whichever way is good", () => {
    assert.equal(variance(100000, 92000), -8000)
    assert.equal(variance(50000, 55000), 5000)
    assert.equal(variance(null, 5), null)
    assert.equal(variance(5, undefined), null)
})

test("achievement: actual ÷ target when higher is better, target ÷ actual when lower is better", () => {
    assert.equal(achievement(100000, 92000, "higher"), 92)
    assert.equal(Math.round(achievement(50000, 55000, "lower") * 10) / 10, 90.9)
    assert.equal(achievement(50000, 40000, "lower"), 125)
})

test("achievement is N/A when dividing by zero or a value is missing", () => {
    assert.equal(achievement(0, 10, "higher"), null)
    assert.equal(achievement(0, -10, "lower"), null)
    assert.equal(achievement(10, 0, "lower"), null)
    assert.equal(achievement(null, 10, "higher"), null)
    assert.equal(achievement(10, null, "higher"), null)
    assert.equal(achievement(100, 0, "higher"), 0)
})

test("a negative target is measured from the target: 100% plus or minus the variance as a share of it (decided 2 Dec 2026)", () => {
    assert.equal(achievement(-500, -300, "higher"), 140)
    assert.equal(achievement(-500, -700, "higher"), 60)
    assert.equal(achievement(-500, -500, "higher"), 100)
    assert.equal(achievement(-500, 100, "higher"), 220)
    assert.equal(achievement(-500, -300, "lower"), 60)
    assert.equal(achievement(-500, -700, "lower"), 140)
})

test("whether a variance is good depends on the direction", () => {
    assert.equal(isGood(-8000, "higher"), false)
    assert.equal(isGood(5000, "lower"), false)
    assert.equal(isGood(-10, "lower"), true)
    assert.equal(isGood(0, "higher"), true)
    assert.equal(isGood(null, "higher"), null)
})

test("thresholds default to 95% and 85%; a KPI can set its own", () => {
    assert.deepEqual(thresholdsOf(kpi()), { onTrack: 95, atRisk: 85 })
    assert.deepEqual(thresholdsOf(kpi({ on_track_at: 100, at_risk_at: 90 })), { onTrack: 100, atRisk: 90 })
    assert.deepEqual(thresholdsOf(kpi({ on_track_at: 99 })), { onTrack: 99, atRisk: 85 })
})

test("status: On Track at or above On Track, At Risk at or above At Risk, else Below Target; No data without achievement", () => {
    const t = { onTrack: 95, atRisk: 85 }
    assert.equal(statusOf(95, t), "on_track")
    assert.equal(statusOf(94.99, t), "at_risk")
    assert.equal(statusOf(85, t), "at_risk")
    assert.equal(statusOf(84.9, t), "below_target")
    assert.equal(statusOf(null, t), "no_data")
})

test("the newest actual for a KPI and period counts; earlier ones are history", () => {
    const actuals = [actual("p1", 92000, "2026-02-03T10:00:00Z"), actual("p1", 93500, "2026-02-05T09:00:00Z"), actual("p2", 1, "2026-03-01T00:00:00Z")]
    assert.equal(latestActual(actuals, "k1", "p1").fields.actual_value, 93500)
    assert.equal(latestActual(actuals, "k1", "p3"), null)
})

test("one KPI in one period: target, actual, variance, achievement, status and who updated it", () => {
    const row = kpiPeriodRow(kpi(), "p1", [target("p1", 100000)], [actual("p1", 96000, "2026-02-03T10:00:00Z", "k1", "u2")])
    assert.deepEqual(
        { target: row.target, actual: row.actual, variance: row.variance, achievement: row.achievement, status: row.status, updatedBy: row.updatedBy },
        { target: 100000, actual: 96000, variance: -4000, achievement: 96, status: "on_track", updatedBy: "u2" },
    )
    const empty = kpiPeriodRow(kpi(), "p9", [], [])
    assert.equal(empty.status, "no_data")
    assert.equal(empty.target, null)
})

test("an archived target doesn't count", () => {
    const row = kpiPeriodRow(kpi(), "p1", [{ ...target("p1", 100), archived_at: "2026-01-01" }], [actual("p1", 50, "2026-02-03T10:00:00Z")])
    assert.equal(row.target, null)
    assert.equal(row.status, "no_data")
})

test("a KPI's history: one row per period with a target or an actual, newest period first", () => {
    const periods = [
        { id: "p1", title: "January", fields: { start_date: "2026-01-01", end_date: "2026-01-31" } },
        { id: "p2", title: "February", fields: { start_date: "2026-02-01", end_date: "2026-02-28" } },
        { id: "p3", title: "March", fields: { start_date: "2026-03-01", end_date: "2026-03-31" } },
    ]
    const rows = kpiHistory(kpi(), periods, [target("p1", 10), target("p2", 10)], [actual("p2", 12, "2026-03-01T00:00:00Z")])
    assert.deepEqual(rows.map((r) => [r.periodId, r.status]), [["p2", "on_track"], ["p1", "no_data"]])
})

test("summary: average achievement over KPIs with data, and how many are in each status", () => {
    const rows = [{ achievement: 100, status: "on_track" }, { achievement: 80, status: "below_target" }, { achievement: 90, status: "at_risk" }, { achievement: null, status: "no_data" }]
    assert.deepEqual(summarize(rows), { achievement: 90, counts: { on_track: 1, at_risk: 1, below_target: 1, no_data: 1 }, total: 4 })
    assert.deepEqual(summarize([]), { achievement: null, counts: { on_track: 0, at_risk: 0, below_target: 0, no_data: 0 }, total: 0 })
})
