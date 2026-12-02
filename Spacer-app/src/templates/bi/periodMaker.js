// The "Make periods" shortcut: a year of months, quarters or the year itself,
// starting in the workspace's chosen month, ready to edit before saving.
// Reporting periods are otherwise typed in by hand (decided 2 Dec 2026).
// No imports from React or Supabase, so `npm test` can load it.

export const MAKE_TYPES = [
    { value: "month", label: "12 months", count: 12, months: 1 },
    { value: "quarter", label: "4 quarters", count: 4, months: 3 },
    { value: "year", label: "The year", count: 1, months: 12 },
]
const FIRST_YEAR = 2000
const LAST_DATE = "2099-12-31"

const pad = (n) => String(n).padStart(2, "0")
const isoDate = (year, month, day) => `${year}-${pad(month)}-${pad(day)}`
const daysIn = (year, month) => new Date(year, month, 0).getDate()
const monthName = (month) => new Date(2000, month - 1, 1).toLocaleDateString("en-GB", { month: "long" })

// Month n (0-based) after the start month of `year`, as { year, month 1-12 }
const monthAfter = (year, startMonth, n) => {
    const index = startMonth - 1 + n
    return { year: year + Math.floor(index / 12), month: (index % 12) + 1 }
}

/** "2026" for a calendar year, "FY 2026/27" for a financial year that starts later */
export function yearLabel(year, startMonth) {
    return startMonth === 1 ? String(year) : `FY ${year}/${pad((year + 1) % 100)}`
}

/** [{ name, period_type, start_date, end_date }] for one year; [] when the request doesn't make sense */
export function makePeriods({ type, year, startMonth }) {
    const kind = MAKE_TYPES.find((t) => t.value === type)
    if (!kind || !Number.isInteger(year) || !Number.isInteger(startMonth) || startMonth < 1 || startMonth > 12) return []
    const label = yearLabel(year, startMonth)
    const periods = Array.from({ length: kind.count }, (_, i) => {
        const first = monthAfter(year, startMonth, i * kind.months)
        const last = monthAfter(year, startMonth, i * kind.months + kind.months - 1)
        const name = type === "month" ? `${monthName(first.month)} ${first.year}` : type === "quarter" ? `Q${i + 1} ${label}` : label
        return {
            name,
            period_type: type,
            start_date: isoDate(first.year, first.month, 1),
            end_date: isoDate(last.year, last.month, daysIn(last.year, last.month)),
        }
    })
    const isInRange = year >= FIRST_YEAR && periods.every((p) => p.end_date <= LAST_DATE)
    return isInRange ? periods : []
}

/**
 * Which made periods can be added next to the workspace's own (open ones
 * only): a period overlapping one of the same type (the database refuses
 * that) or repeating a name is skipped, with the reason.
 */
export function planPeriods(made, existing) {
    const open = existing.filter((p) => !p.archived_at)
    const names = new Set(open.map((p) => p.title.trim().toLowerCase()))
    const toAdd = []
    const skipped = []
    for (const period of made) {
        const clash = open.find((p) => p.fields?.period_type === period.period_type
            && p.fields.start_date <= period.end_date && p.fields.end_date >= period.start_date)
        if (clash) skipped.push({ ...period, reason: `Overlaps ${clash.title}` })
        else if (names.has(period.name.toLowerCase())) skipped.push({ ...period, reason: "A period with this name exists" })
        else toAdd.push(period)
    }
    return { toAdd, skipped }
}
