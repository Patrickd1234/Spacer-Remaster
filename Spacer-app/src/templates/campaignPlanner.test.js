// Run with: npm test
import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { workspaceTabs } from "./templateEngine.js"
import { formSections, childTypesOf } from "./templateRecordView.js"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DEFINITION = JSON.parse(fs.readFileSync(path.join(HERE, "definitions/marketing.campaign_planner.v1.json"), "utf8"))

test("the definition the T3 migration seeds is this file, unchanged", () => {
    const migration = fs.readFileSync(path.join(HERE, "../../supabase/migrations/20261201110000_campaign_planner.sql"), "utf8")
    const match = /\$definition\$([\s\S]*?)\$definition\$/.exec(migration)
    assert.ok(match)
    assert.deepEqual(JSON.parse(match[1]), DEFINITION)
})

test("the workspace opens on Campaigns, then Activities (the board), Budget and Performance", () => {
    assert.deepEqual(workspaceTabs(DEFINITION).main.map((t) => [t.id, t.kind]), [
        ["tpl:campaigns", "records"], ["tasks", "tasks"], ["tpl:budget", "budget"], ["tpl:performance", "performance"],
    ])
})

test("a campaign's form: information and audience on the left, cover, channels and budget on the right", () => {
    const campaign = DEFINITION.recordTypes.find((t) => t.key === "campaign")
    assert.deepEqual(formSections(campaign).map((s) => [s.key, s.column]), [["info", "main"], ["audience", "main"], ["cover", "side"], ["channels", "side"], ["budget", "side"]])
    assert.deepEqual(childTypesOf(DEFINITION, "campaign").map((t) => t.key), ["expense", "performance"])
})

test("every rule names fields the type has", () => {
    for (const type of DEFINITION.recordTypes) {
        const keys = new Set(type.fields.map((f) => f.key))
        for (const rule of type.rules ?? []) {
            for (const key of [rule.start, rule.end, rule.field, rule.whenField].filter(Boolean)) assert.ok(keys.has(key), `${type.key}: ${key}`)
        }
    }
})
