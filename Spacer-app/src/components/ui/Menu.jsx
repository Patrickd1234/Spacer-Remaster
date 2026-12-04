import { useEffect, useId, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Button, IconButton } from "./Button"
import { FOCUSABLE, menuPosition, nextFocusAfter } from "./uiClasses"

/**
 * A button that shows a short list of options under it (a plain disclosure:
 * Tab from the button moves into the options and Tab off the last one moves
 * on past the button; Escape, a click outside or picking one closes it and
 * returns focus to the button).
 * items: { label, icon?, onClick, isChecked?, isDanger?, disabled? }; isChecked
 * makes the option a toggle. With `triggerLabel` the button shows that text
 * and a chevron instead of the ⋯ icon (e.g. "More" after a row of tabs).
 * The list is drawn in a portal so a table or card with overflow-hidden
 * can't clip it, and opens upwards when there's no room below (the last row
 * of a table).
 * Not for use inside a Dialog yet: the list sits outside the dialog, so the
 * dialog's focus trap would pull Tab back out of it, and Escape would close
 * both.
 */
export function Menu({ items, label = "More options", icon = "more_horiz", triggerLabel = null, variant = "secondary", size = "md", align = "right" }) {
    const [isOpen, setIsOpen] = useState(false)
    const [position, setPosition] = useState(null)
    const buttonRef = useRef(null)
    const listRef = useRef(null)
    const listId = useId()

    const place = () => {
        const rect = buttonRef.current?.getBoundingClientRect()
        if (rect) setPosition(menuPosition(rect, { width: window.innerWidth, height: window.innerHeight }, items.length, align))
    }

    const close = (returnFocus) => {
        setIsOpen(false)
        if (returnFocus) buttonRef.current?.focus()
    }

    useEffect(() => {
        if (!isOpen) return undefined
        const isInside = (target) => buttonRef.current?.contains(target) || listRef.current?.contains(target)
        const onDown = (e) => { if (!isInside(e.target)) setIsOpen(false) }
        const onKey = (e) => { if (e.key === "Escape") close(true) }
        // Follow the button when the page or a panel scrolls
        const onMove = () => place()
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
        // place reads the latest button position and items; re-subscribing on every render isn't needed
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen])

    const toggle = () => {
        if (!isOpen) place()
        setIsOpen((v) => !v)
    }

    const choose = (item) => {
        close(true)
        item.onClick()
    }

    const optionButtons = () => [...(listRef.current?.querySelectorAll("button:not([disabled])") ?? [])]

    // The list lives at the end of the page, so Tab is carried between it and the button by hand
    const handleButtonKeyDown = (e) => {
        if (!isOpen || e.key !== "Tab" || e.shiftKey) return
        const first = optionButtons()[0]
        if (!first) return
        e.preventDefault()
        first.focus()
    }

    const handleListKeyDown = (e) => {
        const options = optionButtons()
        const at = options.indexOf(document.activeElement)
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault()
            const step = e.key === "ArrowDown" ? 1 : -1
            options[(at + step + options.length) % options.length]?.focus()
            return
        }
        if (e.key !== "Tab") return
        const leavesList = e.shiftKey ? at <= 0 : at === options.length - 1
        if (!leavesList) return
        e.preventDefault()
        if (e.shiftKey) {
            close(true)
            return
        }
        // Forward off the last option: on to whatever follows the button
        const pageOrder = [...document.querySelectorAll(FOCUSABLE)].filter((el) => !listRef.current?.contains(el))
        setIsOpen(false)
        nextFocusAfter(pageOrder, buttonRef.current)?.focus()
    }

    const triggerProps = {
        ref: buttonRef,
        variant,
        size,
        onClick: toggle,
        onKeyDown: handleButtonKeyDown,
        "aria-expanded": isOpen,
        "aria-controls": isOpen ? listId : undefined,
    }

    return (
        <div className="relative">
            {triggerLabel
                ? <Button {...triggerProps} trailingIcon="expand_more">{triggerLabel}</Button>
                : <IconButton {...triggerProps} icon={icon} label={label} />}
            {isOpen && position && createPortal(
                <div
                    ref={listRef}
                    id={listId}
                    onKeyDown={handleListKeyDown}
                    style={{ position: "fixed", ...position }}
                    className={`z-[1000] w-56 overflow-y-auto rounded-xl border border-line bg-surface1 shadow-xl py-1 ${position.bottom != null ? "origin-bottom" : "origin-top"} motion-safe:animate-pop-in`}
                >
                    {items.map((item) => (
                        <button
                            key={item.label}
                            type="button"
                            aria-pressed={item.isChecked}
                            disabled={item.disabled}
                            onClick={() => choose(item)}
                            className={`w-full flex items-center gap-2 px-3 py-2 text-small text-left transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${item.isDanger ? "text-danger hover:bg-danger/10" : "text-soft hover:text-white hover:bg-line/60"}`}
                        >
                            {item.icon && <span className="material-symbols-outlined text-[16px]" aria-hidden="true">{item.icon}</span>}
                            <span className="flex-1">{item.label}</span>
                            {item.isChecked && <span className="material-symbols-outlined text-[16px] text-accent-ink" aria-hidden="true">check</span>}
                        </button>
                    ))}
                </div>,
                document.body,
            )}
        </div>
    )
}
