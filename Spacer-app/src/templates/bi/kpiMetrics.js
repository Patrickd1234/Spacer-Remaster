// KPI numbers, with the rules agreed on 2 Dec 2026 (docs/TEMPLATES.md section
// 1, and the definition's `metrics`): variance = actual − target; achievement
// = actual ÷ target (higher is better) or target ÷ actual (lower is better);
// On Track / At Risk / Below Target from the KPI's thresholds (95% and 85%
// unless it sets its own). The newest actual for a KPI and period counts.
// Nothing is stored. No imports from React or Supabase, so `npm test` can load it.

export const DEFAULT_THRESHOLDS = { onTrack: 95, atRisk: 85 }
export const KPI_STATUSES = [
    { value: "on_track", label: "On Track", tone: "green" },
    { value: "at_risk", label: "At Risk", tone: "amber" },
    { value: "below_target", label: "Below Target", tone: "red" },
    { value: "no_data", label: "No data", tone: "muted" },
]

export const numberOf = (value) => {
    if (value === null || value === undefined || value === "") return null
    const n = Number(value)
    return Number.isFinite(n) ? n : null
}

export function variance(target, actual) {
    const t = numberOf(target)
    const a = numberOf(actual)
    return t === null || a === null ? null : a - t
}

/**
 * Achievement in %, null ("N/A") when a value is missing or the divisor is 0.
 * Positive targets: actual ÷ target, or target ÷ actual when lower is better
 * (agreed 2 Dec 2026). A negative target (a loss to stay within) is measured
 * from the target instead, since a ratio of negatives reads backwards:
 * 100% ± (actual − target) ÷ |target|, so −300 against −500 is 140%.
 */
export function achievement(target, actual, direction) {
    const t = numberOf(target)
    const a = numberOf(actual)
    if (t === null || a === null || t === 0) return null
    const isLowerBetter = direction === "lower"
    if (t < 0) {
        const share = ((a - t) / Math.abs(t)) * 100
        return isLowerBetter ? 100 - share : 100 + share
    }
    if (isLowerBetter) return a > 0 ? (t / a) * 100 : null
    return (a / t) * 100
}

/** Whether a variance is in the good direction; null without one */
export function isGood(varianceValue, direction) {
    if (varianceValue === null || varianceValue === undefined) return null
    return direction === "lower" ? varianceValue <= 0 : varianceValue >= 0
}

export function thresholdsOf(kpi) {
    return {
        onTrack: numberOf(kpi?.fields?.on_track_at) ?? DEFAULT_THRESHOLDS.onTrack,
        atRisk: numberOf(kpi?.fields?.at_risk_at) ?? DEFAULT_THRESHOLDS.atRisk,
    }
}

export function statusOf(achievementValue, thresholds = DEFAULT_THRESHOLDS) {
    if (achievementValue === null || achievementValue === undefined) return "no_data"
    if (achievementValue >= thresholds.onTrack) return "on_track"
    if (achievementValue >= thresholds.atRisk) return "at_risk"
    return "below_target"
}

export const statusMeta = (status) => KPI_STATUSES.find((s) => s.value === status) ?? KPI_STATUSES[3]

// A target's or actual's period is its title (the definition's titleField)
const periodIdOf = (row) => row.fields?.period ?? row.title

/** The open target of a KPI for a period, or null */
export function targetFor(targets, kpiId, periodId) {
    return targets.find((t) => t.parent_record_id === kpiId && periodIdOf(t) === periodId && !t.archived_at) ?? null
}

/** The newest actual of a KPI for a period (the one that counts), or null */
export function latestActual(actuals, kpiId, periodId) {
    let latest = null
    for (const row of actuals) {
        if (row.parent_record_id !== kpiId || periodIdOf(row) !== periodId) continue
        if (!latest || String(row.created_at) > String(latest.created_at)) latest = row
    }
    return latest
}

/** One KPI in one period: { periodId, target, actual, variance, achievement, status, isGood, updatedBy, updatedAt, note } */
export function kpiPeriodRow(kpi, periodId, targets, actuals) {
    const targetRow = targetFor(targets, kpi.id, periodId)
    const actualRow = latestActual(actuals, kpi.id, periodId)
    const target = numberOf(targetRow?.fields?.target_value)
    const actual = numberOf(actualRow?.fields?.actual_value)
    const direction = kpi.fields?.direction ?? "higher"
    const diff = variance(target, actual)
    const score = achievement(target, actual, direction)
    return {
        periodId,
        target,
        actual,
        variance: diff,
        achievement: score,
        status: statusOf(score, thresholdsOf(kpi)),
        isGood: isGood(diff, direction),
        updatedBy: actualRow?.created_by ?? null,
        updatedAt: actualRow?.created_at ?? null,
        updateDate: actualRow?.fields?.update_date ?? null,
        note: actualRow?.fields?.note ?? null,
    }
}

const startOf = (period) => period.fields?.start_date ?? ""

/** A KPI's rows for every period it has a target or an actual in, newest period first */
export function kpiHistory(kpi, periods, targets, actuals) {
    const used = new Set([
        ...targets.filter((t) => t.parent_record_id === kpi.id && !t.archived_at).map(periodIdOf),
        ...actuals.filter((a) => a.parent_record_id === kpi.id).map(periodIdOf),
    ])
    return periods
        .filter((p) => used.has(p.id))
        .sort((a, b) => startOf(b).localeCompare(startOf(a)))
        .map((p) => ({ ...kpiPeriodRow(kpi, p.id, targets, actuals), periodName: p.title }))
}

/** Average achievement over the rows that have one, and how many rows are in each status */
export function summarize(rows) {
    const counts = Object.fromEntries(KPI_STATUSES.map((s) => [s.value, 0]))
    for (const row of rows) counts[row.status] = (counts[row.status] ?? 0) + 1
    const scored = rows.map((r) => r.achievement).filter((a) => a !== null && a !== undefined)
    return {
        achievement: scored.length ? scored.reduce((sum, a) => sum + a, 0) / scored.length : null,
        counts,
        total: rows.length,
    }
}
