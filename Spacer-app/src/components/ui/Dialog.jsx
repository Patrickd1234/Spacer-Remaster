import { useEffect, useId, useRef } from "react"
import { IconButton } from "./Button"
import { trappedFocusIndex } from "./uiClasses"

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
const SIZES = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl" }

/**
 * A centred dialog. Escape, the close button or a click on the backdrop call
 * onClose. Focus moves into it when it opens, stays inside while it's open
 * and goes back to where it was when it closes. `footer` holds the buttons
 * (right-aligned); `initialFocusRef` picks the first focused element.
 * `isCentered`: title, text and buttons centred, no line above the buttons
 * (a confirmation, e.g. deleting a project). `icon`: a large round icon
 * above the title, in `iconTone` ("danger" or "accent").
 */
const ICON_TONES = {
    danger: "bg-danger/10 border-danger/20 text-danger",
    accent: "bg-accent/10 border-accent/20 text-accent-ink",
}

export function Dialog({ title, description = null, onClose, footer = null, size = "md", initialFocusRef = null, isDismissable = true, isCentered = false, icon = null, iconTone = "danger", children }) {
    const panelRef = useRef(null)
    const titleId = useId()
    const descriptionId = useId()
    // Latest onClose and isDismissable, read by the key handler, so the focus
    // effect below runs only when the dialog opens and closes
    const latest = useRef({ onClose, isDismissable })
    useEffect(() => { latest.current = { onClose, isDismissable } }, [onClose, isDismissable])

    useEffect(() => {
        const returnTo = document.activeElement
        const panel = panelRef.current
        // An autoFocus field inside wins; otherwise the chosen or first focusable element
        if (!panel?.contains(document.activeElement)) {
            const first = initialFocusRef?.current || panel?.querySelector(FOCUSABLE) || panel
            first?.focus()
        }

        const onKey = (e) => {
            if (e.key === "Escape" && latest.current.isDismissable) {
                latest.current.onClose()
                return
            }
            if (e.key !== "Tab" || !panel) return
            const focusable = [...panel.querySelectorAll(FOCUSABLE)]
            // Nothing to tab to (e.g. every button disabled while it saves): stay on the dialog
            if (!focusable.length) {
                e.preventDefault()
                panel.focus()
                return
            }
            const target = trappedFocusIndex(focusable.indexOf(document.activeElement), focusable.length, e.shiftKey)
            if (target === null) return
            e.preventDefault()
            focusable[target].focus()
        }
        document.addEventListener("keydown", onKey)
        return () => {
            document.removeEventListener("keydown", onKey)
            if (returnTo instanceof HTMLElement && document.contains(returnTo)) returnTo.focus()
        }
    }, [initialFocusRef])

    return (
        <div
            className="fixed inset-0 z-[150] bg-black/60 flex items-center justify-center p-4 motion-safe:animate-fade-in"
            onMouseDown={(e) => { if (isDismissable && e.target === e.currentTarget) onClose() }}
        >
            <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={description ? descriptionId : undefined}
                tabIndex={-1}
                className={`w-full ${SIZES[size] || SIZES.md} max-h-[90vh] flex flex-col rounded-2xl border border-line bg-panel shadow-2xl outline-none motion-safe:animate-rise-in`}
            >
                <div className={isCentered ? "relative px-6 pt-6 pb-3 text-center" : "flex items-start justify-between gap-4 px-6 pt-5 pb-4"}>
                    <div className="min-w-0">
                        {icon && (
                            <div className={`flex items-center justify-center w-14 h-14 rounded-full border mb-4 ${isCentered ? "mx-auto" : ""} ${ICON_TONES[iconTone] || ICON_TONES.danger}`}>
                                <span className="material-symbols-outlined text-[32px]" aria-hidden="true">{icon}</span>
                            </div>
                        )}
                        <h2 id={titleId} className="text-title font-semibold text-white">{title}</h2>
                        {description && <p id={descriptionId} className="text-ui text-muted mt-1">{description}</p>}
                    </div>
                    {isDismissable && <IconButton icon="close" label="Close" size="sm" onClick={onClose} className={isCentered ? "absolute right-3 top-3" : "-mr-2 -mt-1"} />}
                </div>
                <div className={`px-6 pb-5 overflow-y-auto ${isCentered ? "text-center" : ""}`}>{children}</div>
                {footer && (
                    <div className={isCentered ? "flex items-center gap-3 px-6 pb-6" : "flex flex-wrap items-center justify-end gap-2 px-6 py-4 border-t border-line"}>{footer}</div>
                )}
            </div>
        </div>
    )
}
