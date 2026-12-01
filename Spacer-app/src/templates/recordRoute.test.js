// Run with: npm test
import { test } from "node:test"
import assert from "node:assert/strict"
import { parseRecordRoute, withRecordRoute } from "./recordRoute.js"

const ID = "99999999-9999-4999-8999-000000000001"
const params = (text) => new URLSearchParams(text)

test("the address names the record page", () => {
    assert.deepEqual(parseRecordRoute(params("record=new&type=customer")), { kind: "new", type: "customer" })
    assert.deepEqual(parseRecordRoute(params(`record=${ID}`)), { kind: "profile", id: ID })
    assert.deepEqual(parseRecordRoute(params(`record=${ID}&view=edit`)), { kind: "edit", id: ID })
    assert.deepEqual(parseRecordRoute(params(`record=${ID}&view=log&type=interaction`)), { kind: "log", id: ID, type: "interaction" })
})

test("anything malformed opens no record page", () => {
    assert.equal(parseRecordRoute(params("")), null)
    assert.equal(parseRecordRoute(params("record=new")), null)
    assert.equal(parseRecordRoute(params("record=nope")), null)
    assert.equal(parseRecordRoute(params(`record=${ID}&view=log`)), null)
    assert.equal(parseRecordRoute(params("record=new&type=Bad-Type")), null)
})

test("opening a page keeps the other parameters; closing removes only the record ones", () => {
    const opened = withRecordRoute(params("task_id=t1&record=old&view=edit"), { kind: "log", id: ID, type: "interaction" })
    assert.equal(opened.toString(), `task_id=t1&record=${ID}&view=log&type=interaction`)
    assert.equal(withRecordRoute(opened, null).toString(), "task_id=t1")
    assert.deepEqual(parseRecordRoute(withRecordRoute(params(""), { kind: "new", type: "customer" })), { kind: "new", type: "customer" })
})
