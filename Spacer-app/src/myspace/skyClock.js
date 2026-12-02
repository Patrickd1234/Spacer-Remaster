// What the sky icon beside the My Space greeting shows at a given time
// (GreetingSky.jsx). The sun is at its brightest at noon and fades as the
// afternoon goes on; around 6 pm it hands over to the moon, which grows from a
// thin crescent to full at midnight, then wanes and hands back to the rising
// sun around 6 am.

// How wide the sun-to-moon handover is, on the day curve below (0 at 6:00 and
// 18:00): about an hour and a half either side
const HANDOVER = 0.35

const clamp = (value) => Math.min(1, Math.max(0, value))

// 0 below `from`, 1 above `to`, an S-curve in between
const smoothstep = (from, to, value) => {
    const t = clamp((value - from) / (to - from))
    return t * t * (3 - 2 * t)
}

const round = (value) => Math.round(value * 1000) / 1000

/**
 * @param {Date} date the time to draw (local time)
 * @returns {{
 *   sunShare: number,     // 0..1, how much of the icon is the sun (the rest is the moon)
 *   sunStrength: number,  // 0..1, 1 at noon, 0 from 6 pm to 6 am
 *   moonStrength: number, // 0..1, 1 at midnight, 0 from 6 am to 6 pm
 *   isMorning: boolean,   // 3:00 to noon: the moon is waning (lit on the left)
 *   label: string,        // what it shows, for screen readers
 * }}
 */
export function skyAt(date) {
    const hours = date.getHours() + date.getMinutes() / 60
    // 1 at noon, -1 at midnight, 0 at 6:00 and 18:00
    const day = Math.cos(((hours - 12) / 24) * 2 * Math.PI)
    const sunShare = round(smoothstep(-HANDOVER, HANDOVER, day))
    const sunStrength = round(clamp(day))
    const moonStrength = round(clamp(-day))
    const isMorning = hours >= 3 && hours < 12
    return { sunShare, sunStrength, moonStrength, isMorning, label: labelFor(sunShare, sunStrength, moonStrength, isMorning) }
}

function labelFor(sunShare, sunStrength, moonStrength, isMorning) {
    if (sunShare >= 0.5) {
        if (sunStrength >= 0.85) return "The midday sun, at its brightest"
        if (sunStrength >= 0.35) return "The sun"
        return isMorning ? "The rising sun" : "The setting sun"
    }
    if (moonStrength >= 0.85) return "A full moon, at its brightest"
    if (moonStrength >= 0.35) return "The moon"
    return isMorning ? "A fading crescent moon" : "A thin crescent moon, rising"
}
