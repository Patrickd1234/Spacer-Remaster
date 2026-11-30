// Label rules shared by the picker and the chips (migration 20261127090000).
// Labels belong to the organization; any task in it can use them.

export const LABEL_NAME_MAX = 40;

// Must match the labels.color check in the database. chip: Tailwind classes.
export const LABEL_COLORS = [
    { value: "slate", chip: "bg-slate-500/15 text-slate-300 border-slate-500/30" },
    { value: "red", chip: "bg-red-500/15 text-red-300 border-red-500/30" },
    { value: "orange", chip: "bg-orange-500/15 text-orange-300 border-orange-500/30" },
    { value: "amber", chip: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
    { value: "green", chip: "bg-green-500/15 text-green-300 border-green-500/30" },
    { value: "teal", chip: "bg-teal-500/15 text-teal-300 border-teal-500/30" },
    { value: "blue", chip: "bg-blue-500/15 text-blue-300 border-blue-500/30" },
    { value: "violet", chip: "bg-violet-500/15 text-violet-300 border-violet-500/30" },
    { value: "pink", chip: "bg-pink-500/15 text-pink-300 border-pink-500/30" },
];

const CHIP_BY_COLOR = new Map(LABEL_COLORS.map((c) => [c.value, c.chip]));

export function labelChipClass(color) {
    return CHIP_BY_COLOR.get(color) || CHIP_BY_COLOR.get("slate");
}

// The same name twice, whatever the capitals or spaces, is one label
export function labelNameKey(name) {
    return String(name ?? "").trim().toLowerCase();
}

// An error message for a new label's name, or null if it can be created
export function labelNameError(name, existingLabels = []) {
    const trimmed = String(name ?? "").trim();
    if (!trimmed) return "Give the label a name.";
    if (trimmed.length > LABEL_NAME_MAX) return `Keep it to ${LABEL_NAME_MAX} characters.`;
    const key = labelNameKey(trimmed);
    if (existingLabels.some((l) => labelNameKey(l.name) === key)) return `There's already a "${trimmed}" label.`;
    return null;
}

// A colour for the next new label, cycling through the palette
export function nextLabelColor(existingLabels = []) {
    return LABEL_COLORS[existingLabels.length % LABEL_COLORS.length].value;
}

// The labels with these ids, alphabetical; ids of deleted labels are skipped
export function labelsByIds(ids = [], allLabels = []) {
    const wanted = new Set(ids);
    return allLabels
        .filter((l) => wanted.has(l.id))
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
}
