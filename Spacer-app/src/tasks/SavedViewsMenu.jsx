import { useState } from "react"
import { VIEW_NAME_MAX, isViewActive, viewNameError } from "./viewSettings"

// The "Views" menu beside the filters: pick a saved view, save the current
// one, delete views you may. onSave({ name, isShared }) and onDelete(view)
// resolve to an error message or null.
export default function SavedViewsMenu({ views, params, currentUserId, canShare, canManage, onApply, onSave, onDelete }) {
    const [open, setOpen] = useState(false)
    const [name, setName] = useState("")
    const [isShared, setIsShared] = useState(false)
    const [error, setError] = useState("")
    const [busy, setBusy] = useState(false)

    const active = views.find((v) => isViewActive(v.settings, params))
    const mine = views.filter((v) => v.owner_id === currentUserId && !v.is_shared)
    const shared = views.filter((v) => v.is_shared)
    const close = () => { setOpen(false); setName(""); setError(""); setIsShared(false) }

    const save = async (e) => {
        e.preventDefault()
        const invalid = viewNameError(name, isShared ? shared : mine)
        if (invalid) return setError(invalid)
        setBusy(true)
        const message = await onSave({ name, isShared })
        setBusy(false)
        if (message) return setError(message)
        close()
    }

    const remove = async (view) => {
        setBusy(true)
        setError((await onDelete(view)) || "")
        setBusy(false)
    }

    const row = (view) => (
        <li key={view.id} className="flex items-center gap-1">
            <button
                type="button"
                onClick={() => { onApply(view); close() }}
                className={`flex-1 min-w-0 text-left px-2 py-1.5 rounded text-xs truncate cursor-pointer hover:bg-line ${active?.id === view.id ? "text-accent-ink font-semibold" : "text-white"}`}
            >
                {view.name}
            </button>
            {(view.owner_id === currentUserId || (view.is_shared && canManage)) && (
                <button type="button" disabled={busy} onClick={() => remove(view)} aria-label={`Delete view ${view.name}`} className="p-1 text-muted hover:text-error cursor-pointer disabled:opacity-50">
                    <span className="material-symbols-outlined text-[14px]">delete</span>
                </button>
            )}
        </li>
    )

    return (
        <div className="relative">
            <button
                type="button"
                onClick={() => (open ? close() : setOpen(true))}
                aria-expanded={open}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-line bg-field text-xs text-soft hover:text-white cursor-pointer"
            >
                <span className="material-symbols-outlined text-[16px]">bookmarks</span>
                <span className="max-w-[140px] truncate">{active ? active.name : "Views"}</span>
                <span className="material-symbols-outlined text-[16px]">expand_more</span>
            </button>
            {open && (
                <>
                    <div className="fixed inset-0 z-40" onClick={close}></div>
                    <div className="absolute left-0 top-full mt-1 w-72 bg-surface1 border border-line rounded-lg shadow-xl z-[70] p-2 space-y-2">
                        {views.length === 0 && <p className="text-[11px] text-muted px-2 py-1">No saved views yet. Set some filters, then save them here.</p>}
                        {mine.length > 0 && (
                            <div>
                                <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted">My views</p>
                                <ul>{mine.map(row)}</ul>
                            </div>
                        )}
                        {shared.length > 0 && (
                            <div>
                                <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted">Shared with the project</p>
                                <ul>{shared.map(row)}</ul>
                            </div>
                        )}
                        <form onSubmit={save} className="border-t border-line pt-2 space-y-1.5">
                            <p className="px-1 text-[11px] text-muted">Save the current filters and layout</p>
                            <div className="flex gap-1.5">
                                <input
                                    value={name}
                                    maxLength={VIEW_NAME_MAX}
                                    onChange={(e) => { setName(e.target.value); setError("") }}
                                    placeholder="View name, e.g. My open bugs"
                                    aria-label="View name"
                                    className="flex-1 min-w-0 bg-panel border border-line rounded-md px-2 py-1.5 text-xs text-white focus:outline-none focus:border-accent-ink"
                                />
                                <button type="submit" disabled={busy} className="px-2.5 py-1.5 rounded-md bg-accent hover:bg-accent-hover text-on-accent text-xs font-bold cursor-pointer disabled:opacity-60">
                                    Save
                                </button>
                            </div>
                            {canShare && (
                                <label className="flex items-center gap-1.5 px-1 text-[11px] text-soft cursor-pointer">
                                    <input type="checkbox" checked={isShared} onChange={(e) => setIsShared(e.target.checked)} className="accent-[var(--primary-color)]" />
                                    Share with everyone on the project
                                </label>
                            )}
                        </form>
                        {error && <p role="alert" className="px-1 text-[11px] text-error">{error}</p>}
                    </div>
                </>
            )}
        </div>
    )
}
