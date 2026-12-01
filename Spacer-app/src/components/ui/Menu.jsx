import { useEffect, useId, useRef, useState } from "react"
import { Button, IconButton } from "./Button"

/**
 * A button that shows a short list of options under it (a plain disclosure:
 * Tab moves through the options; Escape, a click outside or picking one closes
 * it and returns focus to the button).
 * items: { label, icon?, onClick, isChecked?, isDanger?, disabled? }; isChecked
 * makes the option a toggle. With `triggerLabel` the button shows that text
 * and a chevron instead of the ⋯ icon (e.g. "More" after a row of tabs).
 */
export function Menu({ items, label = "More options", icon = "more_horiz", triggerLabel = null, variant = "secondary", size = "md", align = "right" }) {
    const [isOpen, setIsOpen] = useState(false)
    const ref = useRef(null)
    const buttonRef = useRef(null)
    const listId = useId()

    useEffect(() => {
        if (!isOpen) return undefined
        const onDown = (e) => { if (!ref.current?.contains(e.target)) setIsOpen(false) }
        const onKey = (e) => {
            if (e.key !== "Escape") return
            setIsOpen(false)
            buttonRef.current?.focus()
        }
        document.addEventListener("mousedown", onDown)
        document.addEventListener("keydown", onKey)
        return () => {
            document.removeEventListener("mousedown", onDown)
            document.removeEventListener("keydown", onKey)
        }
    }, [isOpen])

    const choose = (item) => {
        setIsOpen(false)
        buttonRef.current?.focus()
        item.onClick()
    }

    return (
        <div ref={ref} className="relative">
            {triggerLabel ? (
                <Button
                    ref={buttonRef}
                    variant={variant}
                    size={size}
                    trailingIcon="expand_more"
                    onClick={() => setIsOpen((v) => !v)}
                    aria-expanded={isOpen}
                    aria-controls={isOpen ? listId : undefined}
                >
                    {triggerLabel}
                </Button>
            ) : (
                <IconButton
                    ref={buttonRef}
                    icon={icon}
                    label={label}
                    variant={variant}
                    size={size}
                    onClick={() => setIsOpen((v) => !v)}
                    aria-expanded={isOpen}
                    aria-controls={isOpen ? listId : undefined}
                />
            )}
            {isOpen && (
                <div id={listId} className={`absolute ${align === "left" ? "left-0" : "right-0"} top-full mt-1.5 z-30 w-56 rounded-xl border border-line bg-surface1 shadow-xl py-1 origin-top motion-safe:animate-pop-in`}>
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
                </div>
            )}
        </div>
    )
}
