// Work item types (roadmap phase 1, migration 20261127090000). Every task has
// one; tasks made before the migration, or saved without one, are "task".

export const DEFAULT_TASK_TYPE = "task";

// icon: Material Symbols name; tone: Tailwind classes for the icon's colour
export const TASK_TYPES = [
    { value: "task", label: "Task", icon: "check_box", tone: "text-sky-400" },
    { value: "bug", label: "Bug", icon: "bug_report", tone: "text-red-400" },
    { value: "story", label: "Story", icon: "bookmark", tone: "text-green-400" },
    { value: "epic", label: "Epic", icon: "bolt", tone: "text-violet-400" },
];

const BY_VALUE = new Map(TASK_TYPES.map((t) => [t.value, t]));

// The type's details, falling back to Task for a missing or unknown value
export function taskTypeOf(value) {
    return BY_VALUE.get(value) || BY_VALUE.get(DEFAULT_TASK_TYPE);
}

export function isTaskType(value) {
    return BY_VALUE.has(value);
}

// How bad a bug is (tasks.severity, migration 20261127120000). Bugs only;
// priority still says how soon to fix it.
export const BUG_SEVERITIES = [
    { value: "critical", label: "Critical", hint: "Blocks work or loses data", tone: "text-red-400 border-red-500/30 bg-red-500/10" },
    { value: "major", label: "Major", hint: "A main feature is broken", tone: "text-orange-400 border-orange-500/30 bg-orange-500/10" },
    { value: "minor", label: "Minor", hint: "Works, with a workaround", tone: "text-amber-300 border-amber-500/30 bg-amber-500/10" },
    { value: "trivial", label: "Trivial", hint: "Cosmetic", tone: "text-slate-300 border-slate-500/30 bg-slate-500/10" },
];

export function severityOf(value) {
    return BUG_SEVERITIES.find((s) => s.value === value) || null;
}

// The description a new bug or story starts with, so it's written the useful way
export const DESCRIPTION_TEMPLATES = {
    bug: "Steps to reproduce:\n1. \n2. \n3. \n\nExpected:\n\nWhat happened instead:\n",
    story: "As a [type of user], I want [goal] so that [reason].\n",
};

export function descriptionTemplate(type) {
    return DESCRIPTION_TEMPLATES[type] || "";
}

// Switching type swaps the template only if nobody has written anything yet
// (the box is empty or still holds another type's untouched template)
export function canReplaceDescription(description) {
    const text = String(description ?? "");
    return text.trim() === "" || Object.values(DESCRIPTION_TEMPLATES).includes(text);
}
