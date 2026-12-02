import { IconButton, InfoTip } from "../../components/ui"
import { optionOf } from "../templateEngine"
import { valueText } from "../templateFormat"
import { ToneChip } from "../components/TemplateParts"
import { statusMeta } from "./kpiMetrics"
import { formatKpiValue, formatVariance, formatPercent } from "./kpiTable"

const COLUMNS = [
    { key: "name", label: "KPI" },
    { key: null, label: "Business unit" },
    { key: "category", label: "Category" },
    { key: "period", label: "Period" },
    { key: "target", label: "Target", isNumber: true },
    { key: "actual", label: "Actual", isNumber: true, help: "kpi-actual" },
    { key: "variance", label: "Variance", isNumber: true, help: "kpi-variance" },
    { key: "achievement", label: "Achievement", isNumber: true, help: "kpi-achievement" },
    { key: "status", label: "Status", help: "kpi-status" },
    { key: "updated", label: "Owner / Updated" },
]
const ariaSort = (sort, key) => (sort?.key === key ? (sort.ascending ? "ascending" : "descending") : "none")
const varianceTone = (isGood) => (isGood === null ? "text-soft" : isGood ? "text-success" : "text-danger")

export function KpiStatusChip({ status }) {
    const meta = statusMeta(status)
    return <ToneChip tone={meta.tone}>{meta.label}</ToneChip>
}

function SortHeader({ column, sort, onSort }) {
    const align = column.isNumber ? "text-right" : ""
    if (!column.key) return <th scope="col" className={`px-3 py-2 font-medium whitespace-nowrap ${align}`}>{column.label}</th>
    return (
        <th scope="col" aria-sort={ariaSort(sort, column.key)} className={`px-3 py-2 font-medium whitespace-nowrap ${align}`}>
            <span className="inline-flex items-center gap-0.5">
                <button type="button" className="inline-flex items-center gap-1 hover:text-white cursor-pointer" onClick={() => onSort(column.key)}>
                    {column.label}
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        {sort?.key === column.key ? (sort.ascending ? "arrow_upward" : "arrow_downward") : "unfold_more"}
                    </span>
                </button>
                {column.help && <InfoTip topic={column.help} size="sm" />}
            </span>
        </th>
    )
}

/**
 * The KPI register's table: one row per KPI and period (kpiTable.kpiRows).
 * Actions: set the target, record an actual (owner or manager only).
 */
export default function KpiRegisterTable({ rows, kpiType, labels, peopleById, sort, onSort, onOpen, onSetTarget, onRecordActual, canEdit, canRecord }) {
    const category = kpiType.fields.find((f) => f.key === "category")
    return (
        <table className="w-full text-left text-ui">
            <thead className="text-caption text-muted">
                <tr>
                    {COLUMNS.map((c) => <SortHeader key={c.label} column={c} sort={sort} onSort={onSort} />)}
                    {/* Stays in view when the table scrolls sideways */}
                    <th scope="col" className="sticky right-0 bg-panel px-3 py-2 font-medium"><span className="sr-only">Actions</span></th>
                </tr>
            </thead>
            <tbody>
                {rows.map((row) => {
                    const { kpi } = row
                    const option = optionOf(category, kpi.fields?.category)
                    return (
                        <tr key={kpi.id} className="group border-t border-line/60 text-soft hover:bg-raised/60">
                            <td className="px-3 py-2.5 max-w-[240px]">
                                <button type="button" className="block text-left text-white font-medium hover:underline underline-offset-2 cursor-pointer truncate max-w-full" onClick={() => onOpen(kpi)}>{kpi.title}</button>
                                <span className="text-caption text-muted">{kpi.record_key}</span>
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap max-w-[160px] truncate">{labels.get(kpi.fields?.business_unit) ?? "—"}</td>
                            <td className="px-3 py-2.5 whitespace-nowrap">{option ? <ToneChip tone={option.tone}>{option.label}</ToneChip> : "—"}</td>
                            <td className="px-3 py-2.5 whitespace-nowrap">{row.period?.title ?? <span className="text-faint">No data yet</span>}</td>
                            <td className="px-3 py-2.5 whitespace-nowrap text-right tabular-nums">{formatKpiValue(kpi, row.target)}</td>
                            <td className="px-3 py-2.5 whitespace-nowrap text-right tabular-nums text-white">{formatKpiValue(kpi, row.actual)}</td>
                            <td className={`px-3 py-2.5 whitespace-nowrap text-right tabular-nums ${varianceTone(row.isGood)}`}>{formatVariance(kpi, row.variance)}</td>
                            <td className="px-3 py-2.5 whitespace-nowrap text-right tabular-nums">{formatPercent(row.achievement)}</td>
                            <td className="px-3 py-2.5 whitespace-nowrap"><KpiStatusChip status={row.status} /></td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                                <span className="block text-soft">{peopleById.get(kpi.owner_id)?.name ?? "—"}</span>
                                {row.updatedAt && <span className="text-caption text-muted">{valueText({ type: "date" }, row.updatedAt.slice(0, 10))}</span>}
                            </td>
                            <td className="sticky right-0 bg-panel group-hover:bg-raised px-2 py-2.5 whitespace-nowrap text-right shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.5)]">
                                {canEdit && <IconButton icon="flag" size="sm" label={`Set ${kpi.title}'s target`} onClick={() => onSetTarget(row)} />}
                                {canRecord(kpi) && <IconButton icon="edit_note" size="sm" label={`Record ${kpi.title}'s actual`} onClick={() => onRecordActual(row)} />}
                            </td>
                        </tr>
                    )
                })}
            </tbody>
        </table>
    )
}
