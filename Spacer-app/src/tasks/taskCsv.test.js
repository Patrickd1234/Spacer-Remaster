import { test } from "node:test"
import assert from "node:assert/strict"
import { csvCell, tasksToCsv, csvFileName } from "./taskCsv.js"

test("csvCell quotes commas, quotes and line breaks", () => {
    assert.equal(csvCell("plain"), "plain")
    assert.equal(csvCell("a, b"), '"a, b"')
    assert.equal(csvCell('say "hi"'), '"say ""hi"""')
    assert.equal(csvCell("two\nlines"), '"two\nlines"')
    assert.equal(csvCell(null), "")
    assert.equal(csvCell(3), "3")
})

test("csvCell stops cells running as spreadsheet formulas", () => {
    assert.equal(csvCell("=HYPERLINK(\"x\")"), "\"'=HYPERLINK(\"\"x\"\")\"")
    assert.equal(csvCell("+1"), "'+1")
    assert.equal(csvCell("-sum"), "'-sum")
    assert.equal(csvCell("@cmd"), "'@cmd")
})

test("tasksToCsv writes a header and one row per task in readable words", () => {
    const csv = tasksToCsv(
        [{ id: "1", title: "Fix login", type: "bug", status: "in_progress", priority: "high", assignee_id: "u1", due_date: "2026-12-01", story_points: 3, created_at: "2026-11-20T10:00:00Z" }],
        { keyOf: () => "WEB-1", nameOf: () => "Ade", labelNamesOf: () => ["Frontend", "Urgent fix"] },
    )
    const [header, row] = csv.split("\r\n")
    assert.equal(header, "Key,Type,Title,Description,Status,Priority,Assignee,Due date,Labels,Story points,Created")
    assert.equal(row, "WEB-1,Bug,Fix login,,In progress,High,Ade,2026-12-01,Frontend; Urgent fix,3,2026-11-20")
})

test("tasksToCsv fills defaults for older tasks", () => {
    const [, row] = tasksToCsv([{ id: "1", title: "Old", status: "todo" }]).split("\r\n")
    assert.equal(row, ",Task,Old,,To do,Normal,,,,,")
})

test("csvFileName makes a safe file name from the project", () => {
    assert.equal(csvFileName("Website Redesign!", "2026-11-27"), "website-redesign-tasks-2026-11-27.csv")
    assert.equal(csvFileName("", "2026-11-27"), "project-tasks-2026-11-27.csv")
})
