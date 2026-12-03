import { useEffect, useState } from "react"
import { useParams, useSearchParams } from "react-router-dom"
import { useRole } from "../RoleContext"
import PlanetLoader from "../components/PlanetLoader"
import { Button, EmptyState, PageHeader } from "../components/ui"
import CreateProjectModal from "../partials/CreateProjectModal"
import { fetchTemplate } from "./templatesData"
import { recordTypeOf } from "./templateEngine"
import { teamLabel } from "./templateFormat"
import { FieldValue, TemplateIcon, TemplatePageShell, ToneChip } from "./components/TemplateParts"

// One template before using it (the BI reference's "Business Performance
// Tracker" screen): what's included, a few example rows clearly marked as
// examples (never saved), how to use it, and Use template.
export default function TemplatePreview() {
    const { key } = useParams()
    const [searchParams] = useSearchParams()
    const departmentId = searchParams.get("department")
    const { canAnywhere } = useRole()
    const [reloadKey, setReloadKey] = useState(0)
    const [loaded, setLoaded] = useState({ key: null, template: null, definition: null, error: null })
    const [isUsing, setIsUsing] = useState(false)

    useEffect(() => {
        let active = true
        fetchTemplate(key).then(({ data, error }) => {
            if (active) setLoaded({ key: `${key}|${reloadKey}`, template: data?.template ?? null, definition: data?.definition ?? null, error })
        })
        return () => { active = false }
    }, [key, reloadKey])
    const state = { ...loaded, isLoading: loaded.key !== `${key}|${reloadKey}` }
    const retry = () => setReloadKey((k) => k + 1)

    const backTo = `/templates${departmentId ? `?department=${encodeURIComponent(departmentId)}` : ""}`
    if (state.isLoading) {
        return (
            <TemplatePageShell>
                <div className="flex items-center justify-center py-16 text-sm text-muted"><PlanetLoader className="text-[16px] mr-2" />Loading the template…</div>
            </TemplatePageShell>
        )
    }
    if (state.error || !state.template || !state.definition) {
        const title = state.error || (state.template ? `${state.template.name} isn't available yet.` : "That template doesn't exist.")
        return (
            <TemplatePageShell>
                <EmptyState isFramed isError={Boolean(state.error)} icon={state.error ? "error" : "dashboard_customize"} title={title}
                    action={state.error
                        ? <Button size="sm" icon="refresh" onClick={retry}>Try again</Button>
                        : <Button size="sm" icon="arrow_back" to={backTo}>All templates</Button>} />
            </TemplatePageShell>
        )
    }

    const { template, definition } = state
    const canCreate = canAnywhere("project.create")
    const sample = definition.preview?.sample
    const sampleType = sample && recordTypeOf(definition, sample.recordType)
    const sampleFields = sampleType ? sampleType.listFields.map((k) => sampleType.fields.find((f) => f.key === k)).filter((f) => f && !["user", "record", "businessUnit"].includes(f.type)) : []

    return (
        <TemplatePageShell>
            <PageHeader
                title={(
                    <span className="flex items-center gap-3">
                        <TemplateIcon icon={template.icon} size="lg" />
                        {template.name}
                    </span>
                )}
                meta={<ToneChip tone="purple">Template</ToneChip>}
                description={`${template.summary} ${teamLabel(template.team)}.`}
                actions={(
                    <>
                        <Button icon="arrow_back" to={backTo}>All templates</Button>
                        {canCreate && <Button variant="primary" icon="add" onClick={() => setIsUsing(true)}>Use template</Button>}
                    </>
                )}
            />

            {definition.preview?.highlights && (
                <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {definition.preview.highlights.map((h) => (
                        <li key={h.title} className="flex gap-3 rounded-xl border border-line bg-panel p-4">
                            <span className="material-symbols-outlined text-[20px] text-accent-ink" aria-hidden="true">{h.icon}</span>
                            <div>
                                <p className="text-ui font-semibold text-white">{h.title}</p>
                                <p className="text-small text-muted mt-0.5">{h.text}</p>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            {sampleType && sample.rows?.length > 0 && (
                <section aria-labelledby="preview-sample" className="rounded-xl border border-line bg-panel overflow-hidden">
                    <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-line">
                        <h2 id="preview-sample" className="text-title font-semibold text-white">{sampleType.plural}</h2>
                        <ToneChip tone="amber">Example data, not saved</ToneChip>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-ui">
                            <thead className="text-caption text-muted">
                                <tr>{sampleFields.map((f) => <th key={f.key} scope="col" className="px-5 py-2 font-medium whitespace-nowrap">{f.label}</th>)}</tr>
                            </thead>
                            <tbody>
                                {sample.rows.map((row, i) => (
                                    <tr key={i} className="border-t border-line/60 text-soft">
                                        {sampleFields.map((f) => <td key={f.key} className="px-5 py-2.5 whitespace-nowrap"><FieldValue field={f} value={row[f.key]} /></td>)}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <section aria-labelledby="preview-included" className="rounded-xl border border-line bg-panel p-5">
                    <h2 id="preview-included" className="text-title font-semibold text-white mb-3">What&apos;s included</h2>
                    <div className="space-y-4">
                        {definition.recordTypes.map((type) => (
                            <div key={type.key}>
                                <p className="text-ui font-semibold text-white flex items-center gap-2">
                                    <span className="material-symbols-outlined text-[18px] text-muted" aria-hidden="true">{type.icon}</span>
                                    {type.plural}
                                </p>
                                <p className="text-small text-muted mt-1">{type.fields.map((f) => f.label).join(" · ")}</p>
                            </div>
                        ))}
                        {definition.taskColumns && (
                            <div>
                                <p className="text-ui font-semibold text-white flex items-center gap-2">
                                    <span className="material-symbols-outlined text-[18px] text-muted" aria-hidden="true">view_kanban</span>
                                    {definition.tabs.find((t) => t.kind === "tasks")?.label ?? "Tasks"} board
                                </p>
                                <p className="text-small text-muted mt-1">{definition.taskColumns.map((c) => c.name).join(" → ")}</p>
                            </div>
                        )}
                    </div>
                </section>
                {definition.preview?.howTo && (
                    <section aria-labelledby="preview-how" className="rounded-xl border border-line bg-panel p-5">
                        <h2 id="preview-how" className="text-title font-semibold text-white mb-3">How to use</h2>
                        <ol className="space-y-3">
                            {definition.preview.howTo.map((step, i) => (
                                <li key={step} className="flex gap-3 text-ui text-soft">
                                    <span className="w-6 h-6 shrink-0 rounded-full bg-violet-500/15 text-violet-300 text-caption font-semibold flex items-center justify-center">{i + 1}</span>
                                    {step}
                                </li>
                            ))}
                        </ol>
                    </section>
                )}
            </div>

            {!canCreate && <p className="text-small text-muted">Only team leads and admins can start a workspace from a template.</p>}

            {isUsing && (
                <CreateProjectModal template={template} initialDepartmentId={departmentId} onClose={() => setIsUsing(false)} />
            )}
        </TemplatePageShell>
    )
}
