// Dates people type: deadlines, due dates, sprints, time away, events. A date
// field updates as each part is typed, so typing a year gives 0002, 0020,
// 0202 and then 2026; fields that save as soon as they change must wait for
// a usable date, or "0002-11-27" gets saved (it did, on a department's part).
// The database refuses dates before 2000 (migration 20261130090000).
// No imports, so `npm test` can load it.

export const EARLIEST_DATE = "2000-01-01"
export const LATEST_DATE = "2099-12-31"
export const DATE_RANGE_MESSAGE = "Use a date between 2000 and 2099."

/** "YYYY-MM-DD" (or the date part of a longer value) for a real day from 2000 to 2099. */
export function isUsableDate(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value ?? ""))
    if (!match) return false
    const [year, month, day] = match.slice(1).map(Number)
    if (year < 2000 || year > 2099) return false
    const date = new Date(Date.UTC(year, month - 1, day))
    return date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

/** A message when a filled-in date is out of range or not a date; null when fine or empty. */
export function dateProblem(value) {
    if (value === null || value === undefined || value === "") return null
    return isUsableDate(value) ? null : DATE_RANGE_MESSAGE
}

/** The first problem among several dates, or null. */
export function datesProblem(...values) {
    for (const value of values) {
        const problem = dateProblem(value)
        if (problem) return problem
    }
    return null
}
