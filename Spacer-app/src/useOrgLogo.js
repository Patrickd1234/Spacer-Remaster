import { useCallback, useEffect, useRef, useState } from "react"
import { fetchOrgLogo, signLogo } from "./orgLogoData"
import { ORG_LOGO_CHANGED_EVENT } from "./appEvents"

const RETRY_GAP_MS = 60 * 1000

/**
 * The organization's logo link for the sidebar: loaded once, updated when
 * Settings changes it (ORG_LOGO_CHANGED_EVENT), and signed again when the
 * short-lived link stops working (pass `onError` to the <img>).
 * Returns { url, onError }; url is null when there's no logo.
 */
export default function useOrgLogo(organizationId) {
    const [logo, setLogo] = useState({ organizationId: null, path: null, url: null })
    // When the link was last signed again after an error (links last an hour)
    const lastRetryAt = useRef(0)

    useEffect(() => {
        if (!organizationId) return undefined
        let active = true
        // Only the newest answer counts (a change can land while the first load is out)
        let latest = 0
        const show = async (load) => {
            const ticket = ++latest
            const next = await load()
            if (!active || ticket !== latest) return
            lastRetryAt.current = 0
            setLogo({ organizationId, path: next.path, url: next.url })
        }
        show(() => fetchOrgLogo(organizationId))
        const onChange = (e) => {
            if (String(e.detail?.organizationId) !== String(organizationId)) return
            const path = e.detail.path ?? null
            show(async () => ({ path, url: await signLogo(path) }))
        }
        window.addEventListener(ORG_LOGO_CHANGED_EVENT, onChange)
        return () => {
            active = false
            window.removeEventListener(ORG_LOGO_CHANGED_EVENT, onChange)
        }
    }, [organizationId])

    // An expired link: sign it again; if that just happened, the file itself
    // is broken, so fall back to the initial
    const onError = useCallback(async () => {
        const now = Date.now()
        if (!logo.path || now - lastRetryAt.current < RETRY_GAP_MS) {
            setLogo((current) => ({ ...current, url: null }))
            return
        }
        lastRetryAt.current = now
        const url = await signLogo(logo.path)
        setLogo((current) => (current.path === logo.path ? { ...current, url } : current))
    }, [logo.path])

    const isCurrent = logo.organizationId === organizationId
    return { url: isCurrent ? logo.url : null, onError }
}
