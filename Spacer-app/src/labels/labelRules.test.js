import { test } from "node:test";
import assert from "node:assert/strict";
import { LABEL_COLORS, labelChipClass, labelNameError, nextLabelColor, labelsByIds } from "./labelRules.js";

const existing = [
    { id: "a", name: "Frontend", color: "blue" },
    { id: "b", name: "backend", color: "green" },
];

test("the colours match the database check", () => {
    assert.deepEqual(LABEL_COLORS.map((c) => c.value), ["slate", "red", "orange", "amber", "green", "teal", "blue", "violet", "pink"]);
});

test("labelChipClass falls back to slate for an unknown colour", () => {
    assert.equal(labelChipClass("nope"), labelChipClass("slate"));
});

test("labelNameError rejects blank and over-long names", () => {
    assert.match(labelNameError("   "), /name/);
    assert.match(labelNameError("x".repeat(41)), /40/);
    assert.equal(labelNameError("x".repeat(40)), null);
});

test("labelNameError rejects a name that exists in any case or spacing", () => {
    assert.match(labelNameError("  FRONTEND ", existing), /already/);
    assert.match(labelNameError("Backend", existing), /already/);
    assert.equal(labelNameError("Design", existing), null);
});

test("nextLabelColor cycles through the palette", () => {
    assert.equal(nextLabelColor([]), "slate");
    assert.equal(nextLabelColor(existing), "orange");
    assert.equal(nextLabelColor(new Array(9).fill({})), "slate");
});

test("labelsByIds returns known labels alphabetically and skips deleted ones", () => {
    assert.deepEqual(labelsByIds(["a", "b", "gone"], existing).map((l) => l.id), ["b", "a"]);
    assert.deepEqual(labelsByIds([], existing), []);
});
