import PlanetLoader from "../../components/PlanetLoader"
import { Button, EmptyState, InfoTip } from "../../components/ui"
import useWorkspaceRows from "../useWorkspaceRows"
import useRecordRoute from "../useRecordRoute"
import {
    campaignBudgetRows, campaignPerformanceRows, totalsByCurrency, recordStats, formatMoney, formatPercent, formatCount,
} from "../campaignMetrics"
import { recordTypeOf } from "../templateEngine"
import { FieldValue } from "./TemplateParts"
import { PageCard } from "./RecordPageParts"

const th = "px-4 py-2 font-medium whitespace-nowrap"
const td = "px-4 py-2.5 whitespace-nowrap"

function Loading() {
    return <div className="flex items-center justify-center py-16 text-sm text-muted"><PlanetLoader className="text-[16px] mr-2" />Loading…</div>
}

function useCampaignRows(projectId) {
    const state = useWorkspaceRows(projectId)
    const failed = state.error && <EmptyState isFramed isError icon="error" title={state.error} action={<Button size="sm" icon="refresh" onClick={state.reload}>Try again</Button>} />
    return { ...state, failed }
}

/** The landing page's stat cards over every campaign (a records tab's `stats`) */
export function RecordStatsRow({ projectId, recordTypeKey, stats }) {
    const { isLoading, rows } = useWorkspaceRows(projectId)
    const counts = recordStats(stats, recordTypeKey, rows)
    return (
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
            {counts.map((stat) => (
                <div key={stat.label} className="flex items-center gap-3 rounded-xl border border-line bg-panel p-4">
                    <span className="w-10 h-10 shrink-0 rounded-lg bg-accent/10 text-accent-ink flex items-center justify-center">
                        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{stat.icon}</span>
                    </span>
                    <div className="min-w-0">
                        <p className="text-hero font-semibold text-white leading-none">{isLoading ? "…" : stat.count}</p>
                        <p className="text-small text-soft mt-1">{stat.label}</p>
                        {stat.note && <p className="text-caption text-faint">{stat.note}</p>}
                    </div>
                </div>
            ))}
        </div>
    )
}

const CampaignLink = ({ campaign, onOpen }) => (
    <button type="button" className="text-white font-medium hover:underline underline-offset-2 cursor-pointer text-left" onClick={() => onOpen(campaign.id)}>{campaign.title}</button>
)

/** Budget across campaigns: one row each in its own currency, totals per currency */
export function WorkspaceBudgetTab({ projectId, definition }) {
    const route = useRecordRoute()
    const { isLoading, rows, failed } = useCampaignRows(projectId)
    if (isLoading) return <Loading />
    if (failed) return failed
    const lines = campaignBudgetRows(rows)
    if (lines.length === 0) return <EmptyState isFramed icon="account_balance_wallet" title="No campaigns yet." description="Budgets appear here once campaigns are added." />
    const statusField = recordTypeOf(definition, "campaign")?.fields.find((f) => f.key === "status")
    const totals = totalsByCurrency(lines)

    return (
        <PageCard className="!p-0 overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full text-left text-ui">
                    <thead className="text-caption text-muted">
                        <tr>
                            <th scope="col" className={th}>Campaign</th><th scope="col" className={th}>Status</th>
                            <th scope="col" className={`${th} text-right`}>Budget</th><th scope="col" className={`${th} text-right`}>Spent</th>
                            <th scope="col" className={`${th} text-right`}>Remaining</th><th scope="col" className={th}><span className="inline-flex items-center gap-1">Spend rate<InfoTip topic="campaign-spend-rate" size="sm" /></span></th>
                        </tr>
                    </thead>
                    <tbody>
                        {lines.map((l) => (
                            <tr key={l.campaign.id} className="border-t border-line/60 text-soft hover:bg-raised/60">
                                <td className={td}><CampaignLink campaign={l.campaign} onOpen={route.open} /></td>
                                <td className={td}>{statusField && <FieldValue field={statusField} value={l.campaign.status} />}</td>
                                <td className={`${td} text-right tabular-nums`}>{formatMoney(l.budget, l.currency)}</td>
                                <td className={`${td} text-right tabular-nums`}>{formatMoney(l.spent, l.currency)}</td>
                                <td className={`${td} text-right tabular-nums ${l.isOverspent ? "text-danger" : ""}`}>{formatMoney(l.remaining, l.currency)}</td>
                                <td className={td}>
                                    <span className="flex items-center gap-2">
                                        <span className="w-24 h-2 rounded-full bg-line overflow-hidden" aria-hidden="true">
                                            <span className={`block h-full rounded-full ${l.isOverspent ? "bg-danger" : "bg-accent"}`} style={{ width: `${Math.min(100, l.spendRate ?? 0)}%` }} />
                                        </span>
                                        <span className="tabular-nums">{formatPercent(l.spendRate === null ? null : Math.round(l.spendRate))}</span>
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                    <tfoot>
                        {totals.map((t) => (
                            <tr key={t.currency} className="border-t border-line text-white font-semibold">
                                <td className={td}>Total ({t.currency})</td><td />
                                <td className={`${td} text-right tabular-nums`}>{formatMoney(t.budget, t.currency)}</td>
                                <td className={`${td} text-right tabular-nums`}>{formatMoney(t.spent, t.currency)}</td>
                                <td className={`${td} text-right tabular-nums`}>{formatMoney(t.budget - t.spent, t.currency)}</td><td />
                            </tr>
                        ))}
                    </tfoot>
                </table>
            </div>
            <p className="px-4 py-3 border-t border-line text-caption text-faint">Each campaign keeps its own currency; totals are per currency, never converted.</p>
        </PageCard>
    )
}

/** Results across campaigns: totals and the agreed rates per campaign */
export function WorkspacePerformanceTab({ projectId }) {
    const route = useRecordRoute()
    const { isLoading, rows, failed } = useCampaignRows(projectId)
    if (isLoading) return <Loading />
    if (failed) return failed
    const lines = campaignPerformanceRows(rows)
    if (lines.length === 0) return <EmptyState isFramed icon="insights" title="No campaigns yet." description="Results appear here once campaigns record performance." />
    const metrics = ["impressions", "reach", "clicks", "leads", "conversions"]

    return (
        <PageCard className="!p-0 overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full text-left text-ui">
                    <thead className="text-caption text-muted">
                        <tr>
                            <th scope="col" className={th}>Campaign</th>
                            {metrics.map((m) => <th key={m} scope="col" className={`${th} text-right capitalize`}>{m}</th>)}
                            <th scope="col" className={`${th} text-right`}>Revenue</th>
                            <th scope="col" className={`${th} text-right`}><span className="inline-flex items-center gap-1">Conversion rate<InfoTip topic="campaign-conversion-rate" size="sm" /></span></th>
                            <th scope="col" className={`${th} text-right`}><span className="inline-flex items-center gap-1">Cost per lead<InfoTip topic="campaign-cost-per-lead" size="sm" /></span></th>
                            <th scope="col" className={`${th} text-right`}><span className="inline-flex items-center gap-1">ROI<InfoTip topic="campaign-roi" size="sm" /></span></th>
                        </tr>
                    </thead>
                    <tbody>
                        {lines.map((l) => (
                            <tr key={l.campaign.id} className="border-t border-line/60 text-soft hover:bg-raised/60">
                                <td className={td}><CampaignLink campaign={l.campaign} onOpen={route.open} /></td>
                                {metrics.map((m) => <td key={m} className={`${td} text-right tabular-nums`}>{formatCount(l.totals[m])}</td>)}
                                <td className={`${td} text-right tabular-nums`}>{formatMoney(l.totals.revenue, l.currency)}</td>
                                <td className={`${td} text-right tabular-nums`}>{formatPercent(l.conversionRate)}</td>
                                <td className={`${td} text-right tabular-nums`}>{formatMoney(l.costPerLead, l.currency)}</td>
                                <td className={`${td} text-right tabular-nums`}>{formatPercent(l.roi)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <p className="px-4 py-3 border-t border-line text-caption text-faint">
                Conversion rate = conversions ÷ clicks; cost per lead = spent ÷ leads; ROI = (revenue − spent) ÷ spent. N/A when there&apos;s nothing to divide by.
            </p>
        </PageCard>
    )
}
