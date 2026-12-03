import { test } from "node:test";
import assert from "node:assert/strict";
import { TASK_TYPES, taskTypeOf, isTaskType, BUG_SEVERITIES, severityOf, descriptionTemplate, canReplaceDescription } from "./taskTypes.js";

test("the severities match the database check", () => {
    assert.deepEqual(BUG_SEVERITIES.map((s) => s.value), ["critical", "major", "minor", "trivial"]);
    assert.equal(severityOf("major").label, "Major");
    assert.equal(severityOf(null), null);
});

test("bugs and stories start from a template; other types start empty", () => {
    assert.match(descriptionTemplate("bug"), /Steps to reproduce/);
    assert.match(descriptionTemplate("story"), /As a/);
    assert.equal(descriptionTemplate("task"), "");
    assert.equal(descriptionTemplate("epic"), "");
});

test("a template is replaced only while nobody has written in the box", () => {
    assert.equal(canReplaceDescription(""), true);
    assert.equal(canReplaceDescription("  "), true);
    assert.equal(canReplaceDescription(descriptionTemplate("bug")), true);
    assert.equal(canReplaceDescription(descriptionTemplate("bug") + "Login fails on Safari"), false);
    assert.equal(canReplaceDescription("My own notes"), false);
});

test("the four types match the database check", () => {
    assert.deepEqual(TASK_TYPES.map((t) => t.value), ["task", "bug", "story", "epic"]);
});

test("taskTypeOf returns the type's details", () => {
    assert.equal(taskTypeOf("bug").label, "Bug");
    assert.equal(taskTypeOf("epic").icon, "bolt");
});

test("taskTypeOf falls back to Task for old or unknown values", () => {
    assert.equal(taskTypeOf(undefined).value, "task");
    assert.equal(taskTypeOf(null).value, "task");
    assert.equal(taskTypeOf("feature").value, "task");
});

test("isTaskType accepts only known types", () => {
    assert.equal(isTaskType("story"), true);
    assert.equal(isTaskType("Story"), false);
    assert.equal(isTaskType(""), false);
});
