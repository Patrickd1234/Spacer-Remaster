import { useEffect, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { useRole } from "../RoleContext"
import PlanetLoader from "../components/PlanetLoader"
import { Button, Chip, EmptyState, InfoTip, PageHeader } from "../components/ui"
import CreateProjectModal from "../partials/CreateProjectModal"
import { fetchTemplates } from "./templatesData"
import { TEMPLATE_TEAMS, teamLabel, templatesForTeam } from "./templateFormat"
import { TemplateIcon, TemplatePageShell, ToneChip } from "./components/TemplateParts"

// Template gallery (docs/TEMPLATES.md, "The flow"): the team chips filter;
// a card opens the preview; Use template opens Create Project with the
// template chosen. Planned templates show as Coming soon. ?team= picks the
// chips, ?department= the department Use template starts with.
export default function TemplatesGallery() {
    const { canAnywhere } = useRole()
    const [searchParams, setSearchParams] = useSearchParams()
    const team = searchParams.get("team") || "all"
    const departmentId = searchParams.get("department")
    const [reloadKey, setReloadKey] = useState(0)
    const [loaded, setLoaded] = useState({ key: null, templates: [], error: null })
    const [usingTemplate, setUsingTemplate] = useState(null)
    const canCreate = canAnywhere("project.create")

    useEffect(() => {
        let active = true
        fetchTemplates().then(({ data, error }) => { if (active) setLoaded({ key: reloadKey, templates: data, error }) })
        return () => { active = false }
    }, [reloadKey])
    const state = { ...loaded, isLoading: loaded.key !== reloadKey }
    const load = () => setReloadKey((k) => k + 1)

    const setTeam = (value) => setSearchParams((prev) => {
        const next = new URLSearchParams(prev)
        if (value === "all") next.delete("team")
        else next.set("team", value)
        return next
    }, { replace: true })

    const shown = templatesForTeam(state.templates, team)
    const previewLink = (key) => `/templates/${encodeURIComponent(key)}${departmentId ? `?department=${encodeURIComponent(departmentId)}` : ""}`

    return (
        <TemplatePageShell>
            <PageHeader
                title="Templates"
                meta={<InfoTip topic="templates" />}
                description="Start a workspace from a template. Each one comes with its own tables, fields and board."
            >
                <div role="group" aria-label="Filter by team" className="flex flex-wrap gap-2">
                    {TEMPLATE_TEAMS.map((t) => (
                        <Chip key={t.value} isActive={team === t.value} onClick={() => setTeam(t.value)}>{t.label}</Chip>
                    ))}
                </div>
            </PageHeader>

            {state.isLoading ? (
                <div className="flex items-center justify-center py-16 text-sm text-muted">
                    <PlanetLoader className="text-[16px] mr-2" />
                    Loading templates…
                </div>
            ) : state.error ? (
                <EmptyState isFramed isError icon="error" title={state.error} action={<Button size="sm" icon="refresh" onClick={load}>Try again</Button>} />
            ) : shown.length === 0 ? (
                <EmptyState isFramed icon="dashboard_customize" title="No templates for this team yet." />
            ) : (
                <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                    {shown.map((template) => {
                        const isAvailable = template.state === "available"
                        return (
                            <li key={template.key} className={`flex flex-col rounded-xl border border-line bg-panel p-5 ${isAvailable ? "" : "opacity-70"}`}>
                                <div className="flex items-start gap-3">
                                    <TemplateIcon icon={template.icon} />
                                    <div className="min-w-0 flex-1">
                                        <h2 className="text-body font-semibold text-white leading-snug">
                                            {isAvailable
                                                ? <Link to={previewLink(template.key)} className="hover:underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-ink/50 rounded">{template.name}</Link>
                                                : template.name}
                                        </h2>
                                        <p className="text-caption text-muted mt-0.5">{teamLabel(template.team)}</p>
                                    </div>
                                    {!isAvailable && <ToneChip tone="muted">Coming soon</ToneChip>}
                                </div>
                                <p className="text-ui text-soft mt-3 flex-1">{template.summary}</p>
                                {isAvailable && (
                                    <div className="flex flex-wrap gap-2 mt-4">
                                        <Button size="sm" icon="visibility" to={previewLink(template.key)}>Preview</Button>
                                        {canCreate && (
                                            <Button size="sm" variant="primary" icon="add" onClick={() => setUsingTemplate(template)}>Use template</Button>
                                        )}
                                    </div>
                                )}
                            </li>
                        )
                    })}
                </ul>
            )}

            {!state.isLoading && !canCreate && state.templates.length > 0 && (
                <p className="text-small text-muted">Only team leads and admins can start a workspace from a template.</p>
            )}

            {usingTemplate && (
                <CreateProjectModal
                    template={usingTemplate}
                    initialDepartmentId={departmentId}
                    onClose={() => setUsingTemplate(null)}
                />
            )}
        </TemplatePageShell>
    )
}
