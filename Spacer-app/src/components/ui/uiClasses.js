// Class names and keyboard rules for the shared building blocks in this folder
// (docs/DESIGN_SYSTEM.md, "Building blocks"). Kept free of React so
// `npm test` can load it.

const FOCUS_RING = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ink/50"

const BUTTON_BASE = `inline-flex items-center justify-center gap-1.5 shrink-0 rounded-lg font-semibold whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS_RING}`

// primary: the one main action on a screen (lime). secondary: other actions.
// ghost: low-emphasis actions in toolbars and rows. danger: destructive.
export const BUTTON_VARIANTS = {
    primary: "bg-accent text-on-accent hover:bg-accent-hover",
    secondary: "border border-line bg-panel text-soft hover:text-white hover:border-line-strong hover:bg-raised",
    ghost: "text-muted hover:text-white hover:bg-line/60",
    danger: "bg-danger-fill text-[#ffffff] hover:bg-danger-fill/90",
}

const BUTTON_SIZES = {
    sm: { text: "h-8 px-3 text-small", iconOnly: "w-8 h-8", iconSize: "text-[16px]" },
    md: { text: "h-9 px-3.5 text-ui", iconOnly: "w-9 h-9", iconSize: "text-[18px]" },
}

const pick = (table, key, fallback) => table[key] || table[fallback]

export function buttonClass({ variant = "secondary", size = "md", isIconOnly = false } = {}) {
    const sizes = pick(BUTTON_SIZES, size, "md")
    return `${BUTTON_BASE} ${pick(BUTTON_VARIANTS, variant, "secondary")} ${isIconOnly ? sizes.iconOnly : sizes.text}`
}

export const buttonIconSize = (size = "md") => pick(BUTTON_SIZES, size, "md").iconSize
export const buttonIconClass = (size = "md") => `material-symbols-outlined ${buttonIconSize(size)}`

// Filter chip (on/off) with an optional count
export function chipClass(isActive) {
    const state = isActive
        ? "border-accent-ink/50 bg-accent/10 text-white"
        : "border-line text-soft hover:text-white hover:bg-line/60"
    return `inline-flex items-center gap-1.5 h-8 px-3 shrink-0 rounded-lg border text-small font-medium transition-colors cursor-pointer ${FOCUS_RING} ${state}`
}

// One tab in a tab row: the selected one is white with a lime underline
export function tabClass(isSelected) {
    const state = isSelected ? "text-white" : "text-muted hover:text-white"
    return `relative h-10 px-3 shrink-0 flex items-center gap-2 whitespace-nowrap text-ui font-medium transition-colors cursor-pointer rounded-t-md ${FOCUS_RING} ${state}`
}

// One option in a segmented control (a small set of exclusive views)
export function segmentClass(isSelected) {
    const state = isSelected ? "bg-raised text-white shadow-sm" : "text-muted hover:text-white"
    return `inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-small font-semibold whitespace-nowrap transition-colors cursor-pointer ${FOCUS_RING} ${state}`
}

/**
 * Where focus goes from tab `index` (of `count`) on a key press, following the
 * ARIA tabs pattern: arrows wrap, Home and End jump. Returns null for other keys.
 */
export function nextTabIndex(index, key, count) {
    if (count <= 0) return null
    if (key === "ArrowRight") return (index + 1) % count
    if (key === "ArrowLeft") return (index - 1 + count) % count
    if (key === "Home") return 0
    if (key === "End") return count - 1
    return null
}

/**
 * The element Tab or Shift+Tab should move to inside a dialog, so focus stays
 * in it: wraps from the last to the first and back. `currentIndex` is -1 when
 * focus is outside the list. Returns null when the browser can move on its own.
 */
export function trappedFocusIndex(currentIndex, count, isBackward) {
    if (count === 0) return null
    if (isBackward) return currentIndex <= 0 ? count - 1 : null
    return currentIndex === -1 || currentIndex >= count - 1 ? 0 : null
}

/**
 * Tabs that don't fit the row go under "More". The one picked from there
 * shows as a tab after the others while it's selected, so you can see where
 * you are; "More" lists the rest.
 */
export function tabsWithOverflow(items, overflow, value) {
    const picked = overflow.find((item) => item.id === value)
    return {
        visible: picked ? [...items, picked] : items,
        more: overflow.filter((item) => item.id !== value),
    }
}

/** Elements that take focus with Tab (Dialog's focus trap, Menu's Tab handling) */
export const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Where Tab goes after leaving a list drawn elsewhere on the page: the element
 * that follows `anchor` in `focusable` (page order), or `anchor` itself when
 * nothing follows.
 */
export function nextFocusAfter(focusable, anchor) {
    const at = focusable.indexOf(anchor)
    return (at >= 0 && focusable[at + 1]) || anchor
}

const MENU_GAP = 6
const MENU_MARGIN = 8
const MENU_ROW_HEIGHT = 36
const MENU_PADDING = 8

/**
 * Where a Menu's list goes, as fixed-position styles: under the button, or
 * above it when the list wouldn't fit below but fits better above (the last
 * row of a table). `button` is the button's getBoundingClientRect(), `viewport`
 * { width, height }; `align` "right" lines the list up with the button's right
 * edge, "left" with its left edge.
 */
export function menuPosition(button, viewport, itemCount, align = "right") {
    const listHeight = itemCount * MENU_ROW_HEIGHT + MENU_PADDING
    const below = viewport.height - button.bottom - MENU_GAP - MENU_MARGIN
    const above = button.top - MENU_GAP - MENU_MARGIN
    const opensUp = below < listHeight && above > below
    const side = align === "left"
        ? { left: button.left }
        : { right: viewport.width - button.right }
    return {
        ...side,
        maxHeight: Math.max(MENU_ROW_HEIGHT + MENU_PADDING, opensUp ? above : below),
        ...(opensUp ? { bottom: viewport.height - button.top + MENU_GAP } : { top: button.bottom + MENU_GAP }),
    }
}
