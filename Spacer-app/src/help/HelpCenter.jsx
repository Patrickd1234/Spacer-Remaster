import { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { GeneralShell } from "../general/GeneralParts"
import { Button, EmptyState, PageHeader } from "../components/ui"
import { HELP_GROUPS, helpTopic, searchTopics, topicsInGroup } from "./helpTopics"

const topicAnchor = (id) => `topic-${id}`
const groupAnchor = (id) => `help-${id}`
const scrollToId = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })

/**
 * The Help page (/help): every topic the ⓘ popovers use, with the longer
 * explanation, grouped by feature. ?topic= (the popovers' Learn more link)
 * scrolls to that topic and marks it.
 */
export default function HelpCenter() {
    const [searchParams] = useSearchParams()
    const [query, setQuery] = useState("")
    const selectedId = helpTopic(searchParams.get("topic"))?.id ?? null
    const shown = searchTopics(query)
    const groups = HELP_GROUPS.map((group) => ({ ...group, topics: topicsInGroup(group.id, shown) })).filter((g) => g.topics.length > 0)

    useEffect(() => {
        if (selectedId) document.getElementById(topicAnchor(selectedId))?.scrollIntoView({ block: "center" })
    }, [selectedId])

    return (
        <GeneralShell page="Help" section={null} icon="help">
            <PageHeader
                title="Help"
                description="What Spacer's features do, and how the numbers on its pages are worked out."
                actions={(
                    <label className="relative block w-full sm:w-72">
                        <span className="sr-only">Search help</span>
                        <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-[18px] text-faint pointer-events-none" aria-hidden="true">search</span>
                        <input
                            type="search"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search, e.g. ROI or burndown"
                            className="w-full h-9 rounded-lg border border-line bg-field pl-9 pr-3 text-ui text-white placeholder:text-faint focus:outline-none focus:border-accent-ink/60"
                        />
                    </label>
                )}
            />

            <div className="grid grid-cols-1 lg:grid-cols-[13rem_minmax(0,1fr)] gap-8 items-start">
                <nav aria-label="Help topics" className="hidden lg:block sticky top-20">
                    <ul className="space-y-0.5">
                        {HELP_GROUPS.map((group) => {
                            const count = groups.find((g) => g.id === group.id)?.topics.length ?? 0
                            return (
                                <li key={group.id}>
                                    <button
                                        type="button"
                                        disabled={count === 0}
                                        onClick={() => scrollToId(groupAnchor(group.id))}
                                        className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-ui text-soft hover:text-white hover:bg-raised transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-default disabled:hover:bg-transparent"
                                    >
                                        <span className="material-symbols-outlined text-[18px] text-muted" aria-hidden="true">{group.icon}</span>
                                        <span className="flex-1 text-left truncate">{group.label}</span>
                                        <span className="text-caption text-faint tabular-nums">{count}</span>
                                    </button>
                                </li>
                            )
                        })}
                    </ul>
                </nav>

                <div className="space-y-8 min-w-0">
                    {groups.length === 0 ? (
                        <EmptyState
                            isFramed
                            icon="search_off"
                            title="No help topics match."
                            description="Try another word, such as KPI, sprint or budget."
                            action={<Button size="sm" onClick={() => setQuery("")}>Clear search</Button>}
                        />
                    ) : groups.map((group) => (
                        <section key={group.id} id={groupAnchor(group.id)} aria-labelledby={`${groupAnchor(group.id)}-title`} className="scroll-mt-24">
                            <h2 id={`${groupAnchor(group.id)}-title`} className="flex items-center gap-2 text-large font-semibold text-white mb-3">
                                <span className="material-symbols-outlined text-[20px] text-muted" aria-hidden="true">{group.icon}</span>
                                {group.label}
                            </h2>
                            <div className="rounded-xl border border-line bg-panel divide-y divide-line overflow-hidden">
                                {group.topics.map((topic) => <HelpArticle key={topic.id} topic={topic} isSelected={topic.id === selectedId} />)}
                            </div>
                        </section>
                    ))}
                </div>
            </div>
        </GeneralShell>
    )
}

function HelpArticle({ topic, isSelected }) {
    return (
        <article
            id={topicAnchor(topic.id)}
            aria-current={isSelected ? "true" : undefined}
            className={`relative px-5 py-4 scroll-mt-24 ${isSelected ? "bg-accent/5" : ""}`}
        >
            {isSelected && <span className="absolute left-0 top-3 bottom-3 w-0.5 rounded-full bg-accent-ink" aria-hidden="true" />}
            <h3 className="text-body font-semibold text-white">{topic.title}</h3>
            <p className="mt-1 text-ui text-soft max-w-3xl">{topic.short}</p>
            {topic.formula && (
                <p className="mt-2.5 inline-flex rounded-md border border-line bg-field px-2.5 py-1 text-small text-soft tabular-nums">{topic.formula}</p>
            )}
            {topic.details?.map((line) => <p key={line} className="mt-2 text-ui text-muted max-w-3xl">{line}</p>)}
            <p className="mt-3 flex items-center gap-1.5 text-caption text-faint">
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">location_on</span>
                {topic.where}
            </p>
        </article>
    )
}
