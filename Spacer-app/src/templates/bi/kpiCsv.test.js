// Run with: npm test
import { test } from "node:test"
import assert from "node:assert/strict"
import { parseCsv, matchColumns, checkActualRows, ACTUALS_TEMPLATE, MAX_ROWS } from "./kpiCsv.js"

const kpis = [
    { id: "k1", record_key: "KPI-1", title: "Monthly revenue", owner_id: "me", fields: { frequency: "month" } },
    { id: "k2", record_key: "KPI-2", title: "Customer satisfaction", owner_id: "someone", fields: { frequency: "quarter" } },
    { id: "k3", record_key: "KPI-3", title: "Churn", owner_id: "me", fields: { frequency: "month" } },
    { id: "k4", record_key: "KPI-4", title: "Churn", owner_id: "me", fields: { frequency: "month" } },
]
const periods = [
    { id: "p1", title: "January 2026", archived_at: null, fields: { period_type: "month" } },
    { id: "q1", title: "Q1 2026", archived_at: null, fields: { period_type: "quarter" } },
    { id: "old", title: "December 2025", archived_at: "2026-02-01", fields: { period_type: "month" } },
]
const context = { kpis, periods, currentUserId: "me", canManage: false, today: "2026-12-02" }

test("CSV text becomes rows: quotes, commas and new lines inside quotes, a BOM and Windows line ends", () => {
    const text = "﻿KPI,Actual,Note\r\n\"Monthly revenue\",\"92,000\",\"From the ledger, \"\"final\"\"\"\r\nKPI-3,4,\"two\nlines\"\r\n\r\n"
    assert.deepEqual(parseCsv(text), [["KPI", "Actual", "Note"], ["Monthly revenue", "92,000", 'From the ledger, "final"'], ["KPI-3", "4", "two\nlines"]])
})

test("columns are found by their usual names, in any order and case", () => {
    assert.deepEqual(matchColumns(["Value", "reporting period", "KPI name", "Comment", "Date"]), { kpi: 2, period: 1, value: 0, date: 4, note: 3, missing: [] })
    assert.deepEqual(matchColumns(["KPI", "Note"]).missing, ["Period", "Actual"])
})

test("good rows become actuals: KPI by key or name, period by name, numbers with thousands commas, today when no date", () => {
    const { rows, problems } = checkActualRows([
        ["KPI", "Period", "Actual", "Update date", "Note"],
        ["Monthly revenue", "january 2026", "92,000", "2026-02-03", "From the ledger"],
        ["KPI-3", "January 2026", "-4.5", "", ""],
    ], context)
    assert.deepEqual(problems, [])
    assert.deepEqual(rows, [
        { line: 2, kpiId: "k1", periodId: "p1", value: 92000, date: "2026-02-03", note: "From the ledger" },
        { line: 3, kpiId: "k3", periodId: "p1", value: -4.5, date: "2026-12-02", note: "" },
    ])
})

test("each bad row says what is wrong, by line", () => {
    const { rows, problems } = checkActualRows([
        ["KPI", "Period", "Actual", "Update date"],
        ["Unknown", "January 2026", "1", ""],
        ["Churn", "January 2026", "1", ""],
        ["Customer satisfaction", "Q1 2026", "4.2", ""],
        ["Monthly revenue", "Q1 2026", "1", ""],
        ["Monthly revenue", "December 2025", "1", ""],
        ["Monthly revenue", "January 2026", "a lot", ""],
        ["Monthly revenue", "January 2026", "", "2026-13-01"],
        ["KPI-1", "January 2026", "5", "31/01/2026"],
    ], context)
    assert.equal(rows.length, 0)
    assert.deepEqual(problems.map((p) => [p.line, p.message]), [
        [2, "No KPI is called “Unknown”."],
        [3, "Two KPIs are called “Churn”: use the key (KPI-3, KPI-4)."],
        [4, "Only the KPI's owner or a workspace manager can record its actuals."],
        [5, "Q1 2026 isn't a month; Monthly revenue is reported monthly."],
        [6, "No open reporting period is called “December 2025”."],
        [7, "Actual must be a number."],
        [8, "Actual is required."],
        [8, "Use the date as YYYY-MM-DD, between 2000 and 2099."],
        [9, "Use the date as YYYY-MM-DD, between 2000 and 2099."],
    ])
})

test("a manager can record any KPI's actuals", () => {
    const { rows, problems } = checkActualRows([["KPI", "Period", "Actual"], ["Customer satisfaction", "Q1 2026", "4.2"]], { ...context, canManage: true })
    assert.deepEqual(problems, [])
    assert.equal(rows[0].kpiId, "k2")
})

test("the same KPI and period twice in one file is a problem, not a silent overwrite", () => {
    const { problems } = checkActualRows([["KPI", "Period", "Actual"], ["KPI-1", "January 2026", "1"], ["Monthly revenue", "January 2026", "2"]], context)
    assert.deepEqual(problems.map((p) => [p.line, p.message]), [[3, "Monthly revenue for January 2026 is already on line 2."]])
})

test("an empty file, missing columns or too many rows are refused as a whole", () => {
    assert.equal(checkActualRows([], context).problems[0].message, "The file is empty.")
    assert.equal(checkActualRows([["KPI", "Note"], ["x", "y"]], context).problems[0].message, "The file needs these columns: Period, Actual.")
    assert.equal(checkActualRows([["KPI", "Period", "Actual"]], context).problems[0].message, "The file has no rows under its headings.")
    const many = [["KPI", "Period", "Actual"], ...Array.from({ length: MAX_ROWS + 1 }, () => ["KPI-1", "January 2026", "1"])]
    assert.equal(checkActualRows(many, context).problems[0].message, `Upload at most ${MAX_ROWS} rows at a time.`)
})

test("the downloadable template has the columns the upload reads", () => {
    assert.deepEqual(matchColumns(parseCsv(ACTUALS_TEMPLATE)[0]).missing, [])
})
