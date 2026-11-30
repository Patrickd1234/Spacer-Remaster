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
 */
export function Dialog({ title, description = null, onClose, footer = null, size = "md", initialFocusRef = null, isDismissable = true, children }) {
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
                <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4">
                    <div className="min-w-0">
                        <h2 id={titleId} className="text-title font-semibold text-white">{title}</h2>
                        {description && <p id={descriptionId} className="text-ui text-muted mt-1">{description}</p>}
                    </div>
                    {isDismissable && <IconButton icon="close" label="Close" size="sm" onClick={onClose} className="-mr-2 -mt-1" />}
                </div>
                <div className="px-6 pb-5 overflow-y-auto">{children}</div>
                {footer && <div className="flex flex-wrap items-center justify-end gap-2 px-6 py-4 border-t border-line">{footer}</div>}
            </div>
        </div>
    )
}
