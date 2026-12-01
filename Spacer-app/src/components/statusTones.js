// Colours per status tone for Collab project statuses (the light theme remaps
// these text colours to deep inks). Tones come from DEPARTMENT_STATUS and
// PROJECT_STATUS in crossDepartment.js.
export const TONES = {
    green: { pill: "bg-success/15 text-success", bar: "bg-success", text: "text-muted", card: "border-line", dot: "bg-success" },
    amber: { pill: "bg-warning/15 text-warning", bar: "bg-warning", text: "text-warning", card: "border-line", dot: "bg-warning" },
    red: { pill: "bg-danger/15 text-danger", bar: "bg-danger", text: "text-danger", card: "border-danger/60", dot: "bg-danger" },
    muted: { pill: "bg-line text-soft", bar: "bg-line-strong", text: "text-muted", card: "border-line", dot: "bg-line-strong" },
}
