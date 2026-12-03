// Which form fields show an ⓘ, and the help topic it opens (help/helpTopics.js).
// Kept in the app, not the template definition: a published definition
// version can't change (template_versions_immutable), and these are words,
// not rules. Keyed by record type, then field.
const FIELD_HELP = {
    testcase: {
        module: "qa-modules-categories",
        category: "qa-modules-categories",
        priority: "qa-priority",
        requirement_ref: "qa-traceability",
        steps: "qa-steps",
        scenario_type: "qa-scenario-types",
        techniques: "qa-techniques",
        test_type: "qa-test-types",
        test_level: "qa-test-types",
        status: "qa-status",
    },
}

/** Every record type and field with a help topic: [[recordTypeKey, fieldKey, topicId]] */
export const FIELD_HELP_ENTRIES = Object.entries(FIELD_HELP).flatMap(([type, fields]) =>
    Object.entries(fields).map(([field, topic]) => [type, field, topic]))

/** The help topic id for a field of a record type, or null */
export function fieldHelp(recordType, field) {
    return FIELD_HELP[recordType?.key]?.[field?.key] ?? null
}
