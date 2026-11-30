import { useRef } from "react"
import { tabClass, segmentClass, nextTabIndex } from "./uiClasses"

// Arrow keys, Home and End move between options and pick the one they land on
function useArrowKeys(items, value, onChange) {
    const refs = useRef([])
    const onKeyDown = (index) => (e) => {
        const next = nextTabIndex(index, e.key, items.length)
        if (next === null) return
        e.preventDefault()
        refs.current[next]?.focus()
        onChange(items[next].id)
    }
    const register = (index) => (el) => { refs.current[index] = el }
    // One option is always in the Tab order: the selected one, else the first
    const hasSelected = items.some((item) => item.id === value)
    const tabIndexOf = (index) => (items[index].id === value || (!hasSelected && index === 0) ? 0 : -1)
    return { onKeyDown, register, tabIndexOf }
}

/**
 * The tab row under a page title: icon, label and optional count per tab, a
 * lime underline on the selected one. Only the selected tab is in the Tab
 * order; arrows move between tabs. `end` sits at the right of the row,
 * outside the tab list (e.g. a Delete button). items: { id, label, icon?, count? }.
 */
export function Tabs({ items, value, onChange, label, end = null }) {
    const { onKeyDown, register, tabIndexOf } = useArrowKeys(items, value, onChange)
    return (
        <div className="flex items-end gap-2 border-b border-line">
            {/* Only the tabs scroll sideways (on a phone), so `end` and its tooltips aren't clipped */}
            <div className="min-w-0 flex-1 overflow-x-auto scroll-hide pb-px -mb-px -ml-4 pl-4 md:ml-0 md:pl-0">
                <div role="tablist" aria-label={label} className="flex items-end gap-1">
                    {items.map((tab, index) => {
                        const isSelected = tab.id === value
                        return (
                            <button
                                key={tab.id}
                                ref={register(index)}
                                type="button"
                                role="tab"
                                aria-selected={isSelected}
                                tabIndex={tabIndexOf(index)}
                                onClick={() => onChange(tab.id)}
                                onKeyDown={onKeyDown(index)}
                                className={tabClass(isSelected)}
                            >
                                {tab.icon && <span className={`material-symbols-outlined text-[18px] ${isSelected ? "text-accent-ink" : ""}`} aria-hidden="true">{tab.icon}</span>}
                                {tab.label}
                                {tab.count != null && <span className="text-caption text-muted font-normal">{tab.count}</span>}
                                {isSelected && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-accent-ink" aria-hidden="true" />}
                            </button>
                        )
                    })}
                </div>
            </div>
            {end && <div className="flex items-center gap-2 pb-1.5 shrink-0">{end}</div>}
        </div>
    )
}

/**
 * A small set of exclusive options shown side by side (e.g. "Entire
 * workspace / Assigned to me"). items: { id, label }.
 */
export function SegmentedControl({ items, value, onChange, label }) {
    const { onKeyDown, register, tabIndexOf } = useArrowKeys(items, value, onChange)
    return (
        <div role="radiogroup" aria-label={label} className="inline-flex items-center gap-0.5 p-0.5 rounded-lg border border-line bg-canvas">
            {items.map((item, index) => {
                const isSelected = item.id === value
                return (
                    <button
                        key={item.id}
                        ref={register(index)}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        tabIndex={tabIndexOf(index)}
                        onClick={() => onChange(item.id)}
                        onKeyDown={onKeyDown(index)}
                        className={segmentClass(isSelected)}
                    >
                        {item.label}
                    </button>
                )
            })}
        </div>
    )
}
