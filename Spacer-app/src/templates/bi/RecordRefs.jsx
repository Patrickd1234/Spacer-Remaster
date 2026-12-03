import { useContext, useEffect, useState } from "react"
import { fetchRecordRefs } from "./biData"
import { EMPTY_REFS, RecordRefsContext, referencedRecordTypes, refsValue } from "./recordRefsContext"

/** Loads the records the template's fields point at (periods, units, categories, modules) and the organization's team spaces */
export function RecordRefsProvider({ projectId, organizationId, definition, children }) {
    const recordTypes = referencedRecordTypes(definition)
    const typesKey = recordTypes.join(",")
    const isUsed = Boolean(definition?.recordTypes?.some((t) => t.fields.some((f) => f.type === "record" || f.type === "businessUnit")))
    const [reloadKey, setReloadKey] = useState(0)
    const [state, setState] = useState(EMPTY_REFS)
    useEffect(() => {
        if (!isUsed || !projectId) return undefined
        let active = true
        fetchRecordRefs(projectId, organizationId, typesKey ? typesKey.split(",") : []).then(({ data, error }) => { if (active) setState({ ...data, error, isLoaded: true }) })
        return () => { active = false }
    }, [isUsed, projectId, organizationId, typesKey, reloadKey])
    const value = refsValue({ ...state, projectId, definition }, () => setReloadKey((k) => k + 1), null)
    return <RecordRefsContext.Provider value={value}>{children}</RecordRefsContext.Provider>
}

/** Inside: period pickers offer only periods of this type (a KPI's reporting frequency) */
export function PeriodTypeScope({ periodType, children }) {
    const refs = useContext(RecordRefsContext)
    return <RecordRefsContext.Provider value={refsValue(refs, refs.reload, periodType)}>{children}</RecordRefsContext.Provider>
}
