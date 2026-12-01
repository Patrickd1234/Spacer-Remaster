import { useState } from "react"
import { Link } from "react-router-dom"

// Building blocks for WorkspaceSidebar

// Selected: a lime tint, not a solid fill (lime marks the one main action)
const ACTIVE_ITEM = "bg-accent/10 text-accent-ink font-semibold"
const INACTIVE_ITEM = "text-muted hover:text-white hover:bg-line"
const ROW = "rounded-lg flex items-center gap-3 px-3 py-2 cursor-pointer transition-colors w-full text-left"
// Nested items (Directory, projects, departments): tinted background + accent text
const SUB_ACTIVE = "bg-primary-accent-dim text-primary-accent font-semibold"
const SUB_INACTIVE = "text-muted hover:text-white hover:bg-line"

export function NavLink({ to, icon, label, isActive, isExpanded, badge = 0 }) {
    return (
        <Link to={to} title={isExpanded ? undefined : label} className={`${ROW} ${isActive ? ACTIVE_ITEM : INACTIVE_ITEM}`}>
            <span className="material-symbols-outlined text-[20px]">{icon}</span>
            {isExpanded && <span className="font-medium text-body flex-1 truncate">{label}</span>}
            {isExpanded && badge > 0 && <Badge count={badge} />}
        </Link>
    )
}

// onPreload: called on hover or focus, before a click (e.g. to start a download)
export function NavButton({ icon, label, onClick, onPreload, isActive = false, isExpanded, badge = 0 }) {
    return (
        <button type="button" onClick={onClick} onPointerEnter={onPreload} onFocus={onPreload} title={isExpanded ? undefined : label} aria-pressed={isActive} className={`${ROW} ${isActive ? ACTIVE_ITEM : INACTIVE_ITEM} relative`}>
            <span className="material-symbols-outlined text-[20px]">{icon}</span>
            {isExpanded && <span className="font-medium text-body flex-1 truncate">{label}</span>}
            {badge > 0 && (isExpanded
                ? <Badge count={badge} />
                : <span className="absolute top-1.5 left-8 w-2 h-2 rounded-full bg-danger-fill" />)}
        </button>
    )
}

function Badge({ count }) {
    return (
        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-danger-fill text-[#ffffff] text-micro font-semibold flex items-center justify-center">
            {count > 99 ? "99+" : count}
        </span>
    )
}

// Collapsible group; children only render while the sidebar is expanded
export function NavSection({ icon, label, isExpanded, defaultOpen = false, action = null, children }) {
    const [isOpen, setIsOpen] = useState(defaultOpen)
    return (
        <div>
            <div className={`${ROW} ${INACTIVE_ITEM} group`} onClick={() => setIsOpen((open) => !open)} role="button" aria-expanded={isOpen} title={isExpanded ? undefined : label}>
                <span className="material-symbols-outlined text-[20px]">{icon}</span>
                {isExpanded && (
                    <>
                        <span className="font-medium text-body flex-1 truncate">{label}</span>
                        {action}
                        <span className={`material-symbols-outlined text-[18px] transition-transform ${isOpen ? "rotate-180" : ""}`}>arrow_drop_down</span>
                    </>
                )}
            </div>
            {isExpanded && isOpen && (
                <div className="ml-5 pl-3 border-l border-line mt-1 space-y-0.5">{children}</div>
            )}
        </div>
    )
}

// `alert`: a short line when the project is held up ("Development is holding up
// Design"); shown as a red dot, with the line as its tooltip and screen-reader text
export function SubLink({ to, label, isActive, alert = null }) {
    return (
        <Link to={to} aria-current={isActive ? "page" : undefined} title={alert || undefined} className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-ui transition-colors ${isActive ? SUB_ACTIVE : SUB_INACTIVE}`}>
            <span className="truncate">{label}</span>
            {alert && (
                <>
                    <span className="ml-auto h-2 w-2 shrink-0 rounded-full bg-danger" aria-hidden="true" />
                    <span className="sr-only">{alert}</span>
                </>
            )}
        </Link>
    )
}

export function EmptyNote({ children }) {
    return <p className="px-3 py-1.5 text-small text-muted italic">{children}</p>
}

// Placeholder rows shaped like the list while it loads for the first time
const SKELETON_WIDTHS = ["w-28", "w-20", "w-24"]
export function SkeletonRows() {
    return (
        <div aria-label="Loading" aria-busy="true" className="space-y-0.5">
            {SKELETON_WIDTHS.map((width) => (
                <div key={width} className="px-3 py-2">
                    <div className={`h-3 ${width} rounded bg-line animate-pulse`} />
                </div>
            ))}
        </div>
    )
}

// A department row that opens its projects; the name itself opens the department
// `alerts`: Map of project id -> hold-up line (heldUpProjects in holdups.js)
export function TeamSpaceGroup({ name, projects, onOpenDepartment, activePath, isActive = false, isLoading = false, alerts = null }) {
    const [isOpen, setIsOpen] = useState(false)
    const heldUpCount = alerts ? projects.filter((p) => alerts.has(String(p.id))).length : 0
    return (
        <div>
            <div className={`flex items-center rounded-md transition-colors ${isActive ? "bg-primary-accent-dim" : "hover:bg-line"}`}>
                <button type="button" onClick={onOpenDepartment} aria-current={isActive ? "page" : undefined} className={`flex-1 min-w-0 text-left px-3 py-1.5 text-ui truncate cursor-pointer ${isActive ? "text-primary-accent font-semibold" : "text-muted hover:text-white"}`}>
                    {name}
                </button>
                {/* Closed group: one dot says a project inside is held up */}
                {!isOpen && heldUpCount > 0 && (
                    <span className="h-2 w-2 shrink-0 rounded-full bg-danger" title={`${heldUpCount} project${heldUpCount === 1 ? " is" : "s are"} held up`} aria-label={`${heldUpCount} held up`} />
                )}
                <button type="button" onClick={() => setIsOpen((open) => !open)} aria-label={`${isOpen ? "Hide" : "Show"} ${name} projects`} aria-expanded={isOpen} className="px-1.5 text-muted hover:text-white cursor-pointer">
                    <span className={`material-symbols-outlined text-[16px] transition-transform ${isOpen ? "rotate-90" : ""}`}>chevron_right</span>
                </button>
            </div>
            {isOpen && (
                <div className="ml-3 pl-3 border-l border-line space-y-0.5">
                    {projects.length === 0 && isLoading && <SkeletonRows />}
                    {projects.length === 0 && !isLoading && <EmptyNote>No projects yet</EmptyNote>}
                    {projects.length > 0 && projects.map((p) => <SubLink key={p.id} to={`/project_page/${p.id}`} label={p.name} isActive={activePath === `/project_page/${p.id}`} alert={alerts?.get(String(p.id)) ?? null} />)}
                </div>
            )}
        </div>
    )
}
