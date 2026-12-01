// Run with: npm test
import { test } from "node:test"
import assert from "node:assert/strict"
import {
    checkCampaignFile, checkCoverImage, fileKind, safeStorageName, visibleFiles, totalSize, FILE_MAX_MB, COVER_MAX_MB,
} from "./campaignFiles.js"

const MB = 1024 * 1024
const PDF = [0x25, 0x50, 0x44, 0x46, 0, 0, 0, 0]
const PNG = [0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]
const JPEG = [0xff, 0xd8, 0xff, 0, 0, 0, 0, 0]
const ZIP = [0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0]
const MZ = [0x4d, 0x5a, 0, 0, 0, 0, 0, 0]
const MP4 = [0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70]
const file = (name, size, type) => ({ name, size, type })

test("files up to 25 MB of the design's kinds are accepted", () => {
    assert.equal(FILE_MAX_MB, 25)
    assert.equal(checkCampaignFile(file("Brief.pdf", 2 * MB, "application/pdf"), PDF), null)
    assert.equal(checkCampaignFile(file("Copy.docx", MB, "application/vnd.openxmlformats-officedocument.wordprocessingml.document"), ZIP), null)
    assert.equal(checkCampaignFile(file("Deck.pptx", MB, "application/vnd.openxmlformats-officedocument.presentationml.presentation"), ZIP), null)
    assert.equal(checkCampaignFile(file("Teaser.mp4", 15 * MB, "video/mp4"), MP4), null)
    assert.equal(checkCampaignFile(file("Visual.png", MB, "image/png"), PNG), null)
})

test("too big, empty, an unknown kind or an executable are refused", () => {
    assert.equal(checkCampaignFile(file("Big.mp4", 26 * MB, "video/mp4"), MP4), "Big.mp4 is 26.0 MB; files can be at most 25 MB.")
    assert.equal(checkCampaignFile(file("Empty.pdf", 0, "application/pdf"), PDF), "Empty.pdf is empty.")
    assert.equal(checkCampaignFile(file("run.exe", MB, "application/octet-stream"), MZ), "run.exe isn't a kind of file campaigns take (PDF, Word, Excel, PowerPoint, CSV, images, video).")
    assert.equal(checkCampaignFile(file("Report.pdf", MB, "application/pdf"), MZ), "Report.pdf looks like a program, not a document, so it can't be uploaded.")
})

test("a file whose content doesn't match its kind is refused", () => {
    assert.equal(checkCampaignFile(file("Fake.pdf", MB, "application/pdf"), PNG), "Fake.pdf isn't really a PDF file.")
    assert.equal(checkCampaignFile(file("Fake.docx", MB, ""), PDF), "Fake.docx isn't really a DOCX file.")
})

test("a cover is a JPG, PNG or WebP picture up to 5 MB", () => {
    assert.equal(COVER_MAX_MB, 5)
    assert.equal(checkCoverImage(file("cover.jpg", MB, "image/jpeg"), JPEG), null)
    assert.equal(checkCoverImage(file("cover.gif", MB, "image/gif"), [0x47, 0x49, 0x46, 0x38]), "Use a JPG, PNG or WebP picture.")
    assert.equal(checkCoverImage(file("cover.png", 6 * MB, "image/png"), PNG), "cover.png is 6.0 MB; a cover can be at most 5 MB.")
    assert.equal(checkCoverImage(file("cover.png", MB, "image/png"), PDF), "cover.png isn't really a PNG file.")
})

test("files are grouped by kind for the type filter", () => {
    assert.equal(fileKind("a.PNG", "image/png"), "image")
    assert.equal(fileKind("a.xlsx", ""), "spreadsheet")
    assert.equal(fileKind("a.csv", "text/csv"), "spreadsheet")
    assert.equal(fileKind("a.pptx", ""), "presentation")
    assert.equal(fileKind("a.mp4", "video/mp4"), "video")
    assert.equal(fileKind("a.docx", ""), "document")
    assert.equal(fileKind("a.pdf", "application/pdf"), "document")
})

test("stored names keep letters, digits, dots and dashes", () => {
    assert.equal(safeStorageName("Campaign Brief (final).pdf"), "Campaign-Brief-final-.pdf")
    assert.equal(safeStorageName("../../etc/passwd"), "..-..-etc-passwd")
    assert.equal(safeStorageName("x".repeat(200) + ".png").length, 120)
    assert.ok(safeStorageName("x".repeat(200) + ".png").endsWith(".png"))
})

test("the list: folders first, then files; search and kind filter; sorted", () => {
    const folders = [{ id: "f1", name: "Creative Assets", created_at: "2026-11-28T10:00:00Z" }]
    const files = [
        { id: "a", name: "Brief.pdf", type: "application/pdf", size: 1200, created_at: "2026-11-25T10:00:00Z", folder_id: null },
        { id: "b", name: "Visual.png", type: "image/png", size: 2800, created_at: "2026-11-22T10:00:00Z", folder_id: null },
        { id: "c", name: "Inside.png", type: "image/png", size: 10, created_at: "2026-11-29T10:00:00Z", folder_id: "f1" },
    ]
    const top = visibleFiles({ folders, files, folderId: null, query: "", kind: "all", sort: "newest" })
    assert.deepEqual(top.map((i) => i.id), ["f1", "a", "b"])
    assert.equal(top[0].isFolder, true)
    assert.equal(top[0].count, 1)
    assert.deepEqual(visibleFiles({ folders, files, folderId: null, query: "", kind: "image", sort: "newest" }).map((i) => i.id), ["b"])
    assert.deepEqual(visibleFiles({ folders, files, folderId: null, query: "brief", kind: "all", sort: "newest" }).map((i) => i.id), ["a"])
    assert.deepEqual(visibleFiles({ folders, files, folderId: "f1", query: "", kind: "all", sort: "newest" }).map((i) => i.id), ["c"])
    assert.deepEqual(visibleFiles({ folders, files, folderId: null, query: "", kind: "all", sort: "size" }).map((i) => i.id), ["f1", "b", "a"])
    assert.equal(totalSize(files), 4010)
})
