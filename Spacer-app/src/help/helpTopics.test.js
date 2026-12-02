import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { HELP_GROUPS, HELP_TOPICS, SHORT_MAX, helpTopic, helpHref, topicsInGroup, searchTopics } from "./helpTopics.js"

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

test("every topic has a unique id, a known group and a short text that fits the popover", () => {
    const ids = HELP_TOPICS.map((t) => t.id)
    assert.equal(new Set(ids).size, ids.length)
    const groups = new Set(HELP_GROUPS.map((g) => g.id))
    for (const topic of HELP_TOPICS) {
        assert.ok(groups.has(topic.group), `${topic.id}: unknown group ${topic.group}`)
        assert.ok(topic.title && topic.short && topic.where, `${topic.id}: title, short and where are required`)
        assert.ok(topic.short.length <= SHORT_MAX, `${topic.id}: short is ${topic.short.length} characters`)
    }
})

test("every group has at least one topic, and the groups list every topic once", () => {
    for (const group of HELP_GROUPS) assert.ok(topicsInGroup(group.id).length > 0, group.id)
    const listed = HELP_GROUPS.flatMap((g) => topicsInGroup(g.id).map((t) => t.id))
    assert.equal(listed.length, HELP_TOPICS.length)
})

test("a topic is found by id; an unknown id gives null", () => {
    assert.equal(helpTopic("kpi-achievement").title, "Achievement")
    assert.equal(helpTopic("nope"), null)
    assert.equal(helpTopic(undefined), null)
})

test("the Learn more link opens the topic on the Help page", () => {
    assert.equal(helpHref("kpi-status"), "/help?topic=kpi-status")
})

test("search matches every word, in any field, whatever the case", () => {
    assert.deepEqual(searchTopics("ROI").map((t) => t.id), ["campaign-roi"])
    assert.ok(searchTopics("lower better").some((t) => t.id === "kpi-achievement"))
    assert.ok(searchTopics("revenue spent").every((t) => t.group === "campaigns"))
    assert.equal(searchTopics("").length, HELP_TOPICS.length)
    assert.deepEqual(searchTopics("zzzz"), [])
})

// An ⓘ with a misspelt topic would render nothing, so check every one in the
// code: <InfoTip topic="…">, a help="…" prop, and `help: "…"` in a list of
// tiles or columns
test("every InfoTip in the app points at a topic that exists", () => {
    const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) return files(full)
        return entry.name.endsWith(".jsx") ? [full] : []
    })
    const used = files(SRC).flatMap((file) => [...fs.readFileSync(file, "utf8").matchAll(/(?:<InfoTip[^>]*\btopic=|\bhelp(?:: |=))"([^"]+)"/g)].map((m) => [path.relative(SRC, file), m[1]]))
    assert.ok(used.length > 0, "no InfoTip found")
    const missing = used.filter(([, id]) => !helpTopic(id)).map(([file, id]) => `${file}: ${id}`)
    assert.deepEqual(missing, [])
})
