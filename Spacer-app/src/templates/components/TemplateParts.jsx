import Sidebar from "../../partials/SidebarRouter"
import Header from "../../partials/header"
import { useState } from "react"
import { optionOf, isEmptyValue } from "../templateEngine"
import { valueText } from "../templateFormat"
import { toneClass } from "../templateClasses"
import { useRecordRefs } from "../bi/recordRefsContext"

/** A compact status chip */
export function ToneChip({ tone = "muted", children }) {
    return <span className={`inline-flex items-center h-6 px-2 rounded-md text-caption font-semibold whitespace-nowrap ${toneClass(tone)}`}>{children}</span>
}

/** One field's value as it reads in a table cell or a details list */
// isCompact: several options as one line of text (table cells)
export function FieldValue({ field, value, peopleById, isCompact = false }) {
    const { labels } = useRecordRefs()
    if (isEmptyValue(value)) return <span className="text-faint">—</span>
    if (field.type === "choice") {
        const option = optionOf(field, value)
        return option?.tone ? <ToneChip tone={option.tone}>{option.label}</ToneChip> : <span>{option?.label ?? value}</span>
    }
    if (field.type === "multichoice" && isCompact) return <span>{valueText(field, value, peopleById)}</span>
    if (field.type === "multichoice") {
        return (
            <span className="flex flex-wrap gap-1">
                {value.map((v) => <ToneChip key={v} tone="muted">{optionOf(field, v)?.label ?? v}</ToneChip>)}
            </span>
        )
    }
    if (field.type === "tags") {
        return (
            <span className="flex flex-wrap gap-1">
                {value.map((tag) => <ToneChip key={tag} tone="purple">{tag}</ToneChip>)}
            </span>
        )
    }
    if (field.type === "email") return <a href={`mailto:${value}`} className="text-soft hover:text-white underline-offset-2 hover:underline">{value}</a>
    return <span>{valueText(field, value, peopleById, labels)}</span>
}

/** The template's icon on a violet tile, as in the reference screens */
export function TemplateIcon({ icon, size = "md" }) {
    const box = size === "lg" ? "w-12 h-12 rounded-xl" : "w-10 h-10 rounded-lg"
    const iconSize = size === "lg" ? "text-[26px]" : "text-[22px]"
    return (
        <span className={`${box} shrink-0 flex items-center justify-center bg-violet-500/15 text-violet-300`}>
            <span className={`material-symbols-outlined ${iconSize}`} aria-hidden="true">{icon || "description"}</span>
        </span>
    )
}

/** Sidebar, header and the page column, as on the other app pages */
export function TemplatePageShell({ children }) {
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
    return (
        <div className="bg-canvas text-soft min-h-screen font-sans flex antialiased">
            <Sidebar onCollapsedChange={setSidebarCollapsed} />
            <div className="flex-1 flex flex-col min-w-0">
                <Header />
                <main className={`${sidebarCollapsed ? "md:ml-[72px]" : "md:ml-[260px]"} flex-1 flex flex-col transition-all duration-300 ease-out`}>
                    <div className="p-4 md:p-8 space-y-6 max-w-[1200px] w-full mx-auto">{children}</div>
                </main>
            </div>
        </div>
    )
}
