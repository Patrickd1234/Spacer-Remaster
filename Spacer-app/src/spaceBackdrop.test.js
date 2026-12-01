// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { showsSpaceBackdrop } from "./spaceBackdrop.js";

test("Home has a plain background like the rest of the app", () => {
    assert.equal(showsSpaceBackdrop("/"), false);
});

test("sign-in and getting-started pages show the space backdrop", () => {
    for (const path of ["/login", "/signup", "/forgot-password", "/reset-password", "/accept-invite", "/welcome", "/launch", "/onboarding"]) {
        assert.equal(showsSpaceBackdrop(path), true, path);
    }
});

test("work pages get a plain background", () => {
    for (const path of ["/tasks", "/project_page/42", "/calendar", "/department", "/reports", "/settings", "/profile", "/notifications", "/general", "/general/directory"]) {
        assert.equal(showsSpaceBackdrop(path), false, path);
    }
});

test("a trailing slash doesn't change the answer", () => {
    assert.equal(showsSpaceBackdrop("/login/"), true);
    assert.equal(showsSpaceBackdrop("/tasks/"), false);
});

test("a missing path counts as plain", () => {
    assert.equal(showsSpaceBackdrop(undefined), false);
    assert.equal(showsSpaceBackdrop(""), false);
});
