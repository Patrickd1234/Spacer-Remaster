import { test } from "node:test"
import assert from "node:assert/strict"
import { logoFileProblem, logoPath, orgInitial, LOGO_MAX_BYTES } from "./orgLogo.js"

const file = (type, size = 1000) => ({ type, size })

test("a logo is a PNG, JPG, WebP or GIF of at most 2 MB", () => {
    assert.equal(logoFileProblem(file("image/png")), null)
    assert.equal(logoFileProblem(file("image/jpeg", LOGO_MAX_BYTES)), null)
    assert.match(logoFileProblem(file("image/svg+xml")), /PNG, JPG, WebP or GIF/)
    assert.match(logoFileProblem(file("application/pdf")), /PNG, JPG, WebP or GIF/)
    assert.match(logoFileProblem(file("image/webp", LOGO_MAX_BYTES + 1)), /over 2 MB/)
    assert.equal(logoFileProblem(null), "Choose an image file.")
})

test("each upload gets its own path in the organization's logos folder", () => {
    assert.equal(logoPath("org-1", "Acme Logo (final).png", 1700000000000), "logos/org-1/1700000000000-Acme_Logo_final_.png")
    assert.equal(logoPath("org-1", "", 5), "logos/org-1/5-logo")
    assert.ok(logoPath("org-1", `${"a".repeat(200)}.png`, 5).length < 100)
})

test("without a logo the sidebar shows the name's first letter", () => {
    assert.equal(orgInitial("northwind"), "N")
    assert.equal(orgInitial("  acme"), "A")
    assert.equal(orgInitial(""), "?")
    assert.equal(orgInitial(null), "?")
})
