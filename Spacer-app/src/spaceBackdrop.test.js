import { test } from "node:test"
import assert from "node:assert/strict"
import { showsFullSpace } from "./spaceBackdrop.js"

test("Home and the sign-in pages show the space design in full", () => {
    for (const path of ["/", "/login", "/signup", "/forgot-password", "/reset-password", "/accept-invite", "/welcome", "/launch", "/onboarding"]) {
        assert.equal(showsFullSpace(path), true, path)
    }
})

test("every other page shows only the moon", () => {
    for (const path of ["/tasks", "/project_page/abc", "/calendar", "/settings", "/general/directory", "/reports"]) {
        assert.equal(showsFullSpace(path), false, path)
    }
})

test("a trailing slash doesn't change the answer", () => {
    assert.equal(showsFullSpace("/login/"), true)
    assert.equal(showsFullSpace("/tasks/"), false)
})

test("before a route is known, the design shows in full (loading and two-factor screens)", () => {
    assert.equal(showsFullSpace(undefined), true)
    assert.equal(showsFullSpace(""), true)
})
