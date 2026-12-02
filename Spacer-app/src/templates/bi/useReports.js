import { useEffect, useState } from "react"
import { fetchReports } from "./biData"

/** The workspace's open saved reports; reload() after a change */
// refreshToken: changes when the person comes back from a record page, so the tab shows what they just added
export default function useReports(projectId, refreshToken = "") {
    const [reloadKey, setReloadKey] = useState(0)
    const requestKey = `${projectId}|${reloadKey}|${refreshToken}`
    const [state, setState] = useState({ key: null, rows: [], error: null })
    useEffect(() => {
        let active = true
        fetchReports(projectId).then(({ data, error }) => { if (active) setState({ key: `${projectId}|${reloadKey}|${refreshToken}`, rows: data, error }) })
        return () => { active = false }
    }, [projectId, reloadKey, refreshToken])
    return { rows: state.rows, error: state.error, isLoading: state.key !== requestKey, reload: () => setReloadKey((k) => k + 1) }
}
