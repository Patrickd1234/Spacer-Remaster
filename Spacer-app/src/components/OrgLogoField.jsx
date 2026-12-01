import { useEffect, useRef, useState } from "react"
import OrgMark from "./OrgMark"
import { Button } from "./ui"
import { fetchOrgLogo, saveOrgLogo, removeOrgLogo } from "../orgLogoData"
import { LOGO_ACCEPT } from "../orgLogo"

/**
 * Settings > General & Workspace: the organization's logo, shown in the
 * sidebar instead of its initial. Uploading or removing saves at once.
 * Only people who may rename the workspace (`canEdit`) get the buttons.
 * onNotice(message, type) reports the outcome ("error" or success).
 */
export default function OrgLogoField({ organizationId, organizationName, canEdit, onNotice }) {
    const [logo, setLogo] = useState({ organizationId: null, path: null, url: null, error: null, isUnavailable: false })
    const [busy, setBusy] = useState(null) // "upload" | "remove" | null
    const inputRef = useRef(null)

    useEffect(() => {
        if (!organizationId) return undefined
        let active = true
        fetchOrgLogo(organizationId).then(({ path, url, error, isUnavailable = false }) => {
            if (active) setLogo({ organizationId, path, url, error, isUnavailable })
        })
        return () => { active = false }
    }, [organizationId])

    const isLoaded = logo.organizationId === organizationId
    // Nothing to change until the logo loads (or when it couldn't)
    const canChange = isLoaded && !logo.error && !logo.isUnavailable
    const upload = async (file) => {
        if (!file || busy) return
        setBusy("upload")
        const result = await saveOrgLogo(organizationId, file, logo.path)
        setBusy(null)
        if (result.error) return onNotice(result.error, "error")
        setLogo({ organizationId, path: result.path, url: result.url, error: null, isUnavailable: false })
        onNotice("Logo saved. It shows at the top of the sidebar.")
    }
    const remove = async () => {
        if (busy) return
        setBusy("remove")
        const { error } = await removeOrgLogo(organizationId, logo.path)
        setBusy(null)
        if (error) return onNotice(error, "error")
        setLogo({ organizationId, path: null, url: null, error: null, isUnavailable: false })
        onNotice("Logo removed. The sidebar shows the initial again.")
    }

    return (
        <div>
            <p className="block text-xs font-medium text-soft mb-2">Workspace Logo</p>
            <div className="flex items-center gap-4">
                <OrgMark name={organizationName} logoUrl={logo.url} size="lg" />
                <div className="space-y-2 min-w-0">
                    {canEdit ? (
                        <div className="flex flex-wrap items-center gap-2">
                            <Button size="sm" icon="upload" isLoading={busy === "upload"} disabled={!canChange || Boolean(busy)} onClick={() => inputRef.current?.click()}>
                                {logo.path ? "Change logo" : "Upload logo"}
                            </Button>
                            {logo.path && (
                                <Button size="sm" variant="ghost" icon="delete" isLoading={busy === "remove"} disabled={Boolean(busy)} onClick={remove}>
                                    Remove
                                </Button>
                            )}
                            <input
                                ref={inputRef}
                                type="file"
                                accept={LOGO_ACCEPT}
                                className="hidden"
                                aria-label="Choose a logo image"
                                onChange={(e) => {
                                    upload(e.target.files?.[0])
                                    e.target.value = ""
                                }}
                            />
                        </div>
                    ) : (
                        <p className="text-muted text-xs">Only organization admins can change the logo.</p>
                    )}
                    <p className="text-muted text-xs">PNG, JPG, WebP or GIF, up to 2 MB. A square image or one with some space around it fits best.</p>
                    {isLoaded && logo.error && <p role="alert" className="text-danger text-xs">{logo.error}</p>}
                    {isLoaded && logo.isUnavailable && <p className="text-warning text-xs">Logos need a database update first (migration 20261201140000_organization_logo).</p>}
                </div>
            </div>
        </div>
    )
}
