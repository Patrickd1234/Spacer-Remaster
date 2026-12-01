// Run with: npm test
import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { recordTypeOf, validateRecord, defaultValues } from "./templateEngine.js"
import {
    budgetSummary, spendByCategory, performanceTotals, conversionRate, costPerLead, roi, formatMoney, formatPercent,
    totalsByCurrency, performanceByDate, campaignBudgetRows, campaignPerformanceRows, recordStats,
} from "./campaignMetrics.js"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DEFINITION = JSON.parse(fs.readFileSync(path.join(HERE, "definitions/marketing.campaign_planner.v1.json"), "utf8"))
const CAMPAIGN = recordTypeOf(DEFINITION, "campaign")
const EXPENSE = recordTypeOf(DEFINITION, "expense")
const USER = "11111111-1111-4111-8111-111111111111"

const campaign = (changes = {}) => ({
    ...defaultValues(CAMPAIGN), name: "Launch", objective: "brand_awareness", campaign_type: "paid_ads",
    start_date: "2026-10-10", end_date: "2026-10-31", channels: ["instagram"], total_budget: 250000, ...changes,
})
const expense = (amount, category = "advertising") => ({ record_type: "expense", fields: { amount, category } })
const perf = (date, f) => ({ record_type: "performance", title: date, fields: { reporting_date: date, ...f } })

test("a campaign's end date can't be before its start date", () => {
    assert.equal(validateRecord(CAMPAIGN, campaign({ end_date: "2026-10-01" })).end_date, "The end date can't be before the start date.")
    assert.deepEqual(validateRecord(CAMPAIGN, campaign({ end_date: "2026-10-10" })), {})
})

test("a draft may go without an owner; past Draft it needs one", () => {
    assert.deepEqual(validateRecord(CAMPAIGN, campaign({ status: "draft" })), {})
    assert.equal(validateRecord(CAMPAIGN, campaign({ status: "active" })).owner, "Pick an owner before the campaign moves past Draft.")
    assert.deepEqual(validateRecord(CAMPAIGN, campaign({ status: "active", owner: USER })), {})
})

test("at least one channel, each from the list, each once", () => {
    assert.equal(validateRecord(CAMPAIGN, campaign({ channels: [] })).channels, "Channels is required.")
    assert.equal(validateRecord(CAMPAIGN, campaign({ channels: ["myspace"] })).channels, "Pick from the Channels options.")
    assert.equal(validateRecord(CAMPAIGN, campaign({ channels: ["email", "email"] })).channels, "Each Channels option only once.")
})

test("money can't be negative", () => {
    assert.equal(validateRecord(CAMPAIGN, campaign({ total_budget: -5 })).total_budget, "Total budget can't be below 0.")
    assert.equal(validateRecord(EXPENSE, { name: "Ads", category: "advertising", amount: -1, expense_date: "2026-10-12" }).amount, "Amount can't be below 0.")
})

test("budget: spent, remaining and spend rate; overspend shows as a negative remainder", () => {
    assert.deepEqual(budgetSummary(250000, [expense(25000), expense(10000), expense(30000)]), { budget: 250000, spent: 65000, remaining: 185000, spendRate: 26, isOverspent: false })
    assert.deepEqual(budgetSummary(1000, [expense(1500)]), { budget: 1000, spent: 1500, remaining: -500, spendRate: 150, isOverspent: true })
})

test("with no budget the spend rate can't be worked out", () => {
    assert.equal(budgetSummary(0, [expense(10)]).spendRate, null)
    assert.equal(budgetSummary(null, []).spendRate, null)
})

test("spend by category keeps the definition's order and the share of the total", () => {
    const rows = spendByCategory(EXPENSE, [expense(25000, "advertising"), expense(10000, "creative"), expense(30000, "influencer")])
    assert.deepEqual(rows.map((r) => [r.value, r.amount]), [["advertising", 25000], ["creative", 10000], ["influencer", 30000], ["tools_others", 0]])
    assert.equal(Math.round(rows[2].share), 46)
})

test("performance adds up; a missing number counts as nothing, not as zero data", () => {
    const totals = performanceTotals([perf("2026-10-10", { impressions: 36420, clicks: 2190, leads: 420, conversions: 132, revenue: 165000 }), perf("2026-10-15", { impressions: 28760, clicks: 1520, leads: 290, conversions: 96 })])
    assert.equal(totals.impressions, 65180)
    assert.equal(totals.revenue, 165000)
    assert.equal(totals.reach, null, "never recorded")
})

test("rates follow the agreed formulas and are N/A when the denominator is zero", () => {
    assert.equal(conversionRate({ conversions: 132, clicks: 2190 }).toFixed(2), "6.03")
    assert.equal(conversionRate({ conversions: 5, clicks: 0 }), null)
    assert.equal(costPerLead(65000, { leads: 420 }).toFixed(2), "154.76")
    assert.equal(costPerLead(65000, { leads: 0 }), null)
    assert.equal(roi(65000, { revenue: 480000 }).toFixed(1), "638.5")
    assert.equal(roi(0, { revenue: 480000 }), null)
    assert.equal(roi(1000, { revenue: null }), null)
})

test("money is shown in the campaign's own currency; N/A stays N/A", () => {
    assert.equal(formatMoney(250000, "NGN").replace(/\s/g, " "), "NGN 250,000")
    assert.equal(formatMoney(null, "NGN"), "N/A")
    assert.equal(formatPercent(26), "26%")
    assert.equal(formatPercent(6.0274), "6.0%")
    assert.equal(formatPercent(null), "N/A")
})

test("totals across campaigns are kept apart by currency", () => {
    const totals = totalsByCurrency([
        { currency: "NGN", budget: 100, spent: 40 },
        { currency: "USD", budget: 50, spent: 10 },
        { currency: "NGN", budget: 20, spent: 5 },
    ])
    assert.deepEqual(totals, [{ currency: "NGN", budget: 120, spent: 45 }, { currency: "USD", budget: 50, spent: 10 }])
})

test("the trend sums each day across channels, oldest first", () => {
    const series = performanceByDate([perf("2026-10-15", { impressions: 10 }), perf("2026-10-10", { impressions: 5, clicks: 1 }), perf("2026-10-15", { impressions: 7 })])
    assert.deepEqual(series.map((d) => [d.date, d.impressions, d.clicks]), [["2026-10-10", 5, 1], ["2026-10-15", 17, 0]])
})

const C1 = { id: "c1", record_type: "campaign", title: "Launch", status: "active", fields: { total_budget: 1000, currency: "NGN", start_date: "2026-12-05" } }
const C2 = { id: "c2", record_type: "campaign", title: "Brand", status: "planned", fields: { total_budget: 500, currency: "USD", start_date: "2027-03-01" } }
const ROWS = [
    C1, C2,
    { record_type: "expense", parent_record_id: "c1", fields: { amount: 300, category: "advertising" } },
    { record_type: "expense", parent_record_id: "c1", fields: { amount: 200, category: "creative" } },
    { record_type: "performance", parent_record_id: "c1", fields: { clicks: 100, conversions: 5, leads: 10, revenue: 2000 } },
]

test("each campaign's budget line: spent from its own expenses, in its own currency", () => {
    const lines = campaignBudgetRows(ROWS)
    assert.deepEqual(lines.map((l) => [l.campaign.id, l.currency, l.budget, l.spent, l.remaining, l.spendRate]), [
        ["c1", "NGN", 1000, 500, 500, 50],
        ["c2", "USD", 500, 0, 500, 0],
    ])
})

test("each campaign's results with its rates", () => {
    const [launch, brand] = campaignPerformanceRows(ROWS)
    assert.equal(launch.totals.clicks, 100)
    assert.equal(launch.conversionRate, 5)
    assert.equal(launch.costPerLead, 50)
    assert.equal(launch.roi, 300)
    assert.equal(brand.totals.clicks, null)
    assert.equal(brand.roi, null)
})

test("landing stats count over every campaign, not just a page", () => {
    const stats = [
        { label: "Total" },
        { label: "Active", status: ["active"] },
        { label: "Upcoming", status: ["draft", "planned"], startsWithinDays: 30, startField: "start_date" },
    ]
    const counts = recordStats(stats, "campaign", ROWS, new Date(2026, 11, 1))
    assert.deepEqual(counts.map((c) => [c.label, c.count]), [["Total", 2], ["Active", 1], ["Upcoming", 0]])
    const later = recordStats(stats, "campaign", ROWS, new Date(2027, 1, 20))
    assert.equal(later[2].count, 1, "c2 starts within 30 days of 20 Feb 2027")
})
