import { chipClass } from "./uiClasses"

/**
 * An on/off filter chip. `count` shows in brackets after the label; pass
 * `label` when the visible text alone wouldn't say enough (it replaces the
 * accessible name, e.g. "Blocking, 2 unread").
 */
export function Chip({ isActive, onClick, icon = null, count = null, label = undefined, children }) {
    return (
        <button type="button" aria-pressed={isActive} aria-label={label} onClick={onClick} className={chipClass(isActive)}>
            {icon && <span className={`material-symbols-outlined text-[16px] ${isActive ? "text-accent-ink" : "text-muted"}`} aria-hidden="true">{icon}</span>}
            {children}
            {count !== null && <span className={`font-normal ${isActive ? "text-accent-ink" : "text-muted"}`} aria-hidden={label ? "true" : undefined}>({count})</span>}
        </button>
    )
}
