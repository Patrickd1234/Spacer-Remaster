import { useRecordRefs } from "./recordRefsContext"
import useKpiData from "./useKpiData"
import useRecordRoute from "../useRecordRoute"

export const filterClass = "h-8 rounded-lg border border-line bg-canvas px-2.5 text-small text-white focus:outline-none focus:border-accent-ink/50"
export const PERIOD_TYPES = [{ value: "month", label: "Monthly" }, { value: "quarter", label: "Quarterly" }, { value: "year", label: "Yearly" }, { value: "other", label: "Other periods" }]

/** KPIs, targets, actuals, periods and labels for a BI screen, with one loading and error state */
export function useBiData(projectId) {
    const refs = useRecordRefs()
    // Tabs stay mounted under a record page; reload when it opens or closes
    const { route } = useRecordRoute()
    const data = useKpiData(projectId, route ? `page:${route.id ?? route.type}` : "tabs")
    return {
        ...data,
        periods: refs.periods,
        openPeriods: refs.openPeriods,
        labels: refs.labels,
        refs,
        error: data.error || refs.error,
        isReady: data.hasLoaded && refs.isLoaded,
        reloadAll: () => { data.reload(); refs.reload() },
    }
}
