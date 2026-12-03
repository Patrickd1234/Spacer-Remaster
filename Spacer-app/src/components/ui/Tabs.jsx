import { useEffect, useRef } from "react"
import { tabClass, segmentClass, nextTabIndex, tabsWithOverflow } from "./uiClasses"
import { Menu } from "./Menu"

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
    return { onKeyDown, register, tabIndexOf, refs }
}

/**
 * The tab row under a page title: icon, label and optional count per tab, a
 * lime underline on the selected one. Only the selected tab is in the Tab
 * order; arrows move between tabs. `end` sits at the right of the row,
 * outside the tab list (e.g. a Delete button). items: { id, label, icon?, count? }.
 * `overflow` tabs sit under a "More" menu; the one picked from it shows in the
 * row while it's selected. An overflow item with `onSelect` is an action
 * (e.g. open a dialog), not a tab: picking it runs that instead.
 */
export function Tabs({ items: rowItems, overflow = [], value, onChange, label, end = null }) {
    const { visible: items, more } = tabsWithOverflow(rowItems, overflow, value)
    const { onKeyDown, register, tabIndexOf, refs } = useArrowKeys(items, value, onChange)
    // A tab picked from "More" gets focus once it's in the row
    const pendingFocusId = useRef(null)
    useEffect(() => {
        if (pendingFocusId.current === null) return
        const index = items.findIndex((tab) => tab.id === pendingFocusId.current)
        pendingFocusId.current = null
        if (index >= 0) refs.current[index]?.focus()
    })
    const pickFromMore = (id) => {
        pendingFocusId.current = id
        onChange(id)
    }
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
            {more.length > 0 && (
                <div className="shrink-0 pb-1">
                    <Menu
                        triggerLabel="More"
                        variant="ghost"
                        size="sm"
                        align="right"
                        items={more.map((tab) => ({ label: tab.label, icon: tab.icon, onClick: () => (tab.onSelect ? tab.onSelect() : pickFromMore(tab.id)) }))}
                    />
                </div>
            )}
            {end && <div className="flex items-center gap-2 pb-1.5 shrink-0">{end}</div>}
        </div>
    )
}

/**
 * A small set of exclusive options shown side by side (e.g. "Entire
 * workspace / Assigned to me"). items: { id, label, icon? }.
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
                        {item.icon && <span className="material-symbols-outlined text-[16px]" aria-hidden="true">{item.icon}</span>}
                        {item.label}
                    </button>
                )
            })}
        </div>
    )
}
