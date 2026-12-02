// Short explanations of Spacer's features and how its numbers are worked out.
// One list feeds both the ⓘ popovers beside a number (InfoTip shows `short`
// and `formula`) and the Help page (/help), which adds `details` and `where`.
// Keep each one true to the code it describes; the file named in `source` is
// where the rule lives. No imports, so `npm test` can load it.

export const HELP_GROUPS = [
    { id: "templates", label: "Templates", icon: "dashboard_customize" },
    { id: "kpis", label: "KPIs", icon: "monitoring" },
    { id: "campaigns", label: "Campaigns", icon: "campaign" },
    { id: "projects", label: "Project summary", icon: "space_dashboard" },
    { id: "sprints", label: "Sprints", icon: "sprint" },
    { id: "reports", label: "Reports", icon: "bar_chart" },
]

// The longest `short` the popover is designed for
export const SHORT_MAX = 240

export const HELP_TOPICS = [
    // Templates (templates/TemplatesGallery.jsx, templates/templateFormat.js)
    {
        id: "templates",
        group: "templates",
        title: "Templates",
        short: "A template starts a project that's already set up for one kind of work, such as a customer log, a marketing campaign or a KPI register, with its own tables, fields, tabs and board.",
        details: [
            "Open a template to preview its tables and tabs. Use template opens Create project with the template picked; you name the project and choose its Team Space as usual.",
            "Only team leads and admins can start a project from a template. Templates marked Coming soon aren't ready yet.",
        ],
        where: "Templates, and the Templates button on a Team Space",
        source: "templates/TemplatesGallery.jsx",
    },
    {
        id: "workspace-records",
        group: "templates",
        title: "Record counts",
        short: "How many records of this kind the project has, and how many of them were added since the 1st of this month.",
        details: [
            "When a project has more than 2,000 records, the Overview and Reports tabs count the newest 2,000 only, and say so above the numbers.",
        ],
        where: "A template project's Overview tab",
        source: "templates/templateFormat.js (overviewCounts)",
    },
    {
        id: "workspace-open-tasks",
        group: "templates",
        title: "Open tasks",
        short: "Tasks in this project that aren't Done. The line under it counts the ones due in the next 7 days or already overdue.",
        where: "A template project's Overview tab",
        source: "templates/components/WorkspaceSummaryTabs.jsx",
    },

    // KPIs (templates/bi/kpiMetrics.js)
    {
        id: "kpi-actual",
        group: "kpis",
        title: "Target and actual",
        short: "Each KPI has a target per reporting period. The KPI's owner or a manager records the actual; if a period has several actuals, the newest one counts.",
        details: [
            "Set up reporting periods first (months or quarters). Targets and actuals always belong to one period, so the table shows one period at a time.",
            "Recording a new actual doesn't overwrite the earlier ones; they are kept.",
        ],
        where: "KPI Management",
        source: "templates/bi/kpiMetrics.js (latestActual)",
    },
    {
        id: "kpi-variance",
        group: "kpis",
        title: "Variance",
        short: "How far the actual is from the target. Green when it's on the good side: above target when higher is better, below it when lower is better.",
        formula: "actual − target",
        where: "KPI Management",
        source: "templates/bi/kpiMetrics.js (variance, isGood)",
    },
    {
        id: "kpi-achievement",
        group: "kpis",
        title: "Achievement",
        short: "How much of the target was reached. For a KPI where lower is better (costs, defects), the division is turned around so beating the target is still over 100%.",
        formula: "actual ÷ target × 100  ·  lower is better: target ÷ actual × 100",
        details: [
            "A negative target (a loss to stay within) is measured from the target instead, because a ratio of negatives reads backwards: 100% plus the variance as a share of the target, so a result of −300 against a target of −500 is 140% (reversed when lower is better).",
            "It shows N/A when the target or the actual is missing, or when the division would be by zero.",
        ],
        where: "KPI Management",
        source: "templates/bi/kpiMetrics.js (achievement)",
    },
    {
        id: "kpi-status",
        group: "kpis",
        title: "KPI status",
        short: "On Track at 95% achievement or more, At Risk from 85%, Below Target under that. A KPI can set its own thresholds. No data until it has both a target and an actual.",
        details: [
            "Thresholds are set on the KPI itself (On Track from and At Risk from). Without them the 95% and 85% defaults apply.",
        ],
        where: "KPI Management",
        source: "templates/bi/kpiMetrics.js (statusOf, thresholdsOf)",
    },

    // Campaigns (templates/campaignMetrics.js)
    {
        id: "campaign-spend-rate",
        group: "campaigns",
        title: "Spend rate",
        short: "How much of the budget is used. Spent adds up the campaign's expenses; Remaining turns red when spending goes over the budget.",
        formula: "spent ÷ total budget × 100",
        details: [
            "Amounts are in the campaign's own currency. Money in different currencies is never added together.",
            "N/A when the campaign has no budget.",
        ],
        where: "A campaign's Budget tab, and the Budget tab of a campaign project",
        source: "templates/campaignMetrics.js (budgetSummary)",
    },
    {
        id: "campaign-conversion-rate",
        group: "campaigns",
        title: "Conversion rate",
        short: "The share of clicks that turned into conversions, across all of the campaign's performance records.",
        formula: "conversions ÷ clicks × 100",
        details: ["N/A when no clicks were recorded."],
        where: "A campaign's Performance tab, and the Performance tab of a campaign project",
        source: "templates/campaignMetrics.js (conversionRate)",
    },
    {
        id: "campaign-cost-per-lead",
        group: "campaigns",
        title: "Cost per lead",
        short: "What each lead cost: everything spent on the campaign divided by the leads its performance records add up to.",
        formula: "spent ÷ leads",
        details: ["N/A when no leads were recorded."],
        where: "A campaign's Performance tab, and the Performance tab of a campaign project",
        source: "templates/campaignMetrics.js (costPerLead)",
    },
    {
        id: "campaign-roi",
        group: "campaigns",
        title: "Return on spend (ROI)",
        short: "What the campaign earned back for what it spent. 0% means it broke even; a negative number means it lost money.",
        formula: "(revenue − spent) ÷ spent × 100",
        details: ["N/A when nothing was spent or no revenue was recorded."],
        where: "A campaign's Performance tab, and the Performance tab of a campaign project",
        source: "templates/campaignMetrics.js (roi)",
    },

    // A project's Summary tab (projectSummary/projectSummary.js)
    {
        id: "summary-completed",
        group: "projects",
        title: "Completed",
        short: "Tasks moved to Done in the last 7 days. A task counts from the moment it reached Done.",
        where: "A project's Summary tab",
        source: "projectSummary/projectSummary.js (recentCounts)",
    },
    {
        id: "summary-created",
        group: "projects",
        title: "Created",
        short: "Tasks added to the project in the last 7 days, whatever their status now.",
        where: "A project's Summary tab",
        source: "projectSummary/projectSummary.js (recentCounts)",
    },
    {
        id: "summary-due-soon",
        group: "projects",
        title: "Due soon",
        short: "Tasks that aren't Done and are due in the next 7 days. Tasks already past their due date count as overdue instead.",
        where: "A project's Summary tab",
        source: "projectSummary/projectSummary.js (recentCounts)",
    },
    {
        id: "summary-overdue",
        group: "projects",
        title: "Overdue",
        short: "Tasks that aren't Done and whose due date has passed. They stay overdue until they're done or given a later date.",
        where: "A project's Summary tab, the board's Overdue column and Reports",
        source: "projectSummary/projectSummary.js (recentCounts)",
    },
    {
        id: "summary-status",
        group: "projects",
        title: "Status overview",
        short: "The project's tasks by board column, with the same counts as the board. An overdue task counts under Overdue, not its own column.",
        where: "A project's Summary tab",
        source: "projectSummary/projectSummary.js (statusSegments)",
    },
    {
        id: "summary-workload",
        group: "projects",
        title: "Team workload",
        short: "Open tasks (not Done) per person, busiest first, with Unassigned last. The percentage is each person's share of all open tasks.",
        details: [
            "Someone who has left the organization but still has tasks shows as Former member.",
        ],
        where: "A project's Summary tab",
        source: "projectSummary/projectSummary.js (workload)",
    },

    // Sprints (sprints/sprintMath.js)
    {
        id: "sprint-progress",
        group: "sprints",
        title: "Sprint progress",
        short: "Done work as a share of all work in the sprint. It counts story points when any task has them (tasks without points count 0); otherwise each task counts as 1.",
        formula: "done ÷ total × 100",
        details: [
            "Tasks without an estimate are listed under Tasks done as not estimated, so you can add points to them.",
        ],
        where: "A project's Sprints tab",
        source: "sprints/sprintMath.js (sprintTotals)",
    },
    {
        id: "sprint-burndown",
        group: "sprints",
        title: "Burndown",
        short: "Work still open at the end of each sprint day. The ideal line falls evenly from all the work on day one to zero on the last day.",
        details: [
            "A task leaves the line on the day it reached Done. Points or tasks are counted the same way as Sprint progress.",
            "A line above the ideal one means the sprint is behind; below it, ahead.",
        ],
        where: "A project's Sprints tab",
        source: "sprints/sprintMath.js (burndownSeries)",
    },
    {
        id: "sprint-velocity",
        group: "sprints",
        title: "Velocity",
        short: "Story points completed in each finished sprint. The average is of the last 3 completed sprints, rounded, and is a fair guide to how much to plan next.",
        where: "A project's Sprints tab",
        source: "sprints/sprintMath.js (velocityHistory)",
    },

    // Reports (Reports.jsx)
    {
        id: "reports-task-counts",
        group: "reports",
        title: "How tasks are counted",
        short: "Each task counts once: To do, In progress, Done or Overdue. A task with subtasks is Done when all of them are and In progress when some are. Waiting and In review count as In progress.",
        details: [
            "A task that isn't done and is past its due date counts as Overdue only, not also as To do or In progress.",
            "Admins can switch between the whole workspace and the tasks assigned to them.",
        ],
        where: "Reports",
        source: "Reports.jsx (getEffectiveStatus, isTaskOverdue)",
    },
    {
        id: "reports-completion",
        group: "reports",
        title: "Completion rate",
        short: "The share of the tasks in this report that are Done, rounded to a whole percent.",
        formula: "done ÷ all tasks × 100",
        where: "Reports",
        source: "Reports.jsx (metrics)",
    },
]

const BY_ID = new Map(HELP_TOPICS.map((topic) => [topic.id, topic]))

/** One topic by id, or null */
export const helpTopic = (id) => BY_ID.get(id) ?? null

/** The Help page link that opens a topic */
export const helpHref = (id) => `/help?topic=${encodeURIComponent(id)}`

/** The topics of one group, in list order */
export const topicsInGroup = (groupId, topics = HELP_TOPICS) => topics.filter((t) => t.group === groupId)

/** Topics whose title, text, formula or place match every word of the query */
export function searchTopics(query, topics = HELP_TOPICS) {
    const words = String(query || "").toLowerCase().split(/\s+/).filter(Boolean)
    if (words.length === 0) return topics
    return topics.filter((topic) => {
        const groupLabel = HELP_GROUPS.find((g) => g.id === topic.group)?.label ?? ""
        const text = [topic.title, topic.short, topic.formula, topic.where, groupLabel, ...(topic.details ?? [])].join(" ").toLowerCase()
        return words.every((word) => text.includes(word))
    })
}
