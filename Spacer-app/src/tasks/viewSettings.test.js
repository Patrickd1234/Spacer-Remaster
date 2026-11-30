import { test } from "node:test"
import assert from "node:assert/strict"
import { settingsFromParams, paramsFromSettings, isViewActive, viewNameError } from "./viewSettings.js"

const params = (text) => new URLSearchParams(text)

test("settingsFromParams keeps the set filters, list view and a valid sort", () => {
    assert.deepEqual(
        settingsFromParams(params("type=bug&assignee=me&view=list&sort=-due&task_id=9")),
        { filters: { assignee: "me", type: "bug" }, view: "list", sort: "-due" },
    )
    assert.deepEqual(settingsFromParams(params("sort=salary")), { filters: {} })
})

test("paramsFromSettings clears everything the view doesn't set", () => {
    const changes = paramsFromSettings({ filters: { type: "bug" } })
    assert.equal(changes.type, "bug")
    assert.equal(changes.assignee, "")
    assert.equal(changes.view, "")
    assert.equal(changes.sort, "")
    assert.equal(paramsFromSettings({ view: "list", sort: "-due" }).sort, "-due")
    assert.equal(paramsFromSettings(null).view, "")
})

test("isViewActive compares what the page shows, ignoring other parameters", () => {
    const view = { filters: { type: "bug" }, view: "list" }
    assert.equal(isViewActive(view, params("type=bug&view=list&task_id=4")), true)
    assert.equal(isViewActive(view, params("type=bug")), false)
    assert.equal(isViewActive({ filters: {} }, params("")), true)
})

test("viewNameError rejects blank, long and repeated names", () => {
    assert.match(viewNameError(" "), /name/)
    assert.match(viewNameError("x".repeat(61)), /60/)
    assert.match(viewNameError("my bugs", [{ name: "My bugs" }]), /already/)
    assert.equal(viewNameError("Overdue", [{ name: "My bugs" }]), null)
})
