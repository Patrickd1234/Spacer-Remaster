import { createContext, useContext } from "react"

// What "record" and "businessUnit" fields point at, for the workspace: its
// reporting periods and business units, and the organization's team spaces.
// Inputs offer them as options; values read as their names.
const EMPTY = { periods: [], units: [], teamSpaces: [], error: null, isLoaded: false }
export const EMPTY_REFS = EMPTY

const byStartDesc = (a, b) => String(b.fields?.start_date ?? "").localeCompare(String(a.fields?.start_date ?? ""))
const byName = (a, b) => String(a.name ?? a.title).localeCompare(String(b.name ?? b.title))

export function refsValue(state, reload, periodType) {
    const labels = new Map([
        ...state.teamSpaces.map((t) => [t.id, t.name]),
        ...state.units.map((u) => [u.id, u.title]),
        ...state.periods.map((p) => [p.id, p.title]),
    ])
    const openPeriods = state.periods.filter((p) => !p.archived_at && (!periodType || p.fields?.period_type === periodType)).sort(byStartDesc)
    const openUnits = state.units.filter((u) => !u.archived_at).sort(byName)
    return {
        ...state,
        labels,
        periodType,
        reload,
        openPeriods,
        /** [{ value, label, group }] for a field of type record or businessUnit */
        optionsFor(field) {
            if (field.type === "businessUnit") {
                return [
                    ...[...state.teamSpaces].sort(byName).map((t) => ({ value: t.id, label: t.name, group: "Team spaces" })),
                    ...openUnits.map((u) => ({ value: u.id, label: u.title, group: "Other business units" })),
                ]
            }
            if (field.recordType === "period") return openPeriods.map((p) => ({ value: p.id, label: p.title, group: null }))
            return []
        },
    }
}

// Created after refsValue's helpers exist; outside a provider everything is empty
export const RecordRefsContext = createContext(refsValue(EMPTY, () => {}, null))

export const useRecordRefs = () => useContext(RecordRefsContext)
