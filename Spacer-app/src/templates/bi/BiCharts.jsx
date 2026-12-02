import { useEffect, useRef, useState } from "react"

// Small SVG charts for the BI screens, in the style of the campaign trend
// chart: one axis, recessive grid, thin marks, a legend for two series, a
// readout on hover or focus. Values that are missing are gaps, never zero.
const BOX = { width: 720, height: 230, left: 72, right: 16, top: 16, bottom: 30 }

// Draws at the container's real width, so text stays its true size on any screen
function useChartWidth() {
    const ref = useRef(null)
    const [width, setWidth] = useState(BOX.width)
    useEffect(() => {
        const node = ref.current
        if (!node || typeof ResizeObserver === "undefined") return undefined
        const observer = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))))
        observer.observe(node)
        return () => observer.disconnect()
    }, [])
    return [ref, width]
}
const percentMax = (values) => Math.max(120, Math.ceil(Math.max(0, ...values) / 20) * 20 + 20)
const anchorOf = (i, count) => (count > 1 && i === 0 ? "start" : count > 1 && i === count - 1 ? "end" : "middle")
const SERIES_CLASS = ["fill-faint", "fill-accent"]

const niceMax = (max) => {
    if (max <= 0) return 1
    const step = 10 ** Math.floor(Math.log10(max))
    return Math.ceil(max / step) * step
}
const shortLabel = (text, count) => (count > 8 && text.length > 8 ? `${text.slice(0, 7)}…` : text)

function Legend({ series }) {
    return (
        <div className="flex flex-wrap gap-4 text-caption text-soft mb-2" aria-hidden="true">
            {series.map((s, i) => (
                <span key={s.label} className="inline-flex items-center gap-1.5">
                    <span className={`w-2.5 h-2.5 rounded-sm ${i === 0 ? "bg-faint" : "bg-accent"}`} />{s.label}
                </span>
            ))}
        </div>
    )
}

function Readout({ title, lines }) {
    return (
        <div className="absolute top-8 right-2 rounded-lg border border-line bg-raised px-3 py-2 text-small shadow-xl pointer-events-none">
            <p className="text-muted">{title}</p>
            {lines.map((line) => <p key={line} className="text-white font-semibold">{line}</p>)}
        </div>
    )
}

/**
 * Bars per group, one or two series (target in grey, actual in the accent).
 * items: [{ key, label, values: [number|null, ...] }]; series: [{ label }]
 */
// isPercent: achievement bars, scaled like the achievement line, with the dashed 100% target
// axisFormat: shorter values for the axis ("NGN 30M"); the readout uses format
export function GroupedBars({ items, series, format, axisFormat = format, label, isPercent = false }) {
    const [hover, setHover] = useState(null)
    const [boxRef, width] = useChartWidth()
    const all = items.flatMap((i) => i.values).filter((v) => v !== null && v !== undefined)
    const hasNegative = all.some((v) => v < 0)
    const max = isPercent ? percentMax(all) : niceMax(Math.max(0, ...all))
    const min = hasNegative ? -niceMax(Math.max(...all.map((v) => -v))) : 0
    const innerW = width - BOX.left - BOX.right
    const innerH = BOX.height - BOX.top - BOX.bottom
    const y = (v) => BOX.top + ((max - v) / (max - min)) * innerH
    const slot = innerW / Math.max(1, items.length)
    const barW = Math.max(4, Math.min(28, (slot - 12) / series.length - 2))
    const shown = hover === null ? null : items[hover]

    return (
        <div className="relative" ref={boxRef}>
            {series.length > 1 && <Legend series={series} />}
            <svg viewBox={`0 0 ${width} ${BOX.height}`} width={width} height={BOX.height} className="block max-w-full" role="img" aria-label={label} onMouseLeave={() => setHover(null)}>
                {(isPercent ? [max, 100, 0] : [max, (max + min) / 2, min]).map((t) => (
                    <g key={t}>
                        <line x1={BOX.left} x2={width - BOX.right} y1={y(t)} y2={y(t)} className={t === 0 ? "stroke-line-strong" : "stroke-line"} strokeWidth="1" />
                        <text x={BOX.left - 8} y={y(t) + 4} textAnchor="end" className="fill-muted" fontSize="11">{axisFormat(t)}</text>
                    </g>
                ))}
                {isPercent && <line x1={BOX.left} x2={width - BOX.right} y1={y(100)} y2={y(100)} className="stroke-line-strong" strokeWidth="1" strokeDasharray="4 4" />}
                {items.map((item, i) => {
                    const left = BOX.left + i * slot + (slot - series.length * (barW + 2)) / 2
                    return (
                        <g key={item.key}>
                            {item.values.map((v, s) => (v === null || v === undefined ? null : (
                                <rect key={s} x={left + s * (barW + 2)} y={Math.min(y(v), y(0))} width={barW} height={Math.max(1, Math.abs(y(v) - y(0)))} rx="3"
                                    className={series.length === 1 ? "fill-accent" : SERIES_CLASS[s]} opacity={hover === null || hover === i ? 1 : 0.55} />
                            )))}
                            <text x={BOX.left + i * slot + slot / 2} y={BOX.height - 10} textAnchor="middle" className="fill-muted" fontSize="11">{shortLabel(item.label, items.length)}</text>
                            <rect x={BOX.left + i * slot} y={BOX.top} width={slot} height={innerH} fill="transparent" tabIndex={0}
                                onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                                aria-label={`${item.label}: ${series.map((s, n) => `${s.label} ${item.values[n] === null ? "no data" : format(item.values[n])}`).join(", ")}`} />
                        </g>
                    )
                })}
            </svg>
            {shown && <Readout title={shown.label} lines={series.map((s, n) => `${s.label}: ${shown.values[n] === null ? "No data" : format(shown.values[n])}`)} />}
        </div>
    )
}

/** Achievement % over periods: a 2px line, dots, a dashed 100% reference; gaps where there's no data */
export function AchievementLine({ points, label }) {
    const [hover, setHover] = useState(null)
    const [boxRef, width] = useChartWidth()
    const values = points.map((p) => p.value).filter((v) => v !== null)
    const max = percentMax(values)
    const innerW = width - BOX.left - BOX.right
    const innerH = BOX.height - BOX.top - BOX.bottom
    const x = (i) => BOX.left + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW)
    const y = (v) => BOX.top + innerH - (Math.max(0, v) / max) * innerH
    let path = ""
    points.forEach((p, i) => {
        if (p.value === null) return
        path += `${path && points[i - 1]?.value !== null && i > 0 ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)} `
    })
    const shown = hover === null ? null : points[hover]
    const pct = (v) => `${Math.round(v)}%`

    return (
        <div className="relative" ref={boxRef}>
            <svg viewBox={`0 0 ${width} ${BOX.height}`} width={width} height={BOX.height} className="block max-w-full" role="img" aria-label={label} onMouseLeave={() => setHover(null)}>
                {[0, 100, max].map((t) => (
                    <g key={t}>
                        <line x1={BOX.left} x2={width - BOX.right} y1={y(t)} y2={y(t)} className="stroke-line" strokeWidth="1" />
                        <text x={BOX.left - 8} y={y(t) + 4} textAnchor="end" className="fill-muted" fontSize="11">{pct(t)}</text>
                    </g>
                ))}
                <line x1={BOX.left} x2={width - BOX.right} y1={y(100)} y2={y(100)} className="stroke-line-strong" strokeWidth="1" strokeDasharray="4 4" />
                <text x={BOX.left + 6} y={y(100) - 5} textAnchor="start" className="fill-muted" fontSize="10">Target (100%)</text>
                <path d={path} fill="none" className="stroke-accent" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                {points.map((p, i) => (
                    <g key={p.key}>
                        {p.value !== null && <circle cx={x(i)} cy={y(p.value)} r={hover === i ? 5 : 4} className="fill-accent stroke-panel" strokeWidth="2" />}
                        <text x={x(i)} y={BOX.height - 10} textAnchor={anchorOf(i, points.length)} className="fill-muted" fontSize="11">
                            {points.length <= 8 || i % Math.ceil(points.length / 8) === 0 ? shortLabel(p.label, points.length) : ""}
                        </text>
                        <rect x={x(i) - innerW / Math.max(2, points.length) / 2} y={BOX.top} width={innerW / Math.max(2, points.length)} height={innerH} fill="transparent" tabIndex={0}
                            onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                            aria-label={`${p.label}: ${p.value === null ? "no data" : pct(p.value)}`} />
                    </g>
                ))}
            </svg>
            {shown && <Readout title={shown.label} lines={[shown.value === null ? "No data" : `Achievement: ${pct(shown.value)}`, ...(shown.note ? [shown.note] : [])]} />}
        </div>
    )
}
