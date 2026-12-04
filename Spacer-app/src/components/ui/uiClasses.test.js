import { test } from "node:test"
import assert from "node:assert/strict"
import { buttonClass, buttonIconClass, chipClass, tabClass, segmentClass, nextTabIndex, trappedFocusIndex, tabsWithOverflow, menuPosition, nextFocusAfter, BUTTON_VARIANTS } from "./uiClasses.js"

test("buttons combine a variant and a size; unknown ones fall back", () => {
    assert.match(buttonClass({ variant: "primary", size: "sm" }), /bg-accent text-on-accent/)
    assert.match(buttonClass({ variant: "primary", size: "sm" }), /h-8 px-3 text-small/)
    assert.match(buttonClass(), /border border-line/)
    assert.match(buttonClass(), /h-9 px-3.5 text-ui/)
    assert.match(buttonClass({ variant: "nope", size: "huge" }), new RegExp(BUTTON_VARIANTS.secondary))
    assert.match(buttonClass({ size: "sm", isIconOnly: true }), /w-8 h-8/)
    assert.doesNotMatch(buttonClass({ size: "sm", isIconOnly: true }), /px-3/)
    assert.match(buttonClass({ variant: "danger" }), /bg-danger-fill/)
    assert.equal(buttonIconClass("sm"), "material-symbols-outlined text-[16px]")
})

test("chips, tabs and segments mark the selected one", () => {
    assert.match(chipClass(true), /bg-accent\/10/)
    assert.doesNotMatch(chipClass(false), /bg-accent/)
    assert.match(tabClass(true), /text-white/)
    assert.match(tabClass(false), /text-muted/)
    assert.match(segmentClass(true), /bg-raised/)
})

test("arrow keys move between tabs and wrap; Home and End jump", () => {
    assert.equal(nextTabIndex(0, "ArrowRight", 3), 1)
    assert.equal(nextTabIndex(2, "ArrowRight", 3), 0)
    assert.equal(nextTabIndex(0, "ArrowLeft", 3), 2)
    assert.equal(nextTabIndex(1, "Home", 3), 0)
    assert.equal(nextTabIndex(1, "End", 3), 2)
    assert.equal(nextTabIndex(1, "Enter", 3), null)
    assert.equal(nextTabIndex(0, "ArrowRight", 0), null)
})

test("Tab stays inside a dialog: wraps at the ends, otherwise the browser moves", () => {
    assert.equal(trappedFocusIndex(2, 3, false), 0)
    assert.equal(trappedFocusIndex(-1, 3, false), 0)
    assert.equal(trappedFocusIndex(0, 3, false), null)
    assert.equal(trappedFocusIndex(0, 3, true), 2)
    assert.equal(trappedFocusIndex(-1, 3, true), 2)
    assert.equal(trappedFocusIndex(1, 3, true), null)
    assert.equal(trappedFocusIndex(-1, 0, false), null)
})

test("tabs under More: the selected one joins the row, More lists the rest", () => {
    const items = [{ id: "a" }, { id: "b" }]
    const overflow = [{ id: "x" }, { id: "y" }]
    assert.deepEqual(tabsWithOverflow(items, overflow, "a"), { visible: items, more: overflow })
    const picked = tabsWithOverflow(items, overflow, "y")
    assert.deepEqual(picked.visible.map((t) => t.id), ["a", "b", "y"])
    assert.deepEqual(picked.more.map((t) => t.id), ["x"])
    assert.deepEqual(tabsWithOverflow(items, [], "a"), { visible: items, more: [] })
})

const viewport = { width: 1200, height: 800 }

test("a menu opens under its button, lined up with the button's right edge", () => {
    const button = { top: 100, bottom: 132, left: 1000, right: 1032 }
    assert.deepEqual(menuPosition(button, viewport, 2), { right: 168, top: 138, maxHeight: 654 })
})

test("a menu near the bottom of the screen (a table's last row) opens upwards", () => {
    const button = { top: 760, bottom: 792, left: 1000, right: 1032 }
    const position = menuPosition(button, viewport, 1)
    assert.equal(position.top, undefined)
    assert.equal(position.bottom, 46)
})

test("a menu stays below when there's even less room above", () => {
    const button = { top: 10, bottom: 42, left: 0, right: 32 }
    const position = menuPosition(button, { width: 400, height: 80 }, 3)
    assert.equal(position.top, 48)
    assert.equal(position.bottom, undefined)
})

test("a left-aligned menu lines up with the button's left edge", () => {
    const button = { top: 100, bottom: 132, left: 40, right: 72 }
    assert.equal(menuPosition(button, viewport, 1, "left").left, 40)
    assert.equal(menuPosition(button, viewport, 1, "left").right, undefined)
})

test("Tab off a menu's last option goes to what follows its button, or stays on the button", () => {
    const [before, button, after] = ["before", "button", "after"]
    assert.equal(nextFocusAfter([before, button, after], button), after)
    assert.equal(nextFocusAfter([before, button], button), button)
    assert.equal(nextFocusAfter([before, after], button), button)
})
