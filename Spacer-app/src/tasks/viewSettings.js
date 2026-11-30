// What a saved view stores (saved_views.settings, migration 20261127110000):
// the filters that are set, board or list, and the list's sort.

import { FILTER_KEYS, activeFilters, filtersFrom } from "./taskFilters.js"
import { parseSort } from "./taskSort.js"

export const VIEW_NAME_MAX = 60

// From the page's address (URLSearchParams)
export function settingsFromParams(params) {
    const settings = { filters: activeFilters(filtersFrom(params)) }
    if (params.get("view") === "list") settings.view = "list"
    const sort = params.get("sort")
    if (parseSort(sort)) settings.sort = sort
    return settings
}

// The address changes that apply a saved view: every filter, view and sort is
// set or cleared, so nothing from the previous view lingers
export function paramsFromSettings(settings) {
    const filters = filtersFrom(settings?.filters || {})
    const changes = Object.fromEntries(FILTER_KEYS.map((k) => [k, filters[k]]))
    changes.view = settings?.view === "list" ? "list" : ""
    changes.sort = parseSort(settings?.sort) ? settings.sort : ""
    return changes
}

// Whether the page currently shows exactly this view
export function isViewActive(settings, params) {
    const current = settingsFromParams(params)
    const saved = settingsFromParams(new URLSearchParams(
        Object.entries(paramsFromSettings(settings)).filter(([, v]) => v),
    ))
    return JSON.stringify(current) === JSON.stringify(saved)
}

// An error message for a new view's name, or null
export function viewNameError(name, existingViews = []) {
    const trimmed = String(name ?? "").trim()
    if (!trimmed) return "Give the view a name."
    if (trimmed.length > VIEW_NAME_MAX) return `Keep it to ${VIEW_NAME_MAX} characters.`
    if (existingViews.some((v) => v.name.trim().toLowerCase() === trimmed.toLowerCase())) return `You already have a view called "${trimmed}".`
    return null
}
