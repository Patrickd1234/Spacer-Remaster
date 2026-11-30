import { useEffect, useState } from "react"
import { fetchWorkspaceDefinition } from "./templatesData"

/**
 * The template definition a project was made from.
 * status: "loading", then "none" (an ordinary project), "ready" or "error".
 */
export default function useWorkspaceDefinition(projectId) {
    const [state, setState] = useState({ projectId: null, status: "loading", definition: null, error: null })
    useEffect(() => {
        if (!projectId) return undefined
        let active = true
        fetchWorkspaceDefinition(projectId).then(({ data, error }) => {
            if (!active) return
            if (error) setState({ projectId, status: "error", definition: null, error })
            else setState({ projectId, status: data ? "ready" : "none", definition: data, error: null })
        })
        return () => { active = false }
    }, [projectId])
    // A different project is loading until its own answer arrives
    return state.projectId === projectId ? state : { status: "loading", definition: null, error: null }
}
