// Class names for template screens: status chip and bar colours by the tone a
// definition gives an option, and form inputs. Kept out of the component
// files so those export components only (fast refresh).

// Light mode switches these tokens by itself; violet has its own light-mode ink
const TONE_CLASSES = {
    green: "bg-success/15 text-success",
    blue: "bg-info/15 text-info",
    purple: "bg-violet-500/15 text-violet-300",
    amber: "bg-warning/15 text-warning",
    red: "bg-danger/15 text-danger",
    muted: "bg-line text-soft",
}

// The same tones as solid bars (charts)
const BAR_CLASSES = {
    green: "bg-success",
    blue: "bg-info",
    purple: "bg-violet-400",
    amber: "bg-warning",
    red: "bg-danger",
    muted: "bg-line-strong",
}

export const toneClass = (tone) => TONE_CLASSES[tone] ?? TONE_CLASSES.muted
export const barClass = (tone) => BAR_CLASSES[tone] ?? BAR_CLASSES.muted

export const inputClass = (hasError) =>
    `w-full bg-canvas border rounded-lg px-3 py-2 text-body text-white placeholder:text-muted/60 focus:outline-none transition-colors disabled:opacity-60 ${hasError ? "border-danger/70 focus:border-danger" : "border-line focus:border-accent-ink/50"}`
