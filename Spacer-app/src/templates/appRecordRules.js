// Rules the app adds to a template's record types where the published
// definition has none (a published definition version can't change,
// template_versions_immutable). Words and checks before saving only: the
// database rules stay the definition's. Keyed by record type.
// No imports from React or Supabase, so `npm test` can load it.

// Test Case Management's lists: one category or module per name
const DUPLICATE_CHECKS = {
    category: { field: "name", mode: "block" },
    module: { field: "name", mode: "block" },
}

/**
 * The duplicate check for a record type: the definition's (a customer's email,
 * mode "warn": saving again goes ahead), else the app's (a category's name,
 * mode "block": another name is needed). Null when there's none.
 */
export function duplicateCheckOf(recordType) {
    return recordType?.duplicateCheck ?? DUPLICATE_CHECKS[recordType?.key] ?? null
}
