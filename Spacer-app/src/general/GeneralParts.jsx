import { useState } from "react"
import { Button, Chip as UiChip, Dialog, PageHeader } from "../components/ui"
import Sidebar from "../partials/SidebarRouter"
import Header from "../partials/header"
import { TONE_CLASSES, categoryOf, initials, eventStart } from "./generalFormat"
import { usePersonPhoto, handlePhotoError } from "../avatars/peoplePhotos"

// Building blocks shared by the General Space pages

// Sidebar + header + centered content, like the other app pages.
// The breadcrumb reads "General Space › page"; pass section={null} for a top-level page.
export function GeneralShell({ page, section = "General Space", icon = "workspaces", children }) {
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
    const inset = sidebarCollapsed ? 72 : 260
    return (
        <div className="bg-canvas min-h-screen text-white font-sans antialiased flex">
            <Sidebar onCollapsedChange={setSidebarCollapsed} />
            <div className="flex-1 flex flex-col min-w-0">
                <Header breadcrumb={{ icon, label: section ? `${section} › ${page}` : page }} insetLeft={inset} />
                <main className="flex-1 flex flex-col transition-all duration-300 ease-out md:ml-[var(--inset)]" style={{ "--inset": `${inset}px` }}>
                    <div className="p-4 md:p-8 space-y-6 max-w-[1400px] w-full mx-auto">{children}</div>
                </main>
            </div>
        </div>
    )
}

// Thin wrappers so the General Space pages use the shared building blocks
export function PageHeading({ title, subtitle, actions = null }) {
    return <PageHeader title={title} description={subtitle} actions={actions} />
}

export function PrimaryButton({ icon, children, ...props }) {
    return <Button variant="primary" icon={icon} {...props}>{children}</Button>
}

export function SecondaryButton({ icon, children, ...props }) {
    return <Button variant="secondary" icon={icon} {...props}>{children}</Button>
}

// Filter chip; aria-pressed tells screen readers which one is on
export function Chip({ isActive, onClick, children }) {
    return <UiChip isActive={isActive} onClick={onClick}>{children}</UiChip>
}

export function CategoryTag({ categories, value }) {
    const category = categoryOf(categories, value)
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-md border text-caption font-medium whitespace-nowrap ${TONE_CLASSES[category.tone]}`}>
            {category.label}
        </span>
    )
}

export function PinnedTag() {
    return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-accent/10 text-accent-ink border border-accent-ink/30 text-caption font-medium">
            <span className="material-symbols-outlined text-[12px]">push_pin</span>
            Pinned
        </span>
    )
}

const AVATAR_SIZES = { xs: "w-5 h-5 text-micro", sm:"w-7 h-7 text-micro", md: "w-10 h-10 text-xs", lg: "w-16 h-16 text-lg" }

// Pass `url` when the list already has the photo's link, or `userId` to look
// it up in the organization's photos (avatars/peoplePhotos.js)
export function Avatar({ name, url = null, userId = null, size = "md", onError = undefined }) {
    if (!url && userId) return <StoredAvatar name={name} userId={userId} size={size} />
    const classes = `${AVATAR_SIZES[size]} rounded-full shrink-0 overflow-hidden bg-line flex items-center justify-center font-semibold text-soft`
    if (url) return <img src={url} alt="" onError={onError} className={`${classes} object-cover`} />
    return <span className={classes} aria-hidden="true">{initials(name)}</span>
}

// Separate so only avatars that need the lookup subscribe to it
function StoredAvatar({ name, userId, size }) {
    const url = usePersonPhoto(userId)
    return <Avatar name={name} url={url} size={size} onError={handlePhotoError} />
}

// "OCT / 30" block used in event lists
export function DateBadge({ event }) {
    const start = eventStart(event)
    return (
        <div className="w-12 shrink-0 rounded-lg border border-line bg-raised py-1 text-center">
            <p className="text-micro font-semibold uppercase text-accent-ink">{start.toLocaleDateString([], { month: "short" })}</p>
            <p className="text-lg font-semibold text-white leading-tight">{start.getDate()}</p>
        </div>
    )
}

export function ErrorNote({ children, onRetry = null }) {
    return (
        <p role="alert" className="text-danger text-xs flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[14px]">error</span>
            {children}
            {onRetry && <button type="button" onClick={onRetry} className="underline hover:no-underline cursor-pointer">Try again</button>}
        </p>
    )
}

// Centered dialog; Escape or the backdrop closes it
export function Modal({ title, onClose, children, wide = false }) {
    return <Dialog title={title} onClose={onClose} size={wide ? "lg" : "md"}>{children}</Dialog>
}

export const INPUT_CLASS = "w-full bg-field border border-line focus:border-accent-ink rounded-lg px-3 py-2 text-white text-sm placeholder-muted focus:outline-none transition-colors"
// Toolbar select that sizes to its content (INPUT_CLASS's w-full beats an added w-auto)
export const COMPACT_SELECT_CLASS = "bg-field border border-line hover:border-line-strong focus:border-accent-ink rounded-lg px-3 py-2 text-white text-sm focus:outline-none transition-colors cursor-pointer"

export function Field({ label, children, hint = null }) {
    return (
        <label className="block space-y-1.5">
            <span className="text-xs font-medium text-soft">{label}</span>
            {children}
            {hint && <span className="block text-caption text-muted">{hint}</span>}
        </label>
    )
}
