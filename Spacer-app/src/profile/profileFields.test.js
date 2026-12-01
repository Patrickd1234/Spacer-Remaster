import { test } from "node:test"
import assert from "node:assert/strict"
import { normalizeProfileField, emailChangeError, profileSubtitle, timeZoneOptions } from "./profileFields.js"

test("time zones start with Not set and read without underscores", () => {
    const options = timeZoneOptions("", ["Africa/Lagos", "America/New_York"])
    assert.deepEqual(options, [
        { value: "", label: "Not set" },
        { value: "Africa/Lagos", label: "Africa/Lagos" },
        { value: "America/New_York", label: "America/New York" },
    ])
})

test("a saved time zone the browser doesn't list is kept as an option", () => {
    const options = timeZoneOptions("UTC", ["Africa/Lagos"])
    assert.deepEqual(options.map((o) => o.value), ["", "UTC", "Africa/Lagos"])
})

test("text is trimmed before it's saved", () => {
    assert.deepEqual(normalizeProfileField("job_title", "  Product Designer "), { value: "Product Designer", error: null })
})

test("an optional field left empty is cleared", () => {
    assert.deepEqual(normalizeProfileField("location", "   "), { value: null, error: null })
    assert.deepEqual(normalizeProfileField("description", ""), { value: null, error: null })
})

test("the name can't be left empty", () => {
    assert.deepEqual(normalizeProfileField("name", "  "), { value: null, error: "Add your full name." })
})

test("text over the database's limit is refused before saving", () => {
    assert.equal(normalizeProfileField("job_title", "x".repeat(100)).error, null)
    assert.equal(normalizeProfileField("job_title", "x".repeat(101)).error, "Keep it to 100 characters.")
    assert.equal(normalizeProfileField("description", "x".repeat(1001)).error, "Keep it to 1000 characters.")
})

test("only the profile's own fields can be saved", () => {
    assert.ok(normalizeProfileField("organization_id", "x").error)
    assert.ok(normalizeProfileField("email", "a@b.co").error)
})

test("a new email must look like one and differ from the current one", () => {
    assert.equal(emailChangeError("", "me@x.com"), "Add an email address.")
    assert.equal(emailChangeError("me at x", "me@x.com"), "That doesn't look like an email address.")
    assert.equal(emailChangeError(" ME@x.com ", "me@x.com"), "That's already your email.")
    assert.equal(emailChangeError("new@x.com", "me@x.com"), null)
})

test("the line under the name joins job title and location when set", () => {
    assert.equal(profileSubtitle({ job_title: "Designer", location: "Lagos" }), "Designer · Lagos")
    assert.equal(profileSubtitle({ job_title: "", location: "Lagos" }), "Lagos")
    assert.equal(profileSubtitle({}), "")
})
