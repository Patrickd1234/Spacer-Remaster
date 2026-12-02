import { useEffect, useState } from "react"
import { fetchKpiData } from "./biData"

const EMPTY = { kpis: [], targets: [], actuals: [], isCapped: false }

/** The workspace's open KPIs with their targets and actuals; reload() after a change */
// refreshToken: changes when the person comes back from a record page, so the tab shows what they just added
export default function useKpiData(projectId, refreshToken = "") {
    const [reloadKey, setReloadKey] = useState(0)
    const requestKey = `${projectId}|${reloadKey}|${refreshToken}`
    const [state, setState] = useState({ key: null, data: EMPTY, error: null })
    useEffect(() => {
        let active = true
        fetchKpiData(projectId).then(({ data, error }) => { if (active) setState({ key: `${projectId}|${reloadKey}|${refreshToken}`, data, error }) })
        return () => { active = false }
    }, [projectId, reloadKey, refreshToken])
    return {
        ...state.data,
        error: state.error,
        // Loading until the answer for this request arrives; the old rows stay shown meanwhile
        isLoading: state.key !== requestKey,
        hasLoaded: state.key !== null,
        reload: () => setReloadKey((k) => k + 1),
    }
}
