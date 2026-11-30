// Keeps the design system in use (docs/DESIGN_SYSTEM.md): text sizes from
// the type scale, two weights for emphasis, and status colours from tokens
// that switch with light mode.
import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const SRC = path.dirname(fileURLToPath(import.meta.url))

const sourceFiles = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(full)
    return /\.(jsx|js)$/.test(entry.name) && !entry.name.endsWith(".test.js") ? [full] : []
})

// Lines that size icons may keep pixel sizes (icons aren't text)
const ICON_LINE = /material-symbols|PlanetLoader|Icon\b|icon(Class|Size)/
const CLASS_START = String.raw`(?<=^|[\s"'\x60:{(])`
const RULES = [
    { name: "pixel text size (use text-micro … text-hero)", pattern: new RegExp(`${CLASS_START}text-\\[\\d+px\\]`), skipIcons: true },
    { name: "heavy weight (use font-semibold)", pattern: new RegExp(`${CLASS_START}font-(bold|extrabold|black)\\b`) },
    { name: "Tailwind status/grey colour (use danger, warning, success, info, soft, muted, faint)", pattern: new RegExp(`${CLASS_START}(text|bg|border(?:-[lrtbxy])?|ring|stroke|fill|from|to|via)-(red|rose|amber|yellow|green|emerald|blue|sky|gray|zinc|neutral|slate|stone)-\\d{2,3}\\b`) },
]

test("components use the design tokens", () => {
    const problems = []
    for (const file of sourceFiles(SRC)) {
        const lines = fs.readFileSync(file, "utf8").split("\n")
        lines.forEach((line, i) => {
            for (const rule of RULES) {
                if (rule.skipIcons && ICON_LINE.test(line)) continue
                const match = rule.pattern.exec(line)
                if (match) problems.push(`${path.relative(SRC, file)}:${i + 1} ${match[0]} — ${rule.name}`)
            }
        })
    }
    assert.deepEqual(problems, [])
})
