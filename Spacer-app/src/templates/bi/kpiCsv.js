// Uploading actuals as CSV (decided 2 Dec 2026): read the file, find the
// columns, check every row, and only then save them all at once. Nothing is
// saved while any row has a problem. No imports from React or Supabase, so
// `npm test` can load it.
import { isUsableDate } from "../../dateLimits.js"

export const MAX_ROWS = 500
const BOM = new RegExp(`^${String.fromCharCode(0xfeff)}`)
const NOTE_LIMIT = 1000

const COLUMNS = [
    { key: "kpi", label: "KPI", names: ["kpi", "kpi name", "kpi key", "key", "name"] },
    { key: "period", label: "Period", names: ["period", "reporting period", "period name"] },
    { key: "value", label: "Actual", names: ["actual", "actual value", "value"] },
    { key: "date", label: "Update date", names: ["update date", "date", "updated"], isOptional: true },
    { key: "note", label: "Note", names: ["note", "notes", "comment", "comments"], isOptional: true },
]

export const ACTUALS_TEMPLATE = "KPI,Period,Actual,Update date,Note\r\nKPI-1,January 2026,92000,2026-02-03,From the ledger\r\n"

const FREQUENCY_WORD = { month: "monthly", quarter: "quarterly", year: "yearly", other: "for other periods" }
const PERIOD_WORD = { month: "a month", quarter: "a quarter", year: "a year", other: "an other period" }

/** CSV text as rows of cells (quoted cells may hold commas, quotes and new lines); blank lines dropped */
export function parseCsv(text) {
    const rows = []
    let row = []
    let cell = ""
    let isQuoted = false
    const source = String(text ?? "").replace(BOM, "")
    for (let i = 0; i < source.length; i += 1) {
        const char = source[i]
        if (isQuoted) {
            if (char === '"' && source[i + 1] === '"') { cell += '"'; i += 1 }
            else if (char === '"') isQuoted = false
            else cell += char
        } else if (char === '"') isQuoted = true
        else if (char === ",") { row.push(cell); cell = "" }
        else if (char === "\n" || char === "\r") {
            if (char === "\r" && source[i + 1] === "\n") i += 1
            row.push(cell)
            rows.push(row)
            row = []
            cell = ""
        } else cell += char
    }
    if (cell !== "" || row.length > 0) { row.push(cell); rows.push(row) }
    return rows.filter((r) => r.some((c) => c.trim() !== ""))
}

/** { kpi, period, value, date, note } column indexes (-1 when absent) and the labels of required ones missing */
export function matchColumns(header) {
    const names = header.map((h) => String(h).trim().toLowerCase())
    const found = Object.fromEntries(COLUMNS.map((c) => [c.key, names.findIndex((n) => c.names.includes(n))]))
    return { ...found, missing: COLUMNS.filter((c) => !c.isOptional && found[c.key] < 0).map((c) => c.label) }
}

const sameText = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase()

function findKpi(text, kpis) {
    const byKey = kpis.find((k) => sameText(k.record_key, text))
    if (byKey) return { kpi: byKey }
    const named = kpis.filter((k) => sameText(k.title, text))
    if (named.length === 1) return { kpi: named[0] }
    if (named.length > 1) return { problem: `Two KPIs are called “${text}”: use the key (${named.map((k) => k.record_key).join(", ")}).` }
    return { problem: `No KPI is called “${text}”.` }
}

function readNumber(text) {
    const cleaned = String(text).replace(/[\s,]/g, "")
    if (cleaned === "") return { isEmpty: true }
    const number = Number(cleaned)
    return Number.isFinite(number) && /^-?\d*\.?\d+$/.test(cleaned) ? { value: number } : { isBad: true }
}

// The problems of one row, and the actual it makes when there are none
function checkRow(cells, columns, context) {
    const cell = (key) => (columns[key] >= 0 ? String(cells[columns[key]] ?? "").trim() : "")
    const problems = []
    const { kpi, problem: kpiProblem } = cell("kpi") ? findKpi(cell("kpi"), context.kpis) : { problem: "KPI is required." }
    if (kpiProblem) problems.push(kpiProblem)
    else if (!context.canManage && kpi.owner_id !== context.currentUserId) problems.push("Only the KPI's owner or a workspace manager can record its actuals.")

    const period = context.periods.find((p) => !p.archived_at && sameText(p.title, cell("period")))
    if (!cell("period")) problems.push("Period is required.")
    else if (!period) problems.push(`No open reporting period is called “${cell("period")}”.`)
    else if (kpi && period.fields?.period_type !== kpi.fields?.frequency) {
        problems.push(`${period.title} isn't ${PERIOD_WORD[kpi.fields?.frequency] ?? "the right type"}; ${kpi.title} is reported ${FREQUENCY_WORD[kpi.fields?.frequency] ?? "differently"}.`)
    }

    const number = readNumber(cell("value"))
    if (number.isEmpty) problems.push("Actual is required.")
    if (number.isBad) problems.push("Actual must be a number.")

    const date = cell("date") || context.today
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !isUsableDate(date)) problems.push("Use the date as YYYY-MM-DD, between 2000 and 2099.")
    if (cell("note").length > NOTE_LIMIT) problems.push(`A note can be at most ${NOTE_LIMIT} characters.`)

    return { problems, row: problems.length ? null : { kpiId: kpi.id, periodId: period.id, value: number.value, date, note: cell("note"), kpiTitle: kpi.title, periodTitle: period.title } }
}

/**
 * Checks parsed CSV rows against the workspace. context: { kpis (open), periods,
 * currentUserId, canManage, today "YYYY-MM-DD" }. Returns { rows, problems }:
 * rows are ready to save only when problems is empty; each problem is
 * { line, message } (line 1 is the header; 0 for the whole file).
 */
export function checkActualRows(table, context) {
    const whole = (message) => ({ rows: [], problems: [{ line: 0, message }] })
    if (table.length === 0) return whole("The file is empty.")
    const columns = matchColumns(table[0])
    if (columns.missing.length) return whole(`The file needs these columns: ${columns.missing.join(", ")}.`)
    const body = table.slice(1)
    if (body.length === 0) return whole("The file has no rows under its headings.")
    if (body.length > MAX_ROWS) return whole(`Upload at most ${MAX_ROWS} rows at a time.`)

    const rows = []
    const problems = []
    const seen = new Map()
    body.forEach((cells, index) => {
        const line = index + 2
        const result = checkRow(cells, columns, context)
        for (const message of result.problems) problems.push({ line, message })
        if (!result.row) return
        const pair = `${result.row.kpiId}|${result.row.periodId}`
        if (seen.has(pair)) {
            problems.push({ line, message: `${result.row.kpiTitle} for ${result.row.periodTitle} is already on line ${seen.get(pair)}.` })
            return
        }
        seen.set(pair, line)
        const { kpiId, periodId, value, date, note } = result.row
        rows.push({ line, kpiId, periodId, value, date, note })
    })
    return { rows: problems.length ? [] : rows, problems }
}
