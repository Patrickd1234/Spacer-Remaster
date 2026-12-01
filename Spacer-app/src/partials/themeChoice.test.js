import { test } from "node:test"
import assert from "node:assert/strict"
import { nextTheme, themeToggleLabel } from "./themeChoice.js"

test("the switch flips between dark and light; anything else counts as dark", () => {
    assert.equal(nextTheme("dark"), "light")
    assert.equal(nextTheme("light"), "dark")
    assert.equal(nextTheme(undefined), "light")
})

test("the label says what pressing it will do", () => {
    assert.equal(themeToggleLabel("dark"), "Switch to light mode")
    assert.equal(themeToggleLabel("light"), "Switch to dark mode")
})
