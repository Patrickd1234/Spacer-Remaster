// Numbers behind Performance Analysis, Department Performance, Performance by
// Period, the Overview and saved reports (BI spec screens 1 and 4–7). Built
// on kpiMetrics.js; nothing is stored. Values in different units or
// currencies are never added up. No imports from React or Supabase, so
// `npm test` can load it.
import { kpiPeriodRow, summarize, statusOf, achievement, variance, KPI_STATUSES } from "./kpiMetrics.js"
import { kpiRows, filterKpiRows } from "./kpiTable.js"

const byStart = (a, b) => String(a.fields?.start_date ?? "").localeCompare(String(b.fields?.start_date ?? ""))
const openOfType = (periods, type) => periods.filter((p) => !p.archived_at && p.fields?.period_type === type).sort(byStart)

/** Per period of a type, oldest first: the average achievement of the KPIs reported that often */
export function achievementTrend({ kpis, targets, actuals, periods, periodType, unit = "" }) {
    const reported = kpis.filter((k) => k.fields?.frequency === periodType && (!unit || k.fields?.business_unit === unit))
    return openOfType(periods, periodType).map((p) => {
        const rows = reported.map((k) => kpiPeriodRow(k, p.id, targets, actuals))
        const summary = summarize(rows.filter((r) => r.achievement !== null))
        return { periodId: p.id, label: p.title, achievement: summary.achievement, kpiCount: summary.total, counts: summary.counts }
    })
}

/** Per business unit: KPIs, average achievement, its status (default thresholds), counts per status; by name */
export function unitSummary(rows, labels) {
    const groups = new Map()
    for (const row of rows) {
        const id = row.kpi.fields?.business_unit ?? ""
        groups.set(id, [...(groups.get(id) ?? []), row])
    }
    return [...groups.entries()]
        .map(([id, unitRows]) => {
            const summary = summarize(unitRows)
            return { unitId: id, name: labels.get(id) ?? "Not found", kpiCount: unitRows.length, achievement: summary.achievement, status: statusOf(summary.achievement), counts: summary.counts }
        })
        .sort((a, b) => a.name.localeCompare(b.name))
}

const nameKey = (text) => String(text ?? "").trim().toLowerCase()

/** KPI names to compare across units, most units first: [{ name, unitCount }] */
export function measureNames(kpis) {
    const names = new Map()
    for (const k of kpis) {
        const key = nameKey(k.title)
        const entry = names.get(key) ?? { name: k.title.trim(), units: new Set() }
        entry.units.add(k.fields?.business_unit)
        names.set(key, entry)
    }
    return [...names.values()]
        .map((n) => ({ name: n.name, unitCount: n.units.size }))
        .sort((a, b) => b.unitCount - a.unitCount || a.name.localeCompare(b.name))
}

const unitOfMeasure = (k) => `${k.fields?.measure ?? "number"}|${k.fields?.measure === "currency" ? k.fields?.currency ?? "" : ""}|${k.fields?.unit_label ?? ""}`

/**
 * One KPI name across business units: per unit and unit of measure, the
 * summed target and actual (only rows that have both), variance and
 * achievement. Different currencies stay separate rows.
 */
export function unitMeasure(rows, name, labels) {
    const groups = new Map()
    for (const row of rows.filter((r) => nameKey(r.kpi.title) === nameKey(name))) {
        const key = `${row.kpi.fields?.business_unit}|${unitOfMeasure(row.kpi)}`
        groups.set(key, [...(groups.get(key) ?? []), row])
    }
    return [...groups.values()]
        .map((group) => {
            const first = group[0].kpi
            const complete = group.filter((r) => r.target !== null && r.actual !== null)
            const target = complete.length ? complete.reduce((s, r) => s + r.target, 0) : null
            const actual = complete.length ? complete.reduce((s, r) => s + r.actual, 0) : null
            const score = achievement(target, actual, first.fields?.direction)
            return {
                unitId: first.fields?.business_unit, name: labels.get(first.fields?.business_unit) ?? "Not found", kpi: first,
                target, actual, variance: variance(target, actual), achievement: score, status: statusOf(score), currency: first.fields?.currency ?? null,
            }
        })
        .sort((a, b) => a.name.localeCompare(b.name))
}

/** One KPI over its periods, oldest first, with the change in actual from the period before */
export function kpiSeries(kpi, { targets, actuals, periods }) {
    let previous = null
    return openOfType(periods, kpi.fields?.frequency).map((p) => {
        const row = kpiPeriodRow(kpi, p.id, targets, actuals)
        const change = previous !== null && row.actual !== null ? row.actual - previous : null
        const changePercent = change !== null && previous > 0 ? (change / previous) * 100 : null
        if (row.actual !== null) previous = row.actual
        return { ...row, label: p.title, change, changePercent }
    })
}

const STATUS_RANK = new Map([["below_target", 0], ["at_risk", 1], ["on_track", 2], ["no_data", 3]])

/** The KPIs needing attention first (Overview): worst status, then lowest achievement */
export function priorityRows(rows, limit = 8) {
    return [...rows]
        .sort((a, b) => STATUS_RANK.get(a.status) - STATUS_RANK.get(b.status) || (a.achievement ?? Infinity) - (b.achievement ?? Infinity))
        .slice(0, limit)
}

/** A saved report's KPI rows: its period, then its business unit, categories and statuses */
export function reportRows(report, { kpis, targets, actuals, periods }) {
    const f = report.fields ?? {}
    const rows = kpiRows({ kpis, targets, actuals, periods, periodId: f.period ?? "" })
    const categories = new Set(f.categories ?? [])
    const statuses = new Set(f.kpi_statuses ?? [])
    return filterKpiRows(rows, { unit: f.business_unit ?? "" })
        .filter((r) => categories.size === 0 || categories.has(r.kpi.fields?.category))
        .filter((r) => statuses.size === 0 || statuses.has(r.status))
}

export { KPI_STATUSES }

/** Saved reports a KPI appears in: no unit or its unit, no categories or its category, a period of its frequency */
export function relatedReports(reports, kpi, periods) {
    const typeOf = new Map(periods.map((p) => [p.id, p.fields?.period_type]))
    return reports.filter((r) => {
        const f = r.fields ?? {}
        if (f.business_unit && f.business_unit !== kpi.fields?.business_unit) return false
        if (f.categories?.length && !f.categories.includes(kpi.fields?.category)) return false
        return typeOf.get(f.period) === kpi.fields?.frequency
    })
}

/** Adds `change`: percentage points of average achievement since the last period that had data */
export function withAchievementChange(trend) {
    let previous = null
    return trend.map((t) => {
        const change = previous !== null && t.achievement !== null ? t.achievement - previous : null
        if (t.achievement !== null) previous = t.achievement
        return { ...t, change }
    })
}
