// Campaign numbers, with the formulas agreed on 1 Dec 2026 (docs/TEMPLATES.md,
// and the definition's `metrics`): conversion rate = conversions ÷ clicks;
// cost per lead = spent ÷ leads; ROI = (revenue recorded − spent) ÷ spent;
// spend rate = spent ÷ budget. Each is null ("N/A") when its denominator is
// zero or missing, never 0. Money is never added up across currencies.
// No imports from React or Supabase, so `npm test` can load it.

export const PERFORMANCE_METRICS = ["impressions", "reach", "clicks", "leads", "conversions", "revenue"]

const numberOf = (value) => {
    const n = Number(value)
    return value === null || value === undefined || value === "" || !Number.isFinite(n) ? null : n
}
const ratio = (top, bottom) => (top === null || !bottom ? null : (top / bottom) * 100)

/** Budget against spend: { budget, spent, remaining, spendRate (null without a budget), isOverspent } */
export function budgetSummary(budget, expenses) {
    const total = numberOf(budget) ?? 0
    const spent = expenses.reduce((sum, e) => sum + (numberOf(e.fields?.amount) ?? 0), 0)
    return { budget: total, spent, remaining: total - spent, spendRate: ratio(spent, total), isOverspent: spent > total }
}

/** Spend per expense category in the definition's order, with each one's share of the spend */
export function spendByCategory(expenseType, expenses) {
    const field = expenseType.fields.find((f) => f.key === "category")
    const spent = expenses.reduce((sum, e) => sum + (numberOf(e.fields?.amount) ?? 0), 0)
    return field.options.map((option) => {
        const amount = expenses.filter((e) => e.fields?.category === option.value).reduce((sum, e) => sum + (numberOf(e.fields.amount) ?? 0), 0)
        return { value: option.value, label: option.label, tone: option.tone ?? null, amount, share: spent ? (amount / spent) * 100 : 0 }
    })
}

/** Each metric summed over the records; null for a metric nobody recorded */
export function performanceTotals(records) {
    return Object.fromEntries(PERFORMANCE_METRICS.map((metric) => {
        const values = records.map((r) => numberOf(r.fields?.[metric])).filter((v) => v !== null)
        return [metric, values.length ? values.reduce((a, b) => a + b, 0) : null]
    }))
}

export const conversionRate = (totals) => ratio(totals.conversions ?? null, totals.clicks)
export const costPerLead = (spent, totals) => (totals.leads ? spent / totals.leads : null)
export const roi = (spent, totals) => (totals.revenue === null || totals.revenue === undefined ? null : ratio(totals.revenue - spent, spent))

/** Per day, each metric summed across channels, oldest first (the trend chart) */
export function performanceByDate(records) {
    const days = new Map()
    for (const record of records) {
        const date = record.fields?.reporting_date ?? record.title
        const day = days.get(date) ?? Object.fromEntries([["date", date], ...PERFORMANCE_METRICS.map((m) => [m, 0])])
        for (const metric of PERFORMANCE_METRICS) day[metric] += numberOf(record.fields?.[metric]) ?? 0
        days.set(date, day)
    }
    return [...days.values()].sort((a, b) => a.date.localeCompare(b.date))
}

/** Budget and spend per currency, in the order the currencies first appear */
export function totalsByCurrency(rows) {
    const totals = new Map()
    for (const row of rows) {
        const current = totals.get(row.currency) ?? { currency: row.currency, budget: 0, spent: 0 }
        totals.set(row.currency, { ...current, budget: current.budget + row.budget, spent: current.spent + row.spent })
    }
    return [...totals.values()]
}

export function formatMoney(value, currency) {
    if (value === null || value === undefined) return "N/A"
    try {
        return new Intl.NumberFormat("en", { style: "currency", currency, currencyDisplay: "code", maximumFractionDigits: 0 }).format(value)
    } catch {
        return `${currency} ${Math.round(value).toLocaleString("en")}`
    }
}

export function formatPercent(value) {
    if (value === null || value === undefined) return "N/A"
    return Number.isInteger(value) ? `${value}%` : `${value.toFixed(1)}%`
}

export const formatCount = (value) => (value === null || value === undefined ? "—" : Number(value).toLocaleString("en"))

const childrenOf = (rows, type, parentId) => rows.filter((r) => r.record_type === type && r.parent_record_id === parentId)

/** Per campaign: its budget against its own expenses, in its own currency */
export function campaignBudgetRows(rows) {
    return rows.filter((r) => r.record_type === "campaign").map((campaign) => {
        const summary = budgetSummary(campaign.fields?.total_budget, childrenOf(rows, "expense", campaign.id))
        return { campaign, currency: campaign.fields?.currency ?? "", ...summary }
    })
}

/** Per campaign: its performance totals and the agreed rates */
export function campaignPerformanceRows(rows) {
    return rows.filter((r) => r.record_type === "campaign").map((campaign) => {
        const totals = performanceTotals(childrenOf(rows, "performance", campaign.id))
        const { spent } = budgetSummary(campaign.fields?.total_budget, childrenOf(rows, "expense", campaign.id))
        return {
            campaign,
            currency: campaign.fields?.currency ?? "",
            totals,
            spent,
            conversionRate: conversionRate(totals),
            costPerLead: costPerLead(spent, totals),
            roi: roi(spent, totals),
        }
    })
}

const DAY_MS = 24 * 60 * 60 * 1000
const localDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())

/**
 * The landing page's stat cards (a records tab's `stats`): each counts the
 * open records of the type, optionally only some statuses, optionally only
 * those starting within N days from today.
 */
export function recordStats(stats, typeKey, rows, now = new Date()) {
    const ofType = rows.filter((r) => r.record_type === typeKey)
    const today = localDay(now)
    return stats.map((stat) => {
        const count = ofType.filter((r) => {
            if (stat.status && !stat.status.includes(r.status)) return false
            if (!stat.startsWithinDays) return true
            const start = r.fields?.[stat.startField]
            if (!start) return false
            const [y, m, d] = String(start).split("-").map(Number)
            const days = Math.round((new Date(y, m - 1, d) - today) / DAY_MS)
            return days >= 0 && days <= stat.startsWithinDays
        }).length
        return { ...stat, count }
    })
}
