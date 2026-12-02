import { useContext, useEffect, useState } from "react"
import { fetchRecordRefs } from "./biData"
import { EMPTY_REFS, RecordRefsContext, refsValue } from "./recordRefsContext"

/** Loads the workspace's periods and units and the organization's team spaces when the template uses them */
export function RecordRefsProvider({ projectId, organizationId, definition, children }) {
    const isUsed = Boolean(definition?.recordTypes?.some((t) => t.fields.some((f) => f.type === "record" || f.type === "businessUnit")))
    const [reloadKey, setReloadKey] = useState(0)
    const [state, setState] = useState(EMPTY_REFS)
    useEffect(() => {
        if (!isUsed || !projectId) return undefined
        let active = true
        fetchRecordRefs(projectId, organizationId).then(({ data, error }) => { if (active) setState({ ...data, error, isLoaded: true }) })
        return () => { active = false }
    }, [isUsed, projectId, organizationId, reloadKey])
    const value = refsValue(state, () => setReloadKey((k) => k + 1), null)
    return <RecordRefsContext.Provider value={value}>{children}</RecordRefsContext.Provider>
}

/** Inside: period pickers offer only periods of this type (a KPI's reporting frequency) */
export function PeriodTypeScope({ periodType, children }) {
    const refs = useContext(RecordRefsContext)
    return <RecordRefsContext.Provider value={refsValue(refs, refs.reload, periodType)}>{children}</RecordRefsContext.Provider>
}

