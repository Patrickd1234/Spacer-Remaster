import { useEffect, useId, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Link } from "react-router-dom"
import { helpHref, helpTopic } from "../../help/helpTopics"

const POPOVER_WIDTH = 288
const EDGE = 8 // keep this far from the window's edges
const GAP = 6 // between the ⓘ and the popover
const ROOM_BELOW = 240 // about the tallest popover; with less room it opens above
const OPEN_DELAY = 150
const CLOSE_DELAY = 200

// Where the popover goes: under the ⓘ (or over it near the bottom of the
// window), centred on it but never past the window's edges. Fixed, so a
// table's scroll box can't clip it.
function placeNear(button) {
    const rect = button.getBoundingClientRect()
    const width = Math.min(POPOVER_WIDTH, window.innerWidth - EDGE * 2)
    const left = Math.min(Math.max(rect.left + rect.width / 2 - width / 2, EDGE), window.innerWidth - width - EDGE)
    const roomBelow = window.innerHeight - rect.bottom
    const isBelow = roomBelow >= ROOM_BELOW || roomBelow >= rect.top
    return isBelow ? { left, width, top: rect.bottom + GAP } : { left, width, bottom: window.innerHeight - rect.top + GAP }
}

// While open: a click outside, Escape, scrolling or resizing closes it.
// Opened from the keyboard, focus moves into it.
function useDismiss(open, buttonRef, popoverRef, close) {
    useEffect(() => {
        if (open?.isFocused) popoverRef.current?.focus()
    }, [open, popoverRef])

    useEffect(() => {
        if (!open) return undefined
        const isInside = (node) => buttonRef.current?.contains(node) || popoverRef.current?.contains(node)
        const onDown = (e) => { if (!isInside(e.target)) close() }
        const onKey = (e) => {
            if (e.key !== "Escape") return
            if (popoverRef.current?.contains(document.activeElement)) buttonRef.current?.focus()
            close()
        }
        // Scrolling or resizing would leave the popover away from its ⓘ
        const onMove = (e) => { if (!popoverRef.current?.contains(e.target)) close() }
        document.addEventListener("mousedown", onDown)
        document.addEventListener("keydown", onKey)
        window.addEventListener("scroll", onMove, true)
        window.addEventListener("resize", onMove)
        return () => {
            document.removeEventListener("mousedown", onDown)
            document.removeEventListener("keydown", onKey)
            window.removeEventListener("scroll", onMove, true)
            window.removeEventListener("resize", onMove)
        }
    }, [open, buttonRef, popoverRef, close])
}

/**
 * An ⓘ beside a number or a heading that explains it: hover (or click, or
 * Enter) shows the topic's short text, its formula and a Learn more link to
 * the Help page. `topic` is an id from help/helpTopics.js; an unknown one
 * renders nothing (helpTopics.test.js checks every one in the code).
 * Hovering opens it for a moment; a click keeps it open until a click
 * outside, Escape or the ⓘ again. Opened from the keyboard, focus moves into
 * it so Tab reaches the link. size "sm" suits table headers and captions.
 */
export function InfoTip({ topic, size = "md", className = "" }) {
    const entry = helpTopic(topic)
    const [open, setOpen] = useState(null) // null, or { isPinned, isFocused, place }
    const buttonRef = useRef(null)
    const popoverRef = useRef(null)
    const timerRef = useRef(null)
    const popoverId = useId()

    const clearTimer = () => {
        clearTimeout(timerRef.current)
        timerRef.current = null
    }
    const hide = () => {
        clearTimer()
        setOpen(null)
    }
    const show = (isPinned, isFocused = false) => {
        clearTimer()
        if (buttonRef.current) setOpen({ isPinned, isFocused, place: placeNear(buttonRef.current) })
    }
    const later = (action, delay) => {
        clearTimer()
        timerRef.current = setTimeout(action, delay)
    }

    useEffect(() => () => clearTimeout(timerRef.current), [])
    useDismiss(open, buttonRef, popoverRef, hide)

    if (!entry) return null

    const isPinned = Boolean(open?.isPinned)
    const hover = {
        onPointerEnter: (e) => {
            if (e.pointerType !== "mouse" || isPinned) return
            if (open) clearTimer()
            else later(() => show(false), OPEN_DELAY)
        },
        onPointerLeave: (e) => {
            if (e.pointerType !== "mouse" || isPinned) return
            later(hide, CLOSE_DELAY)
        },
    }
    // A click pins it open (or closes a pinned one); Enter or Space (detail 0) also moves focus in
    const onClick = (e) => (isPinned ? hide() : show(true, e.detail === 0))
    const returnFocus = () => {
        buttonRef.current?.focus()
        hide()
    }

    return (
        <>
            <button
                ref={buttonRef}
                type="button"
                aria-label={`About ${entry.title}`}
                aria-expanded={Boolean(open)}
                aria-controls={open ? popoverId : undefined}
                onClick={onClick}
                {...hover}
                className={`inline-flex shrink-0 items-center justify-center ${size === "sm" ? "w-4 h-4" : "w-5 h-5"} -my-0.5 rounded-full align-middle transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ink/50 ${open ? "text-soft" : "text-faint hover:text-soft"} ${className}`}
            >
                <span className={`material-symbols-outlined ${size === "sm" ? "text-[14px]" : "text-[16px]"}`} aria-hidden="true">info</span>
            </button>
            {open && createPortal(
                <InfoPopover
                    ref={popoverRef}
                    id={popoverId}
                    entry={entry}
                    place={open.place}
                    hover={hover}
                    buttonRef={buttonRef}
                    onClose={hide}
                    onReturnFocus={returnFocus}
                />,
                document.body,
            )}
        </>
    )
}

/** The popover itself: title, short text, formula and Learn more */
function InfoPopover({ ref, id, entry, place, hover, buttonRef, onClose, onReturnFocus }) {
    const titleId = useId()
    const onBlur = (e) => {
        if (!e.currentTarget.contains(e.relatedTarget) && e.relatedTarget !== buttonRef.current) onClose()
    }
    // It sits at the end of the page, so Tab past its link (or Shift+Tab out
    // of it) goes back to the ⓘ instead of somewhere far away
    const onKeyDown = (e) => {
        if (e.key !== "Tab") return
        if (e.shiftKey || document.activeElement?.tagName === "A") {
            e.preventDefault()
            onReturnFocus()
        }
    }
    return (
        <div
            ref={ref}
            id={id}
            role="dialog"
            aria-labelledby={titleId}
            tabIndex={-1}
            style={{ position: "fixed", ...place }}
            {...hover}
            onBlur={onBlur}
            onKeyDown={onKeyDown}
            className="z-[70] rounded-xl border border-line-strong bg-raised p-3.5 text-left shadow-xl shadow-black/30 outline-none motion-safe:animate-pop-in"
        >
            <p id={titleId} className="text-small font-semibold text-white">{entry.title}</p>
            <p className="mt-1 text-small text-soft leading-relaxed">{entry.short}</p>
            {entry.formula && (
                <p className="mt-2.5 rounded-md border border-line bg-field px-2 py-1.5 text-caption text-soft tabular-nums">{entry.formula}</p>
            )}
            <Link
                to={helpHref(entry.id)}
                onClick={onClose}
                className="mt-2.5 inline-flex items-center gap-1 rounded text-small font-medium text-accent-ink hover:underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ink/50"
            >
                Learn more
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">arrow_forward</span>
            </Link>
        </div>
    )
}
