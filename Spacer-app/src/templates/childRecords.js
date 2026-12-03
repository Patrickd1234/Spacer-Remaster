// A record's child records of several types come back from one query
// (fetchChildRecordsOfTypes in templatesData.js); this splits them by type.

/**
 * Rows grouped by record_type, one list per key in `typeKeys` (empty when
 * none), at most `limitPerType` each, in the order the query returned them.
 * @returns {Record<string, object[]>}
 */
export function groupChildRecords(rows, typeKeys, limitPerType) {
    const byType = Object.fromEntries(typeKeys.map((key) => [key, []]))
    for (const row of rows || []) {
        const list = byType[row.record_type]
        if (list && list.length < limitPerType) list.push(row)
    }
    return byType
}
