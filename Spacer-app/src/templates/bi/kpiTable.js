// The KPI register's rows (KPI Management) and how KPI numbers read. No
// imports from React or Supabase, so `npm test` can load it.
import { kpiHistory, kpiPeriodRow, KPI_STATUSES } from "./kpiMetrics.js"

const EMPTY = "—"
const MINUS = "−"
const numberText = (n) => Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 2 })

/** A value in the KPI's unit: "NGN 92,000", "41.5%", "1,200 customers" */
export function formatKpiValue(kpi, value) {
    if (value === null || value === undefined) return EMPTY
    const sign = value < 0 ? MINUS : ""
    return `${sign}${unitText(kpi, numberText(value))}`
}

function unitText(kpi, text) {
    const fields = kpi?.fields ?? {}
    if (fields.measure === "currency") return `${fields.currency ?? ""} ${text}`.trim()
    if (fields.measure === "percent") return `${text}%`
    return fields.unit_label ? `${text} ${fields.unit_label}` : text
}

/** A variance with its sign: "+5", "−NGN 8,000" */
export function formatVariance(kpi, value) {
    if (value === null || value === undefined) return EMPTY
    return `${value < 0 ? MINUS : "+"}${unitText(kpi, numberText(value))}`
}

/** A short value for chart axes: "NGN 30M", "1.2K customers" */
export function formatCompact(kpi, value) {
    if (value === null || value === undefined) return EMPTY
    const text = Math.abs(value).toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 1 })
    return `${value < 0 ? MINUS : ""}${unitText(kpi, text)}`
}

export function formatPercent(value) {
    if (value === null || value === undefined) return "N/A"
    return `${Math.round(value * 10) / 10}%`
}

/**
 * One row per open KPI: { kpi, period, ...kpiPeriodRow }. With periodId, the
 * KPIs reported in that kind of period, for that period; without, each KPI's
 * newest period with a target or an actual (period null when it has none).
 */
export function kpiRows({ kpis, targets, actuals, periods, periodId }) {
    if (periodId) {
        const chosen = periods.find((p) => p.id === periodId)
        if (!chosen) return []
        return kpis
            .filter((k) => k.fields?.frequency === chosen.fields?.period_type)
            .map((k) => ({ kpi: k, period: chosen, ...kpiPeriodRow(k, chosen.id, targets, actuals) }))
    }
    const byId = new Map(periods.map((p) => [p.id, p]))
    return kpis.map((k) => {
        const newest = kpiHistory(k, periods, targets, actuals)[0]
        return newest
            ? { kpi: k, period: byId.get(newest.periodId), ...newest }
            : { kpi: k, period: null, ...kpiPeriodRow(k, null, [], []) }
    })
}

/** filters: { search, unit, category, status, owner } (empty = all) */
export function filterKpiRows(rows, filters) {
    const search = (filters.search ?? "").trim().toLowerCase()
    return rows.filter(({ kpi, status }) => {
        if (search && ![kpi.title, kpi.record_key, kpi.fields?.description].some((t) => String(t ?? "").toLowerCase().includes(search))) return false
        if (filters.unit && kpi.fields?.business_unit !== filters.unit) return false
        if (filters.category && kpi.fields?.category !== filters.category) return false
        if (filters.owner && kpi.owner_id !== filters.owner) return false
        return !filters.status || status === filters.status
    })
}

const STATUS_ORDER = new Map(KPI_STATUSES.map((s, i) => [s.value, i]))
const SORT_VALUE = {
    name: (r) => r.kpi.title.toLowerCase(),
    category: (r) => r.kpi.fields?.category ?? null,
    period: (r) => r.period?.fields?.start_date ?? null,
    target: (r) => r.target,
    actual: (r) => r.actual,
    variance: (r) => r.variance,
    achievement: (r) => r.achievement,
    status: (r) => (r.status === "no_data" ? null : STATUS_ORDER.get(r.status)),
    updated: (r) => r.updatedAt,
}

/** Sorted by one column; rows without a value (no data) go last either way */
export function sortKpiRows(rows, sort) {
    const valueOf = SORT_VALUE[sort?.key]
    if (!valueOf) return rows
    const direction = sort.ascending ? 1 : -1
    return [...rows].sort((a, b) => {
        const x = valueOf(a)
        const y = valueOf(b)
        if (x === null || x === undefined) return y === null || y === undefined ? 0 : 1
        if (y === null || y === undefined) return -1
        return (x < y ? -1 : x > y ? 1 : 0) * direction
    })
}
