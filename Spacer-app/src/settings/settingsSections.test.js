import { test } from "node:test"
import assert from "node:assert/strict"
import { SETTINGS_SECTIONS, SETTINGS_GROUPS, DEFAULT_SECTION, sectionFromParam, sectionsInGroup } from "./settingsSections.js"

test("a known section id opens that section, whatever its case", () => {
    assert.equal(sectionFromParam("security"), "security")
    assert.equal(sectionFromParam(" Notifications "), "notifications")
})

test("the old tab names still open the right section", () => {
    assert.equal(sectionFromParam("team"), "workspace")
    assert.equal(sectionFromParam("integrations"), "apps")
})

test("no section, or an unknown one, opens Account", () => {
    assert.equal(DEFAULT_SECTION, "account")
    assert.equal(sectionFromParam(null), "account")
    assert.equal(sectionFromParam(""), "account")
    assert.equal(sectionFromParam("billing"), "account")
})

test("every section belongs to a group, and the groups list them all once", () => {
    const groupIds = SETTINGS_GROUPS.map((g) => g.id)
    for (const section of SETTINGS_SECTIONS) assert.ok(groupIds.includes(section.group), section.id)
    const listed = SETTINGS_GROUPS.flatMap((g) => sectionsInGroup(g.id).map((s) => s.id))
    assert.deepEqual(listed, SETTINGS_SECTIONS.map((s) => s.id))
})
