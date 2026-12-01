import { useEffect, useState } from "react"
import { signedUrls } from "./campaignFilesData"

/** Signed links (Map of path -> url) for stored pictures; empty until they arrive */
export default function useSignedUrls(paths) {
    const key = [...new Set(paths.filter(Boolean))].sort().join("|")
    const [state, setState] = useState({ key: "", urls: new Map() })
    useEffect(() => {
        if (!key) return undefined
        let active = true
        signedUrls(key.split("|")).then((urls) => { if (active) setState({ key, urls }) })
        return () => { active = false }
    }, [key])
    return state.key === key ? state.urls : new Map()
}
