import { test } from "node:test"
import assert from "node:assert/strict"
import { isMissingFunction } from "./missingFunction.js"

test("a missing database function is recognised", () => {
    assert.equal(isMissingFunction({ code: "PGRST202" }), true)
    assert.equal(isMissingFunction({ code: "42883" }), true)
})

test("other errors and no error are not", () => {
    assert.equal(isMissingFunction({ code: "42501" }), false)
    assert.equal(isMissingFunction(null), false)
})
