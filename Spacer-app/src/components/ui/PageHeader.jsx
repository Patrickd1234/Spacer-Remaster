/**
 * The top of every app page, in the same place on each: the title (the page's
 * h1) with `meta` beside it (badges, a due date), a one-line description, the
 * page's actions on the right (at most one primary Button), and `children`
 * under it, usually <Tabs>. The header bar above already shows where you are,
 * so there's no breadcrumb here. isTitleLoading shows a placeholder bar.
 */
export function PageHeader({ title, description = null, meta = null, actions = null, isTitleLoading = false, children = null }) {
    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                        {isTitleLoading
                            ? <div className="h-8 w-56 rounded-lg bg-line animate-pulse" role="status" aria-label="Loading" />
                            : <h1 className="text-display font-semibold text-white tracking-tight leading-tight">{title}</h1>}
                        {meta}
                    </div>
                    {description && <div className="text-ui text-muted mt-1.5 max-w-2xl">{description}</div>}
                </div>
                {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
            </div>
            {children}
        </div>
    )
}
