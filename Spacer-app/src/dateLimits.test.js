import { test } from "node:test"
import assert from "node:assert/strict"
import { isUsableDate, dateProblem, datesProblem, DATE_RANGE_MESSAGE } from "./dateLimits.js"

test("a year still being typed isn't a usable date", () => {
    for (const partial of ["0002-11-27", "0020-11-27", "0202-11-27", "1999-12-31"]) assert.equal(isUsableDate(partial), false, partial)
    assert.equal(isUsableDate("2026-11-27"), true)
    assert.equal(isUsableDate("2026-11-27T09:00"), true)
    assert.equal(isUsableDate("2222-02-22"), false)
})

test("impossible days and non-dates are refused", () => {
    assert.equal(isUsableDate("2026-02-30"), false)
    assert.equal(isUsableDate("2026-13-01"), false)
    assert.equal(isUsableDate(""), false)
    assert.equal(isUsableDate(null), false)
})

test("messages: empty is fine, bad dates say the range", () => {
    assert.equal(dateProblem(""), null)
    assert.equal(dateProblem(null), null)
    assert.equal(dateProblem("2026-11-27"), null)
    assert.equal(dateProblem("0002-11-27"), DATE_RANGE_MESSAGE)
    assert.equal(datesProblem("2026-01-01", "", "0002-01-01"), DATE_RANGE_MESSAGE)
    assert.equal(datesProblem("2026-01-01", null), null)
})

test("the forms' own checks refuse a year typed short", async () => {
    const { validateSprint } = await import("./sprints/sprintMath.js")
    const { validateEvent } = await import("./general/generalFormat.js")
    const { validateAwayPeriod } = await import("./availability/availability.js")
    const { newProjectProblem } = await import("./newProject.js")
    assert.equal(validateSprint({ name: "S1", goal: "", startsOn: "0002-11-01", endsOn: "2026-11-14" }), DATE_RANGE_MESSAGE)
    assert.equal(validateEvent({ title: "Party", date: "0202-12-20", allDay: true }), DATE_RANGE_MESSAGE)
    assert.equal(validateAwayPeriod({ from: "2026-12-01", backOn: "0020-12-08", note: "" }, "2026-11-30"), DATE_RANGE_MESSAGE)
    const departments = [{ teamSpaceId: "dev", leadId: "me", dueDate: "0002-11-27", hasPeople: true }]
    assert.equal(newProjectProblem({ name: "P", deadline: "2026-12-31", projectLeadId: "me", departments, nameOf: () => "Dev" }), DATE_RANGE_MESSAGE)
})
