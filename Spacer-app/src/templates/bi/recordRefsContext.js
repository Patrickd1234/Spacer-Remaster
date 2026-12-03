import { createContext, useContext } from "react"

// What "record" and "businessUnit" fields point at, for the workspace: its
// reporting periods and business units (BI), its categories and modules (QA),
// and the organization's team spaces. Inputs offer them as options; values
// read as their names.
const EMPTY = { periods: [], units: [], records: [], teamSpaces: [], error: null, isLoaded: false }
export const EMPTY_REFS = EMPTY

const byStartDesc = (a, b) => String(b.fields?.start_date ?? "").localeCompare(String(a.fields?.start_date ?? ""))
const byName = (a, b) => String(a.name ?? a.title).localeCompare(String(b.name ?? b.title))

/** The record types a definition's fields point at: record fields' recordType and business units' unitType */
export function referencedRecordTypes(definition) {
    const keys = new Set((definition?.recordTypes ?? []).map((t) => t.key))
    const named = (definition?.recordTypes ?? []).flatMap((t) => t.fields.flatMap((f) => {
        if (f.type === "record") return [f.recordType]
        if (f.type === "businessUnit") return [f.unitType]
        return []
    }))
    return [...new Set(named)].filter((key) => keys.has(key)).sort()
}

/**
 * The record type a record field can add a new record of right from the
 * picker (a test case's module or category): one whose only required field
 * is its name. Null for any other field (a period needs its dates).
 */
export function quickAddType(definition, field) {
    if (field?.type !== "record") return null
    const type = definition?.recordTypes?.find((t) => t.key === field.recordType)
    if (!type?.titleField) return null
    return type.fields.every((f) => !f.required || f.key === type.titleField) ? type : null
}

/**
 * The fields of a record added from a picker: its name, plus the Team Space
 * (business unit) fields it shares with the record being written (a module
 * added while writing a test case gets the test case's project).
 */
export function quickAddValues(type, name, sourceValues = {}) {
    const values = { [type.titleField]: name }
    for (const field of type.fields) {
        if (field.type === "businessUnit" && sourceValues?.[field.key]) values[field.key] = sourceValues[field.key]
    }
    return values
}

// state may carry projectId and definition (RecordRefsProvider), for quick adds
export function refsValue(state, reload, periodType) {
    const records = state.records ?? [...state.periods, ...state.units]
    const labels = new Map([
        ...state.teamSpaces.map((t) => [t.id, t.name]),
        ...records.map((r) => [r.id, r.title]),
    ])
    const openPeriods = state.periods.filter((p) => !p.archived_at && (!periodType || p.fields?.period_type === periodType)).sort(byStartDesc)
    const openOfType = (type) => records.filter((r) => r.record_type === type && !r.archived_at).sort(byName)
    return {
        ...state,
        labels,
        periodType,
        reload,
        openPeriods,
        openOfType,
        quickAddType: (field) => quickAddType(state.definition, field),
        /** [{ value, label, group }] for a field of type record or businessUnit */
        optionsFor(field) {
            if (field.type === "businessUnit") {
                return [
                    ...[...state.teamSpaces].sort(byName).map((t) => ({ value: t.id, label: t.name, group: "Team spaces" })),
                    ...openOfType(field.unitType).map((u) => ({ value: u.id, label: u.title, group: "Other business units" })),
                ]
            }
            if (field.recordType === "period") return openPeriods.map((p) => ({ value: p.id, label: p.title, group: null }))
            return openOfType(field.recordType).map((r) => ({ value: r.id, label: r.title, group: null }))
        },
    }
}

// Created after refsValue's helpers exist; outside a provider everything is empty
export const RecordRefsContext = createContext(refsValue(EMPTY, () => {}, null))

export const useRecordRefs = () => useContext(RecordRefsContext)
