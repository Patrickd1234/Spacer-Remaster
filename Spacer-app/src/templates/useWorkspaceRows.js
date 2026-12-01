import { useEffect, useState } from "react"
import { fetchWorkspaceSummary, SUMMARY_LIMIT } from "./templatesData"

// Every open record of the workspace, for the Overview and Reports tabs
export default function useWorkspaceRows(projectId) {
    const [reloadKey, setReloadKey] = useState(0)
    const requestKey = `${projectId}|${reloadKey}`
    const [state, setState] = useState({ key: null, rows: [], error: null })
    useEffect(() => {
        let active = true
        fetchWorkspaceSummary(projectId).then(({ data, error }) => { if (active) setState({ key: `${projectId}|${reloadKey}`, rows: data, error }) })
        return () => { active = false }
    }, [projectId, reloadKey])
    // Loading until the answer for this request arrives
    return {
        isLoading: state.key !== requestKey,
        rows: state.rows,
        error: state.error,
        // Counts then cover only the newest records; say so rather than show a wrong total
        isCapped: state.rows.length >= SUMMARY_LIMIT,
        reload: () => setReloadKey((k) => k + 1),
    }
}
