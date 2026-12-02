import { useState } from "react"
import { Button, EmptyState, InfoTip, SegmentedControl } from "../../components/ui"
import {
    budgetSummary, spendByCategory, performanceTotals, performanceByDate, conversionRate, costPerLead, roi,
    formatMoney, formatPercent, formatCount, PERFORMANCE_METRICS,
} from "../campaignMetrics"
import { valueText } from "../templateFormat"
import { barClass } from "../templateClasses"
import { FieldValue } from "./TemplateParts"
import { PageCard } from "./RecordPageParts"

const METRIC_LABELS = { impressions: "Impressions", reach: "Reach", clicks: "Clicks", leads: "Leads", conversions: "Conversions", revenue: "Revenue" }
const METRIC_ICONS = { impressions: "visibility", reach: "groups", clicks: "ads_click", leads: "trending_up", conversions: "target", revenue: "payments" }

function StatTile({ icon, value, label, tone = null, help = null }) {
    return (
        <div className="flex items-center gap-3 rounded-xl border border-line bg-panel p-4 min-w-0">
            <span className="w-10 h-10 shrink-0 rounded-lg bg-accent/10 text-accent-ink flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{icon}</span>
            </span>
            <div className="min-w-0">
                <p className={`text-title font-semibold leading-tight truncate ${tone === "danger" ? "text-danger" : "text-white"}`}>{value}</p>
                <p className="flex items-center gap-1 text-small text-muted">{label}{help && <InfoTip topic={help} size="sm" />}</p>
            </div>
        </div>
    )
}

const cell = "px-4 py-2.5 whitespace-nowrap"

/** A child records table with an Add button; a row opens the record in the side sheet */
function ChildTable({ title, icon, childType, rows, columns, footer = null, canAdd, onAdd, onOpen, addLabel }) {
    return (
        <PageCard icon={icon} title={title} className="overflow-hidden"
            action={canAdd && <Button size="sm" variant="primary" icon="add" onClick={onAdd}>{addLabel}</Button>}>
            {rows.length === 0 ? (
                <EmptyState icon={childType.icon} title={`No ${childType.plural.toLowerCase()} yet.`} />
            ) : (
                <div className="overflow-x-auto -mx-5 -mb-5 border-t border-line">
                    <table className="w-full text-left text-ui">
                        <thead className="text-caption text-muted">
                            <tr>{columns.map((c) => <th key={c.key} scope="col" className={`px-4 py-2 font-medium whitespace-nowrap ${c.isNumber ? "text-right" : ""}`}>{c.label}</th>)}</tr>
                        </thead>
                        <tbody>
                            {rows.map((row) => (
                                <tr key={row.id} className="border-t border-line/60 text-soft hover:bg-raised/60">
                                    {columns.map((c, i) => (
                                        <td key={c.key} className={`${cell} ${c.isNumber ? "text-right tabular-nums" : ""}`}>
                                            {i === 0
                                                ? <button type="button" className="text-white font-medium hover:underline underline-offset-2 cursor-pointer text-left" onClick={() => onOpen(row)}>{c.valueOf(row)}</button>
                                                : c.valueOf(row)}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                        {footer}
                    </table>
                </div>
            )}
        </PageCard>
    )
}

/**
 * A campaign's Budget tab (the design's budget screen): total, spent,
 * remaining and spend rate in the campaign's currency, budget against spend,
 * spend by category, and the expense records.
 */
export function CampaignBudgetView({ campaign, values, expenseType, expenses, peopleById, canAdd, onAdd, onOpen }) {
    const currency = values.currency
    const summary = budgetSummary(values.total_budget, expenses)
    const categories = spendByCategory(expenseType, expenses)
    const money = (n) => formatMoney(n, currency)
    const field = (key) => expenseType.fields.find((f) => f.key === key)
    const columns = [
        { key: "name", label: "Expense", valueOf: (r) => r.title },
        { key: "category", label: "Category", valueOf: (r) => <FieldValue field={field("category")} value={r.fields.category} /> },
        { key: "amount", label: "Amount", isNumber: true, valueOf: (r) => money(Number(r.fields.amount)) },
        { key: "date", label: "Date", valueOf: (r) => valueText({ type: "date" }, r.fields.expense_date) },
        { key: "by", label: "Added by", valueOf: (r) => peopleById.get(r.created_by)?.name ?? "—" },
    ]
    const spentShare = summary.budget ? Math.min(100, (summary.spent / summary.budget) * 100) : 0

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                <StatTile icon="account_balance_wallet" value={money(summary.budget)} label="Total budget" />
                <StatTile icon="payments" value={money(summary.spent)} label="Total spent" />
                <StatTile icon="savings" value={money(summary.remaining)} label="Remaining" tone={summary.isOverspent ? "danger" : null} />
                <StatTile icon="percent" value={formatPercent(summary.spendRate === null ? null : Math.round(summary.spendRate))} label="Spend rate" help="campaign-spend-rate" />
            </div>
            {summary.isOverspent && (
                <p role="status" className="text-small text-danger">Spending is {money(-summary.remaining)} over the budget.</p>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <PageCard icon="stacked_bar_chart" title="Budget vs Spend">
                    <div className="h-3 rounded-full bg-line overflow-hidden" role="img" aria-label={`${money(summary.spent)} spent of ${money(summary.budget)}`}>
                        <div className={`h-full rounded-full ${summary.isOverspent ? "bg-danger" : "bg-accent"}`} style={{ width: `${spentShare}%` }} />
                    </div>
                    <div className="flex justify-between mt-2 text-small text-muted"><span>{money(summary.spent)} spent</span><span>{money(summary.budget)}</span></div>
                </PageCard>
                <PageCard icon="donut_small" title="Spend by Category">
                    <ul className="space-y-2.5">
                        {categories.map((c) => (
                            <li key={c.value} className="grid grid-cols-[minmax(0,8rem)_1fr_auto] items-center gap-3 text-small">
                                <span className="text-soft truncate">{c.label}</span>
                                <span className="h-2 rounded-full bg-line overflow-hidden" aria-hidden="true">
                                    <span className={`block h-full rounded-full ${barClass(c.tone ?? "blue")}`} style={{ width: `${c.share}%` }} />
                                </span>
                                <span className="text-right text-white tabular-nums">{money(c.amount)} <span className="text-muted">({Math.round(c.share)}%)</span></span>
                            </li>
                        ))}
                    </ul>
                </PageCard>
            </div>
            <ChildTable
                title="Expense Records" icon="receipt_long" childType={expenseType} rows={expenses} columns={columns}
                canAdd={canAdd} onAdd={onAdd} onOpen={onOpen} addLabel="Add Expense"
                footer={expenses.length > 0 && (
                    <tfoot>
                        <tr className="border-t border-line text-white font-semibold">
                            <td className={cell}>Total spent</td><td /><td className={`${cell} text-right tabular-nums`}>{money(summary.spent)}</td><td /><td />
                        </tr>
                    </tfoot>
                )}
            />
            <p className="text-caption text-faint">Spend rate = spent ÷ budget. {campaign.title}&apos;s amounts are in {currency}.</p>
        </div>
    )
}

const CHART = { width: 720, height: 220, left: 48, right: 16, top: 16, bottom: 28 }

/** One metric over time: a 2px line, dots on each day, a readout of the day under the pointer */
function TrendChart({ series, metric, format }) {
    const [hover, setHover] = useState(null)
    const values = series.map((d) => d[metric])
    const max = Math.max(1, ...values)
    const innerW = CHART.width - CHART.left - CHART.right
    const innerH = CHART.height - CHART.top - CHART.bottom
    const x = (i) => CHART.left + (series.length === 1 ? innerW / 2 : (i / (series.length - 1)) * innerW)
    const y = (v) => CHART.top + innerH - (v / max) * innerH
    const path = series.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d[metric]).toFixed(1)}`).join(" ")
    const ticks = [0, max / 2, max]
    const shown = hover === null ? null : series[hover]

    return (
        <div className="relative">
            <svg viewBox={`0 0 ${CHART.width} ${CHART.height}`} className="w-full h-auto" role="img" aria-label={`${METRIC_LABELS[metric]} by reporting date`}
                onMouseLeave={() => setHover(null)}>
                {ticks.map((t) => (
                    <g key={t}>
                        <line x1={CHART.left} x2={CHART.width - CHART.right} y1={y(t)} y2={y(t)} className="stroke-line" strokeWidth="1" />
                        <text x={CHART.left - 8} y={y(t) + 4} textAnchor="end" className="fill-muted" fontSize="11">{format(Math.round(t))}</text>
                    </g>
                ))}
                {series.map((d, i) => (
                    <text key={d.date} x={x(i)} y={CHART.height - 8} textAnchor="middle" className="fill-muted" fontSize="11">
                        {series.length <= 8 || i % Math.ceil(series.length / 8) === 0 ? valueText({ type: "date" }, d.date).replace(/,? \d{4}$/, "") : ""}
                    </text>
                ))}
                <path d={path} fill="none" className="stroke-accent" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                {series.map((d, i) => (
                    <g key={d.date}>
                        {hover === i && <line x1={x(i)} x2={x(i)} y1={CHART.top} y2={CHART.top + innerH} className="stroke-line-strong" strokeWidth="1" />}
                        <circle cx={x(i)} cy={y(d[metric])} r={hover === i ? 5 : 4} className="fill-accent stroke-panel" strokeWidth="2" />
                        {/* A wide hit area per day, bigger than the dot */}
                        <rect x={x(i) - innerW / Math.max(2, series.length) / 2} y={CHART.top} width={innerW / Math.max(2, series.length)} height={innerH}
                            fill="transparent" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0}
                            aria-label={`${valueText({ type: "date" }, d.date)}: ${format(d[metric])}`} />
                    </g>
                ))}
            </svg>
            {shown && (
                <div className="absolute top-2 right-2 rounded-lg border border-line bg-raised px-3 py-2 text-small shadow-xl pointer-events-none">
                    <p className="text-muted">{valueText({ type: "date" }, shown.date)}</p>
                    <p className="text-white font-semibold">{METRIC_LABELS[metric]}: {format(shown[metric])}</p>
                </div>
            )}
        </div>
    )
}

/**
 * A campaign's Performance tab (the design's performance screen): totals,
 * one metric's trend at a time, the agreed rates (worked out, not stored),
 * and the channel records.
 */
export function CampaignPerformanceView({ values, performanceType, records, spent, peopleById, canAdd, onAdd, onOpen }) {
    const [metric, setMetric] = useState("impressions")
    const currency = values.currency
    const totals = performanceTotals(records)
    const series = performanceByDate(records)
    const format = (n) => (metric === "revenue" ? formatMoney(n, currency) : formatCount(n))
    const field = (key) => performanceType.fields.find((f) => f.key === key)
    const columns = [
        { key: "date", label: "Reporting date", valueOf: (r) => valueText({ type: "date" }, r.fields.reporting_date ?? r.title) },
        { key: "channel", label: "Channel", valueOf: (r) => <FieldValue field={field("channel")} value={r.fields.channel} /> },
        ...PERFORMANCE_METRICS.map((m) => ({ key: m, label: METRIC_LABELS[m], isNumber: true, valueOf: (r) => (m === "revenue" ? formatMoney(r.fields[m] ?? null, currency) : formatCount(r.fields[m])) })),
        { key: "by", label: "Recorded by", valueOf: (r) => peopleById.get(r.created_by)?.name ?? "—" },
    ]
    const rates = [
        { label: "Conversion rate", value: formatPercent(conversionRate(totals)), how: "conversions ÷ clicks", help: "campaign-conversion-rate" },
        { label: "Cost per lead", value: formatMoney(costPerLead(spent, totals), currency), how: "spent ÷ leads", help: "campaign-cost-per-lead" },
        { label: "Return on spend (ROI)", value: formatPercent(roi(spent, totals)), how: "(revenue − spent) ÷ spent", help: "campaign-roi" },
        { label: "Spent so far", value: formatMoney(spent, currency), how: "from the Budget tab" },
    ]

    return (
        <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3">
                {PERFORMANCE_METRICS.map((m) => (
                    <StatTile key={m} icon={METRIC_ICONS[m]} label={METRIC_LABELS[m]} value={m === "revenue" ? formatMoney(totals[m], currency) : formatCount(totals[m])} />
                ))}
            </div>
            <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_300px] gap-4">
                <PageCard icon="show_chart" title="Performance Trend"
                    action={(
                        <SegmentedControl label="Metric" value={metric} onChange={setMetric}
                            items={["impressions", "reach", "clicks", "leads", "conversions"].map((m) => ({ id: m, label: METRIC_LABELS[m] }))} />
                    )}>
                    {series.length === 0 ? <p className="text-small text-muted">No data yet. Record performance to see the trend.</p> : <TrendChart series={series} metric={metric} format={format} />}
                </PageCard>
                <PageCard icon="calculate" title="Key Figures">
                    <dl className="space-y-3">
                        {rates.map((r) => (
                            <div key={r.label}>
                                <dt className="flex items-center gap-1 text-small text-muted">{r.label}{r.help && <InfoTip topic={r.help} size="sm" />}</dt>
                                <dd className="text-large font-semibold text-white">{r.value}</dd>
                                <dd className="text-caption text-faint">{r.how}</dd>
                            </div>
                        ))}
                    </dl>
                    <p className="text-caption text-faint mt-4">N/A when there's nothing to divide by. Formulas agreed 1 Dec 2026.</p>
                </PageCard>
            </div>
            <ChildTable title="Performance Records" icon="table_rows" childType={performanceType} rows={records} columns={columns}
                canAdd={canAdd} onAdd={onAdd} onOpen={onOpen} addLabel="Record Performance" />
        </div>
    )
}
