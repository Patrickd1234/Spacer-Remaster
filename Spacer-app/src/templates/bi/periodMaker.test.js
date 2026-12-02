// Run with: npm test
import { test } from "node:test"
import assert from "node:assert/strict"
import { makePeriods, planPeriods, yearLabel } from "./periodMaker.js"

const brief = (periods) => periods.map((p) => [p.name, p.start_date, p.end_date])

test("a calendar year of months: January to December, with the right month ends", () => {
    const months = makePeriods({ type: "month", year: 2028, startMonth: 1 })
    assert.equal(months.length, 12)
    assert.deepEqual(brief(months).slice(0, 2), [["January 2028", "2028-01-01", "2028-01-31"], ["February 2028", "2028-02-01", "2028-02-29"]])
    assert.deepEqual(brief(months).at(-1), ["December 2028", "2028-12-01", "2028-12-31"])
    assert.ok(months.every((p) => p.period_type === "month"))
})

test("a financial year starting in April: months run April to March of the next year", () => {
    const months = makePeriods({ type: "month", year: 2026, startMonth: 4 })
    assert.deepEqual(brief(months)[0], ["April 2026", "2026-04-01", "2026-04-30"])
    assert.deepEqual(brief(months).at(-1), ["March 2027", "2027-03-01", "2027-03-31"])
})

test("quarters: Q1 to Q4 of the year, named by the financial year when it doesn't start in January", () => {
    assert.deepEqual(brief(makePeriods({ type: "quarter", year: 2026, startMonth: 1 })), [
        ["Q1 2026", "2026-01-01", "2026-03-31"], ["Q2 2026", "2026-04-01", "2026-06-30"],
        ["Q3 2026", "2026-07-01", "2026-09-30"], ["Q4 2026", "2026-10-01", "2026-12-31"],
    ])
    assert.deepEqual(brief(makePeriods({ type: "quarter", year: 2026, startMonth: 7 })).map((p) => p[0]), ["Q1 FY 2026/27", "Q2 FY 2026/27", "Q3 FY 2026/27", "Q4 FY 2026/27"])
    assert.deepEqual(brief(makePeriods({ type: "quarter", year: 2026, startMonth: 7 })).at(-1), ["Q4 FY 2026/27", "2027-04-01", "2027-06-30"])
})

test("a year is one period", () => {
    assert.deepEqual(brief(makePeriods({ type: "year", year: 2026, startMonth: 1 })), [["2026", "2026-01-01", "2026-12-31"]])
    assert.deepEqual(brief(makePeriods({ type: "year", year: 2026, startMonth: 4 })), [["FY 2026/27", "2026-04-01", "2027-03-31"]])
    assert.equal(yearLabel(2099, 2), "FY 2099/00")
})

test("nothing is made for an unknown type, a year out of range or a bad start month", () => {
    assert.deepEqual(makePeriods({ type: "other", year: 2026, startMonth: 1 }), [])
    assert.deepEqual(makePeriods({ type: "month", year: 1999, startMonth: 1 }), [])
    assert.deepEqual(makePeriods({ type: "month", year: 2099, startMonth: 2 }), [])
    assert.deepEqual(makePeriods({ type: "month", year: 2026, startMonth: 13 }), [])
})

test("periods that would overlap one of the same type, or repeat a name, are skipped with the reason", () => {
    const existing = [
        { id: "p1", title: "February 2026", archived_at: null, fields: { period_type: "month", start_date: "2026-02-01", end_date: "2026-02-28" } },
        { id: "p2", title: "Mid-March push", archived_at: null, fields: { period_type: "month", start_date: "2026-03-10", end_date: "2026-04-05" } },
        { id: "p3", title: "May 2026", archived_at: "2026-11-01", fields: { period_type: "month", start_date: "2026-05-01", end_date: "2026-05-31" } },
        { id: "p4", title: "June 2026", archived_at: null, fields: { period_type: "other", start_date: "2025-01-01", end_date: "2025-01-02" } },
    ]
    const plan = planPeriods(makePeriods({ type: "month", year: 2026, startMonth: 1 }), existing)
    assert.deepEqual(plan.skipped.map((s) => [s.name, s.reason]), [
        ["February 2026", "Overlaps February 2026"],
        ["March 2026", "Overlaps Mid-March push"],
        ["April 2026", "Overlaps Mid-March push"],
        ["June 2026", "A period with this name exists"],
    ])
    assert.equal(plan.toAdd.length, 8)
    assert.ok(plan.toAdd.some((p) => p.name === "May 2026"), "an archived period doesn't block")
})
