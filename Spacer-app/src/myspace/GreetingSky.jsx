// The sun or moon beside the My Space greeting, drawn for the time of day
// (skyClock.js): the sun brightest at noon, fading and turning orange through
// the afternoon, then turning into a crescent moon around 6 pm that grows to a
// full, glowing moon at midnight and wanes back into the rising sun. One disc
// does both: the sun fades into the moon, the rays draw in and the moon's dark
// side slides across it. The moon is coloured and shaded like the big moon in
// the page background (the --space-rock, -shade and -light roles). It updates
// every minute; colours follow light and dark mode (index.css).
import { useEffect, useId, useState } from "react"
import { skyAt } from "./skyClock"

const MINUTE_MS = 60 * 1000
const CENTER = 20
const RADIUS = 10.5

// The current time, refreshed every minute
function useNow() {
    const [now, setNow] = useState(() => new Date())
    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), MINUTE_MS)
        return () => clearInterval(timer)
    }, [])
    return now
}

// The big background moon's craters (index.css, body.orbit-app: a 58px moon),
// scaled to this one: [x, y, radius] from the centre
const BIG_MOON_RADIUS = 58
const CRATERS = [[-18, 10, 11], [16, -22, 7], [22, 24, 5], [-6, -32, 4], [-30, -10, 3]]
    .map(([x, y, r]) => [x, y, r].map((v) => (v * RADIUS) / BIG_MOON_RADIUS))

const lerp = (from, to, t) => from + (to - from) * t
const percent = (t) => `${Math.round(t * 100)}%`

// Short, rounded rays from just outside the disc; longer at noon, drawn in at dusk
function sunRays(length) {
    const inner = RADIUS + 2.4
    const outer = inner + length
    return Array.from({ length: 8 }, (_, i) => {
        const angle = (i * Math.PI) / 4
        const point = (r) => `${(CENTER + r * Math.cos(angle)).toFixed(2)} ${(CENTER + r * Math.sin(angle)).toFixed(2)}`
        return `M${point(inner)} L${point(outer)}`
    }).join(" ")
}

// Where the moon's dark side sits: off the disc (a full disc) by day and at
// midnight, a thin crescent around 6 pm and 6 am. Waxing in the evening (lit
// on the right), waning after midnight (lit on the left).
function shadowCenterX(sky) {
    const moonOffset = RADIUS * (0.6 + 1.55 * sky.moonStrength)
    const offset = lerp(moonOffset, RADIUS * 2.3, sky.sunShare)
    return sky.isMorning ? CENTER + offset : CENTER - offset
}

export default function GreetingSky() {
    const sky = skyAt(useNow())
    // useId can contain ":" or "«»", which break url(#…) references
    const id = `sky${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
    const sun = sky.sunShare
    const moon = 1 - sun
    // --sun-mix: the sun's colour, orange low to pale gold at noon
    const style = { "--sun-mix": percent(sky.sunStrength) }
    return (
        <svg
            viewBox="0 0 40 40"
            role="img"
            aria-label={sky.label}
            className="greeting-sky inline-block w-11 h-11 align-middle ml-1"
            style={style}
        >
            <defs>
                <radialGradient id={`${id}-sun-glow`}>
                    <stop offset="0%" className="sun-glow-stop" stopOpacity="0.7" />
                    <stop offset="100%" className="sun-glow-stop" stopOpacity="0" />
                </radialGradient>
                {/* The big background moon's shading: stronger in the middle, fading to the edge */}
                <radialGradient id={`${id}-moon-fill`}>
                    <stop offset="0%" className="moon-fill-stop moon-fill-stop--center" />
                    <stop offset="80%" className="moon-fill-stop moon-fill-stop--mid" />
                    <stop offset="97%" className="moon-fill-stop moon-fill-stop--edge" />
                </radialGradient>
                {/* Its soft sheen, top left */}
                <radialGradient id={`${id}-moon-sheen`}>
                    <stop offset="0%" className="moon-sheen-stop moon-sheen-stop--center" />
                    <stop offset="100%" className="moon-sheen-stop" stopOpacity="0" />
                </radialGradient>
                <radialGradient id={`${id}-moon-glow`}>
                    <stop offset="0%" className="moon-glow-stop" stopOpacity="0.6" />
                    <stop offset="100%" className="moon-glow-stop" stopOpacity="0" />
                </radialGradient>
                <mask id={`${id}-lit`}>
                    <rect width="40" height="40" fill="white" />
                    <circle cx={shadowCenterX(sky)} cy={CENTER} r={RADIUS + 0.5} fill="black" />
                </mask>
            </defs>

            {/* Glows: warm by day, cool by night */}
            {moon > 0 && (
                <circle cx={CENTER} cy={CENTER} r={10 + 8 * sky.moonStrength} fill={`url(#${id}-moon-glow)`} opacity={moon * (0.12 + 0.55 * sky.moonStrength)} className="sky-glow" />
            )}
            {sun > 0 && (
                <circle cx={CENTER} cy={CENTER} r={11 + 8 * sky.sunStrength} fill={`url(#${id}-sun-glow)`} opacity={sun * (0.25 + 0.6 * sky.sunStrength)} className="sky-glow" />
            )}

            {/* Rays draw in as the sun goes down */}
            {sun > 0 && (
                <path d={sunRays(sun * (1.8 + 3.4 * sky.sunStrength))} className="sun-ray" strokeWidth="1.7" strokeLinecap="round" opacity={sun * (0.35 + 0.6 * sky.sunStrength)} />
            )}

            {/* The moon's dark side, faint, so the whole moon still reads */}
            <circle cx={CENTER} cy={CENTER} r={RADIUS} className="moon-unlit" opacity={moon} />
            <g mask={`url(#${id}-lit)`}>
                <circle cx={CENTER} cy={CENTER} r={RADIUS} fill={`url(#${id}-moon-fill)`} opacity={moon} />
                <g className="moon-crater" opacity={moon}>
                    {CRATERS.map(([x, y, r]) => <circle key={`${x},${y}`} cx={CENTER + x} cy={CENTER + y} r={r} />)}
                </g>
                <circle cx={CENTER - 2.9} cy={CENTER - 2.9} r={7.2} fill={`url(#${id}-moon-sheen)`} opacity={moon} />
                {/* The sun's disc, over the moon as day comes */}
                <circle cx={CENTER} cy={CENTER} r={RADIUS} className="sun-disc" opacity={sun} />
                {/* A soft highlight that shows as the sun climbs */}
                <circle cx={CENTER - 2.4} cy={CENTER - 2.4} r={4.2} className="sun-highlight" opacity={sun * 0.45 * sky.sunStrength} />
            </g>
        </svg>
    )
}
