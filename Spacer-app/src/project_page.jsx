import { useState, useEffect, useRef, useCallback } from "react"
import { useParams, useSearchParams } from "react-router-dom"
import { supabase, getSessionUser } from "./supabase"
import Sidebar from "./partials/SidebarRouter"
import Header from "./partials/header"
import CreateTaskModal from "./partials/CreateTaskModal"
import DocViewer from "./components/DocViewer"
import GroupChat from "./components/LazyGroupChat"
import SprintTab from "./sprints/SprintTab"
import DepartmentsTab from "./components/DepartmentsTab"
import AddDepartmentForm from "./components/AddDepartmentForm"
import TaskDependenciesPanel from "./components/TaskDependenciesPanel"
import ProjectTimeline from "./components/ProjectTimeline"
import ResolveTab from "./components/ResolveTab"
import { DepartmentFilterBar, TaskDependencyNote } from "./components/DepartmentTaskBadges"
import { matchesDepartmentFilter, projectHealth, taskHoldupRoles, attachDependencies } from "./crossDepartment"
import ProjectHealthPill from "./components/ProjectHealthPill"
import { invalidateHoldups } from "./holdupsData"
import { addableProjectMembers } from "./projectDepartments"
import { TASK_CREATED_EVENT, announceProjectRenamed } from "./appEvents"
import { downloadUrl } from "./downloadLinks"
import { fetchProjectDepartments, updateTaskDepartment, fetchTaskDependencies, addTaskDependency, removeTaskDependency } from "./crossDepartmentData"
import { useRole } from "./RoleContext"
import { withSignedUrls } from "./projectFiles"
import { statusFromSubtasks, parseSubtasks } from "./taskStatus"
import { deleteWorkspaceItem } from "./workspaceDelete"
import {
    DEFAULT_COLUMNS, fetchProjectColumns, ensureSavedColumns, createColumn, renameColumn,
    saveColumnOrder, deleteColumn, fallbackColumn, columnKeyForTask,
} from "./projectColumns"
import { BoardColumnHeader, AddColumnTile, DeleteColumnModal } from "./components/BoardColumns"
import ProjectMembers from "./components/ProjectMembers"
import ProjectDeadline from "./components/ProjectDeadline"
import ProjectName from "./components/ProjectName"
import { findSavedProject } from "./projectListCache"
import { OVERDUE_COLUMN, isTaskOverdue, groupTasksByColumn, withStatusColumns } from "./boardGrouping"
import { statusInfo, statusLabel } from "./taskStatuses"
import { dedupeActivity } from "./projectActivity"
import PlanetLoader from "./components/PlanetLoader"
import TaskPanel from "./tasks/panel/TaskPanel"
import { subtasksOf, subtaskProgress, parentOf, canHaveSubtasks, newSubtaskFields } from "./tasks/subtasks"
import { saveTaskFields, insertTask } from "./tasks/taskPanelData"
import { TaskKeyText } from "./tasks/TaskKeyBar"
import { useTaskKeyPrefixes } from "./tasks/taskKeyPrefixes"
import { formatTaskKey } from "./tasks/taskKey"
import { filterTasks, sortTasks, groupTasks, bulkSummary, CLEARED_FILTERS } from "./tasks/taskViews"
import { updateTasks, deleteTasks } from "./tasks/taskViewsData"
import { useTaskViews, useProjectPeople } from "./tasks/views/useTaskViews"
import TaskViewToolbar from "./tasks/views/TaskViewToolbar"
import DependencySummaryBar from "./tasks/views/DependencySummaryBar"
import SavedViewsMenu from "./tasks/views/SavedViewsMenu"
import TaskListView from "./tasks/views/TaskListView"
import BulkBar from "./tasks/views/BulkBar"
import QuickAddTask from "./tasks/views/QuickAddTask"
import { BoardSkeleton, ListSkeleton, TasksEmptyState } from "./tasks/views/TaskPlaceholders"
import { useUndoable } from "./useUndoable"
import useCachedState from "./useCachedState"
import { groupBySameValues } from "./tasks/bulkOutcomes"
import UndoToast from "./components/UndoToast"
import { matchesShortcut } from "./shortcuts"
import { AwayDot } from "./availability/AwayBadge"
import { useAwayPeriods } from "./availability/availabilityData"
import Toast from "./components/Toast"
import MarkWaitingModal from "./tasks/panel/MarkWaitingModal"
import TaskWaitingSection from "./tasks/panel/TaskWaitingSection"
import UnblockedBanner from "./tasks/panel/UnblockedBanner"
import useTaskWaiting from "./tasks/panel/useTaskWaiting"
import { waitingLabel, newlyUnblocked } from "./tasks/waiting"
import PersonPhoto from "./avatars/PersonPhoto"
import { ACCEPTED, MAX_FILE_SIZE_MB, validateFile, getFileStyle, formatBytes } from "./fileUploads"
import { Button, Dialog, PageHeader, Tabs } from "./components/ui"
import useWorkspaceDefinition from "./templates/useWorkspaceDefinition"
import { workspaceTabs } from "./templates/templateEngine"
import WorkspaceTabContent from "./templates/components/WorkspaceTabContent"
import RecordScreen from "./templates/components/RecordScreen"
import FollowUpTaskSection from "./templates/components/FollowUpTaskSection"
import { parseRecordRoute } from "./templates/recordRoute"
import { SeverityBadge, SeverityPicker, TaskTypeIcon, TaskTypePicker } from "./tasks/TaskTypeParts"
import { LabelChips, TaskLabelsSection } from "./labels/TaskLabels"
import { createLabel, fetchOrgLabels, fetchTaskLabels, addLabelToTask, removeLabelFromTask } from "./labels/labelsData"
import { labelsByIds } from "./labels/labelRules"
import TaskLinksSection from "./tasks/TaskLinksSection"
import { EpicCardProgress, EpicChip, EpicPicker, EpicTasksSection } from "./tasks/EpicParts"
import { epicOf, epicsIn } from "./tasks/epics"
import { csvFileName, tasksToCsv } from "./tasks/taskCsv"
import { toDay } from "./sprints/sprintMath"


// How long a Kanban board message stays visible
const BOARD_NOTICE_MS = 5000

const TASK_COLUMNS = "id, project_id, organization_id, title, description, status, priority, due_date, assignee_id, sub_tasks, created_at, created_by"
// Added by migration 20261031090000_sprints
const SPRINT_TASK_COLUMNS = "sprint_id, story_points, completed_at"
// Added by migration 20261120100000_cross_department_projects
const DEPARTMENT_TASK_COLUMNS = "team_space_id"
// Added by migration 20261119100000_task_keys
const TASK_KEY_COLUMNS = "task_key_scope, task_number"
// Board column, subtask parent (migration 20261127090000 adds its rules) and
// the last change, which tells the task panel's History to reload
const PANEL_TASK_COLUMNS = "column_id, parent_task_id, updated_at"
// A template workspace's follow-ups (migrations 20261201090000, 20261201100000)
const FOLLOW_UP_TASK_COLUMNS = "record_id, remind_at, completion_note"
// Added by migration 20261127090001_phase1_quick_wins
const PHASE1_TASK_COLUMNS = "type, backlog_rank"
// Added by migration 20261127120000_epics_and_bug_severity
const TYPE_DETAIL_COLUMNS = "epic_id, severity"
// Tabs only a Collab project (shared with other departments) has
const COLLAB_TABS = ["departments", "timeline", "resolve"]
// Under "More" on a Collab project, in the tab row on an internal one
const OTHER_PROJECT_TABS = [
    { id: "files", label: "Public Files", icon: "folder" },
    { id: "members", label: "Members", icon: "group" },
    { id: "messages", label: "Messages", icon: "chat" },
]
// Tabs a link may open (?tab=…); the Collab ones fall back to Summary elsewhere
const LINKABLE_TABS = ["summary", "tasks", "timeline", "resolve"]

// Wait for a burst of task changes (e.g. a drag that also logs) to settle before reloading the feed
const ACTIVITY_RELOAD_DELAY_MS = 500

// The project's tasks, newest first. Newest columns first; 42703 means a
// migration isn't applied yet, so drop its columns.
async function loadProjectTasks(projectId) {
    let result = { data: null, error: null }
    for (const columns of [
        `${TASK_COLUMNS}, ${SPRINT_TASK_COLUMNS}, ${DEPARTMENT_TASK_COLUMNS}, ${TASK_KEY_COLUMNS}, ${PANEL_TASK_COLUMNS}, ${FOLLOW_UP_TASK_COLUMNS}, ${PHASE1_TASK_COLUMNS}, ${TYPE_DETAIL_COLUMNS}`,
        `${TASK_COLUMNS}, ${SPRINT_TASK_COLUMNS}, ${DEPARTMENT_TASK_COLUMNS}, ${TASK_KEY_COLUMNS}, ${PANEL_TASK_COLUMNS}, ${FOLLOW_UP_TASK_COLUMNS}, ${PHASE1_TASK_COLUMNS}`,
        // Work item types without the template follow-ups (migrations applied in another order)
        `${TASK_COLUMNS}, ${SPRINT_TASK_COLUMNS}, ${DEPARTMENT_TASK_COLUMNS}, ${TASK_KEY_COLUMNS}, ${PANEL_TASK_COLUMNS}, ${PHASE1_TASK_COLUMNS}, ${TYPE_DETAIL_COLUMNS}`,
        `${TASK_COLUMNS}, ${SPRINT_TASK_COLUMNS}, ${DEPARTMENT_TASK_COLUMNS}, ${TASK_KEY_COLUMNS}, ${PANEL_TASK_COLUMNS}`,
        `${TASK_COLUMNS}, ${SPRINT_TASK_COLUMNS}, ${DEPARTMENT_TASK_COLUMNS}, ${TASK_KEY_COLUMNS}`,
        `${TASK_COLUMNS}, ${SPRINT_TASK_COLUMNS}, ${DEPARTMENT_TASK_COLUMNS}`,
        `${TASK_COLUMNS}, ${SPRINT_TASK_COLUMNS}, ${TASK_KEY_COLUMNS}`,
        `${TASK_COLUMNS}, ${SPRINT_TASK_COLUMNS}`,
        TASK_COLUMNS,
    ]) {
        result = await supabase.from("tasks").select(columns).eq("project_id", projectId).order("created_at", { ascending: false })
        if (result.error?.code !== "42703") break
    }
    return result
}

// The project's recent activity by anyone: entries about its work, plus its own
// "project created" entry (logged without a project_id). Returns { data, error }.
async function fetchProjectActivity(projectId) {
    const { data, error } = await supabase
        .from("activity_log")
        .select("id, action, entity_type, entity_id, actor_id, new_state, created_at, actor:users(name, email)")
        .or(`new_state->>project_id.eq.${projectId},and(entity_type.eq.project,entity_id.eq.${projectId},action.eq.created)`)
        .order("created_at", { ascending: false })
        .limit(30)
    if (error) console.error("Error fetching activity:", error)
    return { data: data || [], error }
}





// A board card's key line: "DEV-12", or "DEV-12 · ↳ Parent title" for a subtask
function TaskCardContext({ task, parent }) {
    return (
        <p className="flex items-center gap-1.5 min-w-0 text-caption text-muted mb-[2px]">
            <TaskKeyText task={task} />
            {parent && (
                <span className="flex items-center gap-0.5 min-w-0" title={`Subtask of ${parent.title}`}>
                    <span className="material-symbols-outlined text-[13px]" aria-hidden="true">subdirectory_arrow_right</span>
                    <span className="truncate">{parent.title}</span>
                </span>
            )}
        </p>
    )
}

// A board card's progress: its subtasks and its checklist, each when it has any
function TaskCardProgress({ task, tasks }) {
    const subtasks = subtaskProgress(tasks, task.id)
    const checklist = parseSubtasks(task.sub_tasks)
    const ticked = checklist.filter((item) => item.done).length
    const bars = [
        subtasks.total > 0 && { key: "subtasks", icon: "account_tree", label: "Subtasks", done: subtasks.done, total: subtasks.total },
        checklist.length > 0 && { key: "checklist", icon: "checklist", label: "Checklist", done: ticked, total: checklist.length },
    ].filter(Boolean)
    if (bars.length === 0) return null
    return (
        <div className="mb-md space-y-1.5">
            {bars.map((bar) => (
                <div key={bar.key}>
                    <div className="flex items-center justify-between text-micro text-muted mb-1 font-medium">
                        <span className="flex items-center gap-xs">
                            <span className="material-symbols-outlined text-[12px]" aria-hidden="true">{bar.icon}</span>
                            {bar.label}
                        </span>
                        <span className="tabular-nums">{bar.done}/{bar.total}</span>
                    </div>
                    <div className="w-full bg-surface1 rounded-full h-1 overflow-hidden">
                        <div className="bg-[var(--primary-color)] h-full transition-all duration-300" style={{ width: `${(bar.done / bar.total) * 100}%` }} />
                    </div>
                </div>
            ))}
        </div>
    )
}

function ProjectPage() {
    const { project_id } = useParams()
    // The sidebar's saved list gives the name and deadline at once; the fetch below confirms them
    const [savedProject] = useState(() => findSavedProject(project_id))
    const [project_name, setProjectName] = useState(savedProject?.name || "")
    const [project_due_date, setProjectDueDate] = useState(savedProject?.due_date || "")
    const [projectDescription, setProjectDescription] = useState("")
    // Closed or not (20261128120000_resolve_project): { status, closed_at, closed_by }
    const [projectState, setProjectState] = useState({ status: "active", closed_at: null, closed_by: null })
    const [isProjectLoaded, setIsProjectLoaded] = useState(false)
    // Until the first load, the Tasks tab shows the board's or list's shape
    // Remembered per project (dataCache.js): a reopened project shows its last
    // copy at once while the loads below bring the fresh one
    const cacheKey = (part) => (project_id ? `project:${project_id}:${part}` : null)
    const [project_tasks, setProjectTasks, hasCachedTasks] = useCachedState(cacheKey("tasks"), [])
    const [isTasksLoaded, setIsTasksLoaded] = useState(hasCachedTasks)
    const [activityLog, setActivityLog] = useCachedState(cacheKey("activity"), [])
    const [isActivityCollapsed, setIsActivityCollapsed] = useState(false)
    const visibleActivity = dedupeActivity(activityLog)
    const [activeTab, setActiveTab] = useState("summary")
    // A workspace made from a template shows the template's tabs, opening on
    // the first (docs/TEMPLATES.md); an ordinary project keeps its own
    const workspace = useWorkspaceDefinition(project_id)
    const templateTabs = workspaceTabs(workspace.definition)
    const [hasOpenedWorkspaceTab, setHasOpenedWorkspaceTab] = useState(false)
    if (templateTabs && !hasOpenedWorkspaceTab) {
        setHasOpenedWorkspaceTab(true)
        if (activeTab === "summary") setActiveTab(templateTabs.main[0].id)
    }
    const isOrdinaryProject = workspace.status === "none" || workspace.status === "error"
    const activeTemplateTab = templateTabs?.main.find((t) => t.id === activeTab && t.kind !== "tasks") ?? null
    const [organizationId, setOrganizationId] = useState("")
    const [teamSpaceId, setTeamSpaceId] = useState("")
    const [isCreateTaskModalOpen, setIsCreateTaskModalOpen] = useState(false)
    const [createTaskInitialStatus, setCreateTaskInitialStatus] = useState("todo")
    const [dragOverColumn, setDragOverColumn] = useState(null)
    // The open task lives in the URL (?task_id=…), so a panel can be linked to,
    // and Back closes it
    const [searchParams, setSearchParams] = useSearchParams()
    const selectedTaskId = searchParams.get("task_id")
    // A template workspace's record page (?record=…, templates/recordRoute.js)
    // shows in place of the tabs
    const recordView = templateTabs ? parseRecordRoute(searchParams) : null
    // A link can open a tab (?tab=resolve, from a nudge notification); it's
    // read once and dropped from the URL
    const linkedTab = searchParams.get("tab")
    const [openedLinkedTab, setOpenedLinkedTab] = useState(null)
    if (LINKABLE_TABS.includes(linkedTab) && linkedTab !== openedLinkedTab) {
        setOpenedLinkedTab(linkedTab)
        setActiveTab(linkedTab)
    } else if (!linkedTab && openedLinkedTab) {
        setOpenedLinkedTab(null)
    }
    useEffect(() => {
        if (!linkedTab) return
        setSearchParams((prev) => {
            const next = new URLSearchParams(prev)
            next.delete("tab")
            return next
        }, { replace: true })
    }, [linkedTab, setSearchParams])
    // Task keys ("DEV-12"), so the Tasks tab's filter finds tasks by key
    const taskKeyPrefixes = useTaskKeyPrefixes()
    const taskKeyOf = (task) => formatTaskKey(taskKeyPrefixes.get(task.task_key_scope), task.task_number) || ""
    const taskViews = useTaskViews(project_id)
    const taskView = taskViews.view
    // Tasks ticked in the List view, for the bulk bar
    const [selectedTaskIds, setSelectedTaskIds] = useState(() => new Set())
    // Deletes wait a few seconds for Undo; until they go, reloads keep those tasks hidden
    const undoable = useUndoable()
    const hiddenTaskIds = useRef(new Set())
    // Opening a task adds a history entry; going from one task to another replaces it
    const openTask = useCallback((task) => {
        if (!task?.id) return
        const next = new URLSearchParams(searchParams)
        next.set("task_id", String(task.id))
        setSearchParams(next, { replace: searchParams.has("task_id") })
    }, [setSearchParams, searchParams])
    // Open a task with its assignee or due-date picker open ("assignee" | "due")
    const [panelFocus, setPanelFocus] = useState(null)
    const clearPanelFocus = useCallback(() => setPanelFocus(null), [])
    const openTaskAt = (task, control = null) => {
        setPanelFocus(control && task?.id ? { taskId: String(task.id), control } : null)
        openTask(task)
    }
    const closeTask = useCallback(() => {
        setPanelFocus(null)
        setSearchParams((prev) => {
            const next = new URLSearchParams(prev)
            next.delete("task_id")
            return next
        }, { replace: true })
    }, [setSearchParams])
    // Everyone in your organization, shared by every project
    const [orgUsers, setOrgUsers, hasCachedOrgUsers] = useCachedState("org:users", [])
    // Who is away now or later (empty until migration 20261120130000 is applied)
    const awayPeriods = useAwayPeriods()
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
    const [currentUserId, setCurrentUserId] = useState(null)

    // The departments you're in (for cross-department projects)
    const { departments: myDepartments, can } = useRole()

    // ── Delete project
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
    const [deletingProject, setDeletingProject] = useState(false)
    const [deleteProjectError, setDeleteProjectError] = useState("")
    // null while checking; then whether the server's can_manage_project allows a delete
    const [canDeleteProject, setCanDeleteProject] = useState(null)
    // null while checking; then can_edit_project, the rule for adding tasks here
    const [canAddTasks, setCanAddTasks] = useState(null)
    const [projectDepartmentName, setProjectDepartmentName] = useState(null)

    // Same rule the delete-workspace-item function enforces: team lead or higher in
    // the project's own department, or an org admin. Being a direct member is not enough.
    useEffect(() => {
        if (!project_id) return undefined
        let cancelled = false
        const checkDeletePermission = async () => {
            const [{ data: allowed, error: rpcError }, { data: canEdit, error: editError }, { data: project }] = await Promise.all([
                supabase.rpc("can_manage_project", { p_project_id: project_id }),
                supabase.rpc("can_edit_project", { p_project_id: project_id }),
                supabase.from("project_spaces").select("team_space:team_spaces(name)").eq("id", project_id).maybeSingle(),
            ])
            if (cancelled) return
            if (rpcError || editError) console.error("Error checking project permissions:", rpcError || editError)
            setCanDeleteProject(Boolean(allowed) && !rpcError)
            setCanAddTasks(Boolean(canEdit) && !editError)
            setProjectDepartmentName(project?.team_space?.name || null)
        }
        checkDeletePermission()
        return () => { cancelled = true }
    }, [project_id])

    // ── Members
    const [projectMembers, setProjectMembers, hasCachedMembers] = useCachedState(cacheKey("members"), [])
    const [showAddMemberModal, setShowAddMemberModal] = useState(false)
    // Until both lists arrive, an empty list means "still loading", not "nobody"
    const [isMembersLoaded, setIsMembersLoaded] = useState(hasCachedMembers)
    const [isOrgUsersLoaded, setIsOrgUsersLoaded] = useState(hasCachedOrgUsers)

    // ── File upload state
    // Signed links expire, so files are remembered for this tab only
    const [projectFiles, setProjectFiles] = useCachedState(cacheKey("files"), [], { persist: false })
    const [showUploadZone, setShowUploadZone] = useState(false)
    const [uploading, setUploading] = useState(false)
    const [uploadError, setUploadError] = useState("")
    const [dragOver, setDragOver] = useState(false)
    const [boardNotice, setBoardNotice] = useState("")
    // Custom board columns (project_columns); defaults until the project customises them
    const [savedBoardColumns, setBoardColumns] = useCachedState(cacheKey("columns"), DEFAULT_COLUMNS)
    // Plus a column for any status with tasks but no column of its own
    const boardColumns = withStatusColumns(savedBoardColumns, project_tasks)
    const [columnsAvailable, setColumnsAvailable] = useState(true)
    const [columnSaving, setColumnSaving] = useState(false)
    const [draggingColumnKey, setDraggingColumnKey] = useState(null)
    const [columnDropKey, setColumnDropKey] = useState(null)
    const [columnToDelete, setColumnToDelete] = useState(null)
    const [deletingColumn, setDeletingColumn] = useState(false)
    const [deleteColumnError, setDeleteColumnError] = useState("")

    useEffect(() => {
        if (!project_id) return undefined
        let cancelled = false
        const loadColumns = async () => {
            const { columns, available } = await fetchProjectColumns(project_id)
            if (cancelled) return
            setBoardColumns(columns)
            setColumnsAvailable(available)
        }
        loadColumns()
        return () => { cancelled = true }
    }, [project_id])
    const [pendingFile, setPendingFile] = useState(null)
    const [pendingUrl, setPendingUrl] = useState(null)
    const [reviewFile, setReviewFile] = useState(null)
    const [confirmDeleteId, setConfirmDeleteId] = useState(null)
    const fileInputRef = useRef()
    const [taskUploading, setTaskUploading] = useState(false)
    const [taskUploadError, setTaskUploadError] = useState("")

    // Change some fields of one task (type, epic, severity); put them back if they don't save.
    // The database's own messages (e.g. "The epic must be in the same project") are shown as they are.
    const updateTaskFields = async (taskId, fields, failMessage) => {
        const task = project_tasks.find(t => String(t.id) === String(taskId))
        const previous = Object.fromEntries(Object.keys(fields).map(k => [k, task?.[k] ?? null]))
        // The open task is read from project_tasks, so its panel follows
        const apply = (values) => setProjectTasks(prevTasks => prevTasks.map(t => (String(t.id) === String(taskId) ? { ...t, ...values } : t)))
        apply(fields)
        const { data, error } = await supabase.from('tasks').update(fields).eq('id', taskId).select('id')
        if (!error && data?.length) return
        console.error("Error updating task", error)
        apply(previous)
        const readable = error?.code === "P0001" && error.message
        showBoardNotice(readable || failMessage)
    }
    // Work item type (Task, Bug, Story, Epic). An epic that stops being one lets go of its tasks.
    const updateTaskType = async (taskId, newType) => {
        const task = project_tasks.find(t => String(t.id) === String(taskId))
        await updateTaskFields(taskId, { type: newType }, "The task's type couldn't be changed. Please try again.")
        if (task?.type === "epic" && newType !== "epic") {
            setProjectTasks(prev => prev.map(t => (String(t.epic_id) === String(taskId) ? { ...t, epic_id: null } : t)))
        }
    }

    // Labels: the organization's labels, and which ones each task here carries
    const [orgLabels, setOrgLabels] = useState([])
    const [taskLabelIds, setTaskLabelIds] = useState(() => new Map())
    const loadLabels = async (taskIds) => {
        const [{ data: labels }, { data: byTask }] = await Promise.all([fetchOrgLabels(), fetchTaskLabels(taskIds)])
        setOrgLabels(labels)
        setTaskLabelIds(byTask)
    }
    const setLabelsOf = (taskId, update) => setTaskLabelIds(prev => {
        const next = new Map(prev)
        next.set(taskId, update(prev.get(taskId) || []))
        return next
    })
    // Resolves to an error message, or null once saved
    const toggleTaskLabel = async (taskId, label, isOn) => {
        setLabelsOf(taskId, ids => (isOn ? [...ids, label.id] : ids.filter(id => id !== label.id)))
        const { error } = isOn ? await addLabelToTask(taskId, label.id) : await removeLabelFromTask(taskId, label.id)
        if (!error) return null
        setLabelsOf(taskId, ids => (isOn ? ids.filter(id => id !== label.id) : [...ids, label.id]))
        return isOn ? "The label couldn't be added." : "The label couldn't be removed."
    }
    const createTaskLabel = async (taskId, name, color) => {
        const { data, error } = await createLabel(organizationId, name, color)
        if (error) return error.code === "23505" ? `There's already a "${name}" label.` : "The label couldn't be created."
        setOrgLabels(prev => [...prev, data])
        return toggleTaskLabel(taskId, data, true)
    }

    const updateTaskSubtasks = async (taskId, newSubtasks) => {
        const task = project_tasks.find(t => String(t.id) === String(taskId))
        if (!task) return

        // Subtasks drive the status; with none left the task keeps its current status
        const newStatus = statusFromSubtasks(newSubtasks, task.status) ?? task.status
        const statusChanged = newStatus !== task.status

        const serialized = JSON.stringify(newSubtasks)

        setProjectTasks(prevTasks =>
            prevTasks.map(t =>
                String(t.id) === String(taskId) ? { ...t, sub_tasks: serialized, status: newStatus } : t
            )
        )

        const updatePayload = { sub_tasks: serialized }
        if (statusChanged) {
            updatePayload.status = newStatus
        }

        const { error } = await supabase.from('tasks').update(updatePayload).eq('id', taskId)
        if (error) {
            console.error("Error updating subtasks", error)
        } else if (statusChanged) {
            const userData = { user: await getSessionUser() }
            const logEntry = {
                entity_type: "task", entity_id: taskId, actor_id: userData?.user?.id,
                action: "status_changed",
                new_state: { project_id: project_id, title: task.title, status: newStatus }
            }
            const { data: newLog } = await supabase.from("activity_log").insert(logEntry).select("*, actor:users(name, email)").single()
            if (newLog) setActivityLog(prev => [newLog, ...prev])
        }
    }

    // ─── Task handlers (UNCHANGED) ────────────────────────────────────────────
    const handleDragStart = (e, taskId) => {
        e.dataTransfer.setData("taskId", taskId)
    }

    const showBoardNotice = (message) => {
        setBoardNotice(message)
        setTimeout(() => setBoardNotice(""), BOARD_NOTICE_MS)
    }

    // People who can manage the project (same server rule as deleting it) edit columns
    const canManageColumns = canDeleteProject === true && columnsAvailable

    const columnSaveFailed = () =>
        showBoardNotice("Couldn't save the board's columns. You may not have permission to change this project.")

    // Default columns are saved the first time someone customises the board
    const withSavedColumns = async () => {
        const { columns, error } = await ensureSavedColumns(project_id, boardColumns)
        // Keep whatever was saved, even when a later step failed, so a retry
        // doesn't insert the same columns again
        if (columns !== boardColumns) setBoardColumns(columns)
        if (error) {
            console.error("Error saving board columns:", error)
            columnSaveFailed()
            return null
        }
        return columns
    }

    // New columns are added at the end of the board
    const handleAddColumn = async (name, baseStatus) => {
        setColumnSaving(true)
        try {
            const saved = await withSavedColumns()
            if (!saved) return false
            const { column, error } = await createColumn(project_id, { name, baseStatus, position: saved.length })
            if (error || !column) {
                console.error("Error adding column:", error)
                columnSaveFailed()
                return false
            }
            setBoardColumns([...saved, column])
            return true
        } finally {
            setColumnSaving(false)
        }
    }

    const handleRenameColumn = async (column, name) => {
        const index = boardColumns.findIndex(c => c.key === column.key)
        const saved = await withSavedColumns()
        if (!saved || index < 0) return
        setBoardColumns(saved.map((c, i) => (i === index ? { ...c, name } : c)))
        const { error } = await renameColumn(saved[index].id, name)
        if (error) {
            console.error("Error renaming column:", error)
            setBoardColumns(saved)
            columnSaveFailed()
        }
    }

    const handleMoveColumn = async (fromKey, toIndex) => {
        const fromIndex = boardColumns.findIndex(c => c.key === fromKey)
        if (fromIndex < 0 || toIndex < 0 || toIndex >= boardColumns.length || fromIndex === toIndex) return
        const saved = await withSavedColumns()
        if (!saved) return
        const reordered = [...saved]
        const [moved] = reordered.splice(fromIndex, 1)
        reordered.splice(toIndex, 0, moved)
        setBoardColumns(reordered)
        const { error } = await saveColumnOrder(project_id, reordered)
        if (error) {
            console.error("Error reordering columns:", error)
            setBoardColumns(saved)
            columnSaveFailed()
        }
    }

    const tasksInColumn = (column) => project_tasks.filter(t => columnKeyForTask(t, boardColumns) === column.key)
    // What the board shows, overdue split out; the Summary overview counts the same groups
    const tasksByColumn = groupTasksByColumn(project_tasks, boardColumns)

    // ── Cross-department projects (migration 20261120100000): the project's
    // departments, lead first. Empty until that migration is applied.
    // Every row, invited ones included; projectDepartments are the ones working on it
    const [allProjectDepartments, setProjectDepartments, hasCachedDepartments] = useCachedState(cacheKey("departments"), [])
    // task_dependencies rows: { task_id, blocker_task_id, created_at, resolved_at }
    const [taskDependencies, setTaskDependencies] = useCachedState(cacheKey("dependencies"), [])
    const projectDepartments = allProjectDepartments.filter((d) => d.status !== "invited")
    const invitedDepartments = allProjectDepartments.filter((d) => d.status === "invited")
    const [departmentsVersion, setDepartmentsVersion] = useState(0)
    const [departmentFilter, setDepartmentFilter] = useState({ departmentId: null, isBlockedOnly: false })
    const [hasLoadedDepartments, setHasLoadedDepartments] = useState(hasCachedDepartments)
    // Shown on the Departments tab, so a failed load doesn't look like "no departments"
    const [departmentsError, setDepartmentsError] = useState(null)
    useEffect(() => {
        if (!project_id) return undefined
        let cancelled = false
        const loadDepartments = async () => {
            const { data, error } = await fetchProjectDepartments(project_id)
            if (cancelled) return
            setDepartmentsError(error)
            setProjectDepartments(data)
            setHasLoadedDepartments(true)
        }
        loadDepartments()
        return () => { cancelled = true }
    }, [project_id, departmentsVersion])
    // Whether you lead a department here: its named lead, or project.manage in it
    // (the database's leads_department_on_project). Such a lead changes their
    // department's task deadlines and part due date and adds its people.
    const leadsDepartment = (departmentId) => projectDepartments.some((d) =>
        String(d.team_space_id) === String(departmentId) && (d.lead_id === currentUserId || can("project.manage", d.team_space_id)))
    const departmentsILead = projectDepartments.filter((d) => leadsDepartment(d.team_space_id))
    // Add Members offers the members of the project's department, or of all its
    // departments on a cross-department project; a department's lead who doesn't
    // manage the project, only their own departments' people. Waits until known.
    const allMemberDepartments = projectDepartments.length > 0
        ? projectDepartments
        : (teamSpaceId ? [{ team_space_id: teamSpaceId, name: projectDepartmentName || "" }] : [])
    const memberDepartments = canDeleteProject === true ? allMemberDepartments : departmentsILead
    const canAddMembers = canDeleteProject === true || departmentsILead.length > 0
    const memberDepartmentKey = hasLoadedDepartments ? memberDepartments.map((d) => d.team_space_id).join(",") : ""
    const [departmentMemberRows, setDepartmentMemberRows] = useState([])
    const [loadedMemberKey, setLoadedMemberKey] = useState(null)
    useEffect(() => {
        if (!memberDepartmentKey) return undefined
        let cancelled = false
        const loadDepartmentMembers = async () => {
            const { data, error } = await supabase
                .from("memberships")
                .select("team_space_id, user:users(id, name, email, job_title)")
                .in("team_space_id", memberDepartmentKey.split(","))
            if (cancelled) return
            if (error) console.error("Error fetching department members:", error)
            setDepartmentMemberRows(error ? [] : (data || []))
            setLoadedMemberKey(memberDepartmentKey)
        }
        loadDepartmentMembers()
        return () => { cancelled = true }
    }, [memberDepartmentKey])

    // A task made from the header's Create menu on this page joins the board at once
    useEffect(() => {
        const addCreatedTask = (event) => {
            const task = event.detail
            if (!task || String(task.project_id) !== String(project_id)) return
            setProjectTasks((prev) => (prev.some((t) => String(t.id) === String(task.id)) ? prev : [task, ...prev]))
        }
        window.addEventListener(TASK_CREATED_EVENT, addCreatedTask)
        return () => window.removeEventListener(TASK_CREATED_EVENT, addCreatedTask)
    }, [project_id])
    const leadDepartmentId = projectDepartments[0]?.team_space_id ?? teamSpaceId
    const isCrossDepartment = projectDepartments.length > 1
    // A Collab project: shared with another department, or one is invited.
    // Only these get the Departments, Timeline and Resolve tabs, the dependency
    // bar and the "More" menu; an internal project shows its tabs in one row.
    const isCollab = isCrossDepartment || invitedDepartments.length > 0
    const hasDepartmentsTab = isCollab
    // A link to a Collab tab (e.g. a nudge's ?tab=resolve) on an internal project opens Summary
    if (hasLoadedDepartments && !isCollab && COLLAB_TABS.includes(activeTab)) setActiveTab("summary")
    // Managers of an internal project bring in another department from here
    const [isAddingDepartment, setIsAddingDepartment] = useState(false)
    const canAddDepartment = canDeleteProject === true && hasLoadedDepartments && !isCollab
    // Once one is added, open the Departments tab as soon as the reloaded
    // departments make this a Collab project
    const [shouldOpenDepartments, setShouldOpenDepartments] = useState(false)
    if (shouldOpenDepartments && isCollab) {
        setShouldOpenDepartments(false)
        setActiveTab("departments")
    }
    // The board can show one department, or only blocked tasks; the Summary still counts everything
    // The tasks with what each waits on (task_dependencies); every rule about
    // waiting and holding up reads these
    const linkedTasks = attachDependencies(project_tasks, taskDependencies)
    const tasksById = new Map(linkedTasks.map((t) => [String(t.id), t]))
    // The open task, always the current copy (so live changes show in its panel)
    const selectedTask = selectedTaskId ? tasksById.get(String(selectedTaskId)) ?? null : null
    // Task details: the project's managers (can_manage_project) and the task's assignee
    const canEditTask = (task) => canDeleteProject === true || Boolean(task && task.assignee_id === currentUserId)
    const canEditTaskDetails = canEditTask(selectedTask)
    const boardTasks = isCrossDepartment
        ? linkedTasks.filter((t) => matchesDepartmentFilter(t, departmentFilter, leadDepartmentId, tasksById))
        : linkedTasks
    // The Tasks tab's view (board or list, search, quick filters, grouping,
    // sorting); the Summary and other tabs still count every task
    const visibleTasks = sortTasks(filterTasks(boardTasks, taskView, { me: currentUserId, keyOf: taskKeyOf }), taskView)
    const boardTasksByColumn = groupTasksByColumn(visibleTasks, boardColumns)
    // The tasks the Tasks tab shows, as a spreadsheet
    const exportTasksCsv = () => {
        const nameOf = (userId) => {
            const user = orgUsers.find((u) => String(u.id) === String(userId))
            return user ? user.name || user.email : null
        }
        const csv = tasksToCsv(visibleTasks, {
            keyOf: taskKeyOf,
            nameOf,
            labelNamesOf: (task) => labelsByIds(taskLabelIds.get(task.id) || [], orgLabels).map((l) => l.name),
        })
        // The byte-order mark makes Excel read accented names correctly
        const url = URL.createObjectURL(new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" }))
        const link = document.createElement("a")
        link.href = url
        link.download = csvFileName(project_name, toDay(new Date()))
        link.click()
        URL.revokeObjectURL(url)
    }
    // Cards edged red when holding another department up, amber when held up
    const holdupRoles = isCrossDepartment ? taskHoldupRoles(linkedTasks) : new Map()
    const HOLDUP_EDGE = { holding: "border-l-4 border-l-danger", held: "border-l-4 border-l-warning" }
    // New tasks go to the department being viewed, else yours, else the lead department
    const myProjectDepartmentId = projectDepartments.find((d) => myDepartments.some((m) => String(m.team_space_id) === String(d.team_space_id)))?.team_space_id
    const newTaskDepartmentId = departmentFilter.departmentId || myProjectDepartmentId || leadDepartmentId
    const projectPeople = useProjectPeople(project_id, isCrossDepartment ? projectDepartments.map((d) => d.team_space_id) : [leadDepartmentId])
    const departmentNameOf = (task) => projectDepartments.find((d) => String(d.team_space_id) === String(task.team_space_id ?? leadDepartmentId))?.name || ""
    const listGroups = groupTasks(visibleTasks, taskView.groupBy, {
        columns: boardColumns,
        columnKeyOf: (t) => columnKeyForTask(t, boardColumns),
        personName: (id) => orgUsers.find((u) => u.id === id)?.name,
        departments: isCrossDepartment ? projectDepartments : [],
        leadDepartmentId,
    })
    const taskModalDepartments = isCrossDepartment ? projectDepartments : []

    // Same rule as the database's tasks_guard_department: the task's assignee or
    // creator, a lead of its department (its named lead, or project.manage there:
    // leads_project_department), or a project manager
    const canBlockTask = (task) => {
        if (!task || !currentUserId) return false
        const department = String(task.team_space_id ?? leadDepartmentId)
        return canDeleteProject === true
            || task.assignee_id === currentUserId
            || task.created_by === currentUserId
            || leadsDepartment(department)
            || can("project.manage", department)
    }
    // Task deadlines: the project's managers and the task's department lead (the
    // same rule the database's tasks_guard_due_date trigger checks)
    const canEditTaskDeadline = (task) => canDeleteProject === true
        || Boolean(task && leadsDepartment(task.team_space_id ?? leadDepartmentId))
    const patchTask = (taskId, changes) => {
        setProjectTasks((prev) => prev.map((t) => (String(t.id) === String(taskId) ? { ...t, ...changes } : t)))
    }
    // These resolve to an error message for TaskDependenciesPanel, or null once saved
    const handleTaskDepartmentChange = async (taskId, departmentId) => {
        const { error } = await updateTaskDepartment(taskId, departmentId)
        if (!error) patchTask(taskId, { team_space_id: departmentId })
        return error
    }
    const handleAddDependency = async (taskId, blockerId) => {
        const { data, error } = await addTaskDependency(project_id, taskId, blockerId)
        if (!error) {
            setTaskDependencies((prev) => [...prev.filter((d) => !(String(d.task_id) === String(taskId) && String(d.blocker_task_id) === String(blockerId))), data])
            invalidateHoldups()
        }
        return error
    }
    // Mark as Waiting / Add dependency for the open task (design screen 05),
    // and the notices for it and for a task of yours being unblocked
    const [panelToast, setPanelToast] = useState(null)
    const closePanelToast = useCallback(() => setPanelToast(null), [])
    const taskWaiting = useTaskWaiting({
        task: selectedTask,
        tasks: linkedTasks,
        departments: taskModalDepartments,
        canSetFor: canBlockTask,
        notify: setPanelToast,
        onSaved: async ({ isWaiting }) => {
            if (isWaiting && selectedTask) patchTask(selectedTask.id, { status: "waiting", column_id: null })
            const { data, error } = await fetchTaskDependencies(project_id)
            if (!error) setTaskDependencies(data)
            invalidateHoldups()
        },
    })
    // Change assignee / Adjust due date: open those pickers in the panel
    const openPanelControl = (selector) => {
        const control = document.querySelector(selector)
        control?.focus()
        control?.click()
    }
    const handleRemoveDependency = async (taskId, blockerId) => {
        const { error } = await removeTaskDependency(taskId, blockerId)
        if (!error) {
            setTaskDependencies((prev) => prev.filter((d) => !(String(d.task_id) === String(taskId) && String(d.blocker_task_id) === String(blockerId))))
            invalidateHoldups()
        }
        return error
    }

    const confirmDeleteColumn = async () => {
        const column = columnToDelete
        if (!column) return
        const index = boardColumns.findIndex(c => c.key === column.key)
        setDeletingColumn(true)
        setDeleteColumnError("")
        try {
            const saved = await withSavedColumns()
            if (!saved || index < 0) {
                setDeleteColumnError("Couldn't save the board's columns. You may not have permission to change this project.")
                return
            }
            const savedColumn = saved[index]
            const target = fallbackColumn(saved, savedColumn)
            if (!target) {
                setDeleteColumnError("A board needs at least one column.")
                return
            }
            const lastOfStatus = !saved.some(c => c.key !== savedColumn.key && c.base_status === savedColumn.base_status)
            const { error } = await deleteColumn(project_id, savedColumn, target, { lastOfStatus })
            if (error) {
                setDeleteColumnError("Couldn't delete the column: " + error.message)
                return
            }
            setProjectTasks(prev => prev.map(t => {
                const movesWithColumn = t.column_id === savedColumn.id ||
                    (lastOfStatus && !t.column_id && t.status === savedColumn.base_status)
                return movesWithColumn ? { ...t, column_id: target.id, status: target.base_status } : t
            }))
            setBoardColumns(saved.filter(c => c.key !== savedColumn.key))
            setColumnToDelete(null)
        } finally {
            setDeletingColumn(false)
        }
    }

    const handleDrop = async (e, column) => {
        e.preventDefault()
        setDragOverColumn(null)
        const taskId = e.dataTransfer.getData("taskId")
        if (!taskId) return
        const task = project_tasks.find(t => String(t.id) === String(taskId))
        if (!task) return
        const message = await moveTask(task, column)
        if (message) showBoardNotice(message)
    }

    // Moves a task to a board column (its status follows). Resolves to a
    // message for the person (a failure, or a note that it still shows under
    // Overdue), or null. Used by dragging on the board and by the task panel.
    const moveTask = async (task, column) => {
        const taskId = task.id
        // Any task can be moved to any column; ticking checklist items still updates its status automatically
        const newStatus = column.base_status
        const isOverdue = isTaskOverdue({ ...task, status: newStatus })
        if (columnKeyForTask(task, boardColumns) === column.key) {
            return isOverdue ? `"${task.title}" is already in ${column.name}. It shows under Overdue until it's done or its due date changes.` : null
        }

        // column_id only exists once the custom-columns migration has been run
        const changes = columnsAvailable ? { status: newStatus, column_id: column.id || null } : { status: newStatus }
        const previous = { status: task.status, column_id: task.column_id ?? null }
        setProjectTasks(prevTasks =>
            prevTasks.map(t => (String(t.id) === String(taskId) ? { ...t, ...changes } : t))
        )

        // .select() confirms a row actually changed (permissions can silently update 0 rows)
        const { data: updated, error } = await supabase
            .from("tasks")
            .update(changes)
            .eq("id", taskId)
            .select("id")

        if (error || !updated?.length) {
            console.error("Error moving task:", error)
            setProjectTasks(prevTasks =>
                prevTasks.map(t => (String(t.id) === String(taskId) ? { ...t, ...previous } : t))
            )
            return `Couldn't move "${task.title}". You may not have permission to edit this project.`
        }
        const notice = isOverdue ? `"${task.title}" moved to ${column.name}. It stays under Overdue until it's done or its due date changes.` : null
        if (newStatus === task.status) return notice // moved between columns of the same status
        const userData = { user: await getSessionUser() }
        const logEntry = {
            entity_type: "task", entity_id: taskId, actor_id: userData?.user?.id,
            action: "status_changed",
            new_state: { project_id: project_id, title: task.title, status: newStatus }
        }
        const { data: newLog } = await supabase.from("activity_log").insert(logEntry).select("*, actor:users(name, email)").single()
        if (newLog) setActivityLog(prev => [newLog, ...prev])
        return notice
    }

    // Saves some of a task's fields from the task panel: shown at once, put
    // back if the save fails. The database logs the change itself.
    // Resolves to an error message, or null once saved.
    // A follow-up made from a template record joins the board at once
    const addCreatedFollowUp = (task) => setProjectTasks((prev) => (prev.some((t) => String(t.id) === String(task.id)) ? prev : [task, ...prev]))

    const saveTask = async (taskId, changes) => {
        const task = project_tasks.find((t) => String(t.id) === String(taskId))
        if (!task) return "This task is no longer here."
        const previous = Object.fromEntries(Object.keys(changes).map((key) => [key, task[key] ?? null]))
        patchTask(taskId, changes)
        const { error } = await saveTaskFields(taskId, changes)
        if (error) patchTask(taskId, previous)
        return error
    }

    // A new subtask of `parent`: in the same project and department
    const addSubtask = async (parent, title) => {
        if (!organizationId) return "Couldn't find your organization. Reload the page and try again."
        const { data, error } = await insertTask(newSubtaskFields({ ...parent, organization_id: parent.organization_id || organizationId }, title, currentUserId))
        if (error) return error
        setProjectTasks((prev) => (prev.some((t) => String(t.id) === String(data.id)) ? prev : [data, ...prev]))
        return null
    }

    // Ticking a subtask moves it to the first Done column; unticking, to the first Backlog one
    const toggleSubtask = async (subtask, isDone) => {
        const column = boardColumns.find((c) => c.base_status === (isDone ? "done" : "todo"))
        if (!column) return "This board has no column for that."
        const message = await moveTask(subtask, column)
        return message?.startsWith("Couldn't") ? message : null
    }

    // B / L / F on the Tasks tab: board, list, filter; F on the Timeline too
    // (not while a panel or form is open)
    useEffect(() => {
        if (activeTab !== "tasks" && activeTab !== "timeline") return undefined
        const isTasksTab = activeTab === "tasks"
        const onKey = (e) => {
            if (e.defaultPrevented || document.querySelector("[role='dialog']")) return
            if (isTasksTab && matchesShortcut(e, "b")) { e.preventDefault(); setSelectedTaskIds(new Set()); taskViews.change({ mode: "board" }) }
            else if (isTasksTab && matchesShortcut(e, "l")) { e.preventDefault(); taskViews.change({ mode: "list" }) }
            else if (matchesShortcut(e, "f")) { e.preventDefault(); document.getElementById("task-filter")?.focus() }
        }
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    })

    // Adds a task from a board column's or a list group's "+ Add task": it
    // takes that column, assignee, priority or department. With "Mine" on, it's
    // yours, so it doesn't vanish from the view. Resolves to an error message, or null.
    const quickAddTask = async (title, defaults = {}) => {
        if (!organizationId) return "Couldn't find your organization. Reload the page and try again."
        const column = defaults.column
        const assigneeId = defaults.assignee_id ?? (taskView.quick.includes("mine") ? currentUserId : null)
        const { data, error } = await insertTask({
            title,
            project_id,
            organization_id: organizationId,
            created_by: currentUserId,
            status: column?.base_status || "todo",
            ...(column?.id && columnsAvailable ? { column_id: column.id } : {}),
            priority: defaults.priority || "medium",
            assignee_id: assigneeId,
            ...(isCrossDepartment ? { team_space_id: defaults.team_space_id || newTaskDepartmentId } : {}),
        })
        if (error) return error
        setProjectTasks((prev) => (prev.some((t) => String(t.id) === String(data.id)) ? prev : [data, ...prev]))
        return null
    }

    // Changing several tasks at once (List view). Each resolves to { message, isError }.
    const selectedTaskList = project_tasks.filter((t) => selectedTaskIds.has(t.id))
    const toggleTaskSelection = (id) => setSelectedTaskIds((prev) => {
        const next = new Set(prev)
        if (next.has(id)) next.delete(id)
        else next.add(id)
        return next
    })
    const setTasksSelected = (ids, isSelected) => setSelectedTaskIds((prev) => {
        const next = new Set(prev)
        ids.forEach((id) => (isSelected ? next.add(id) : next.delete(id)))
        return next
    })
    // Applies a bulk change to the tasks it reached, and offers to put each back
    const applyBulk = async (changes, verb) => {
        const before = new Map(selectedTaskList.map((t) => [t.id, Object.fromEntries(Object.keys(changes).map((key) => [key, t[key] ?? null]))]))
        const results = await updateTasks([...before.keys()], changes)
        const changed = results.filter((r) => !r.error).map((r) => r.id)
        const changedSet = new Set(changed)
        setProjectTasks((prev) => prev.map((t) => (changedSet.has(t.id) ? { ...t, ...changes } : t)))
        const summary = bulkSummary(results, verb)
        if (changed.length === 0) return summary
        return {
            ...summary,
            undo: async () => {
                // Tasks going back to the same values share one request
                const groups = groupBySameValues(changed.map((id) => [id, before.get(id)]))
                const reverted = (await Promise.all(groups.map(({ ids, values }) => updateTasks(ids, values)))).flat()
                const back = new Set(reverted.filter((r) => !r.error).map((r) => r.id))
                setProjectTasks((prev) => prev.map((t) => (back.has(t.id) ? { ...t, ...before.get(t.id) } : t)))
                return bulkSummary(reverted, "Put back")
            },
        }
    }
    const bulkMove = (column) => applyBulk(columnsAvailable ? { status: column.base_status, column_id: column.id || null } : { status: column.base_status }, "Moved")
    const bulkSave = (changes) => applyBulk(changes, "Changed")

    // Deleting: the tasks go at once and are deleted when the Undo toast has
    // gone; if that fails, the ones that weren't deleted come back with a message
    const deleteWithUndo = (tasks) => {
        if (tasks.length === 0) return
        const ids = tasks.map((t) => t.id)
        const idSet = new Set(ids)
        const subtaskCount = project_tasks.filter((t) => t.parent_task_id && idSet.has(t.parent_task_id) && !idSet.has(t.id)).length
        ids.forEach((id) => hiddenTaskIds.current.add(id))
        setProjectTasks((prev) => prev.filter((t) => !idSet.has(t.id)))
        setSelectedTaskIds((prev) => new Set([...prev].filter((id) => !idSet.has(id))))
        if (selectedTaskId && idSet.has(selectedTaskId)) closeTask()
        const what = tasks.length === 1 ? `“${tasks[0].title}”` : `${tasks.length} tasks`
        const keeps = subtaskCount > 0 ? ` ${subtaskCount} subtask${subtaskCount === 1 ? " stays" : "s stay"}.` : ""
        const restore = (list) => {
            list.forEach((t) => hiddenTaskIds.current.delete(t.id))
            setProjectTasks((prev) => [...list.filter((t) => !prev.some((p) => p.id === t.id)), ...prev])
        }
        undoable.offer({
            message: `Deleted ${what}.${keeps}`,
            undo: () => restore(tasks),
            commit: async () => {
                const results = await deleteTasks(ids)
                ids.forEach((id) => hiddenTaskIds.current.delete(id))
                const failed = new Set(results.filter((r) => r.error).map((r) => r.id))
                if (failed.size > 0) {
                    restore(tasks.filter((t) => failed.has(t.id)))
                    showBoardNotice(bulkSummary(results, "Deleted").message)
                }
                const user = await getSessionUser()
                const deleted = tasks.filter((t) => !failed.has(t.id))
                if (deleted.length > 0 && user) {
                    const { data: logs } = await supabase.from("activity_log").insert(deleted.map((t) => ({
                        entity_type: "task", entity_id: t.id, actor_id: user.id, action: "deleted",
                        new_state: { project_id, title: t.title },
                    }))).select("*, actor:users(name, email)")
                    if (logs?.length) setActivityLog((prev) => [...logs, ...prev])
                }
            },
        })
    }
    const bulkDelete = async () => {
        deleteWithUndo(selectedTaskList)
        return null
    }

    // Resolves to an error message for ProjectDeadline, or null once saved.
    // .select() confirms a row changed: permissions can silently update 0 rows (B-06).
    const handleDeadlineSave = async (nextDate) => {
        const { data: updated, error } = await supabase
            .from("project_spaces")
            .update({ due_date: nextDate })
            .eq("id", project_id)
            .select("id")
        if (error || !updated?.length) {
            console.error("Error saving project deadline:", error)
            return "Couldn't save the deadline."
        }
        setProjectDueDate(nextDate || "")
        return null
    }

    // Resolves to an error message for ProjectName, or null once saved (B-06)
    const handleNameSave = async (nextName) => {
        const { data: updated, error } = await supabase
            .from("project_spaces")
            .update({ name: nextName })
            .eq("id", project_id)
            .select("id, name")
        if (error || !updated?.length) {
            console.error("Error renaming project:", error)
            return "Couldn't rename the project."
        }
        setProjectName(updated[0].name)
        announceProjectRenamed(project_id, updated[0].name)
        return null
    }

    // Resolves to an error message for TaskDeadline, or null once saved.
    // .select() confirms a row changed (permissions can silently update 0 rows).
    const handleTaskDeadlineSave = async (taskId, nextDate) => {
        const { data: updated, error } = await supabase
            .from("tasks")
            .update({ due_date: nextDate })
            .eq("id", taskId)
            .select("id")
        if (error || !updated?.length) {
            console.error("Error saving task deadline:", error)
            return "Couldn't save the deadline. Only project managers and admins can change it."
        }
        const withDeadline = t => (String(t.id) === String(taskId) ? { ...t, due_date: nextDate } : t)
        setProjectTasks(prev => prev.map(withDeadline))
        return null
    }

    // ── File handlers
    const fetchFiles = useCallback(async () => {
        if (!project_id) return
        const { data, error } = await supabase
            .from("project_files")
            .select("id, project_id, task_id, name, type, size, path, url, uploaded_by, created_at")
            .eq("project_id", project_id)
            .order("created_at", { ascending: false })
        if (!error) setProjectFiles(await withSignedUrls(data || []))
    }, [project_id])

    const fetchProjectMembers = async () => {
        if (!project_id) return
        const { data, error } = await supabase
            .from("project_members")
            .select("*, user:users(*)")
            .eq("project_id", project_id)
        if (error) console.error("Error fetching project members:", error)
        else setProjectMembers(data || [])
        setIsMembersLoaded(true)
    }

    // ─── Data fetching (UNCHANGED) ────────────────────────────────────────────
    // Resolves to the error, or null once the member list is refreshed
    const removeProjectMember = async (userId) => {
        const { error } = await supabase.from("project_members").delete().eq("project_id", project_id).eq("user_id", userId)
        if (error) {
            console.error("Error removing project member:", error)
            return error
        }
        await fetchProjectMembers()
        return null
    }

    // Adds someone to the project and logs it. Resolves to the error, or null once
    // the member list is refreshed (project_members_insert: project managers only)
    const addProjectMember = async (user) => {
        const { error } = await supabase.from("project_members").insert({ project_id, user_id: user.id })
        if (error) {
            console.error("Error adding project member:", error)
            return error
        }
        await fetchProjectMembers()
        const sessionUser = await getSessionUser()
        await supabase.from("activity_log").insert({
            entity_type: "member", entity_id: user.id,
            actor_id: sessionUser?.id, action: "member_added",
            new_state: { project_id, name: user.name }
        })
        return null
    }

    // App.jsx keys this page by project_id, so switching projects starts from
    // fresh state instead of resetting it here
    useEffect(() => {
        const fetchProject = async () => {
            if (!project_id) return
            // Your organization is looked up alongside the project, not after it,
            // so the people lists (members, assignees) arrive sooner
            const [{ data, error }, myOrgId] = await Promise.all([
                supabase.from("project_spaces").select("*, team_spaces(organization_id)").eq("id", project_id),
                fetchMyOrganizationId(),
            ])
            setIsProjectLoaded(true)
            if (error) console.error("Error fetching project:", error)
            const project = !error && data?.length > 0 ? data[0] : null
            if (project) {
                setProjectName(project.name || "")
                setProjectDueDate(project.due_date || "")
                setProjectDescription(project.description || "")
                setProjectState({ status: project.status || "active", closed_at: project.closed_at || null, closed_by: project.closed_by || null })
                if (project.team_space_id) setTeamSpaceId(project.team_space_id)
            }
            // Always found, even when the project or its lead department can't be read
            // (people who reach it through another of its departments can't see the
            // lead one): the project is then in the user's own organization
            const orgId = project?.team_spaces?.organization_id || myOrgId
            if (orgId) {
                setOrganizationId(orgId)
                fetchOrgUsers(orgId)
            } else {
                console.error("Couldn't find the organization for project", project_id)
                setIsOrgUsersLoaded(true)
            }
        }

        const fetchMyOrganizationId = async () => {
            const user = await getSessionUser()
            if (!user) return null
            const { data, error } = await supabase.from("users").select("organization_id").eq("id", user.id).maybeSingle()
            if (error) console.error("Error fetching your organization:", error)
            return data?.organization_id ?? null
        }

        const fetchOrgUsers = async (orgId) => {
            if (!orgId) return
            const { data, error } = await supabase
                .from("users")
                .select("id, name, email, organization_id, job_title")
                .eq("organization_id", orgId)
            if (error) {
                console.error("Error fetching org users:", error)
            } else {
                setOrgUsers(data || [])
            }
            setIsOrgUsersLoaded(true)
        }

        const fetchTasks = async () => {
            if (!project_id) return
            const [{ data, error }, dependencies] = await Promise.all([loadProjectTasks(project_id), fetchTaskDependencies(project_id)])
            if (!dependencies.error) setTaskDependencies(dependencies.data)
            if (error) { console.error("Error fetching tasks:", error) }
            else {
                // Show statuses as stored; they're only derived when subtasks are edited
                const corrected = data || [];
                setProjectTasks(corrected.filter((t) => !hiddenTaskIds.current.has(t.id)));
                loadLabels(corrected.map((t) => t.id));
            }
            setIsTasksLoaded(true)
        }

        const fetchActivity = async () => {
            if (!project_id) return
            const { data, error } = await fetchProjectActivity(project_id)
            if (!error) setActivityLog(data)
        }

        const fetchUserRole = async () => {
            const authData = { user: await getSessionUser() }
            const userId = authData?.user?.id
            if (!userId) return
            setCurrentUserId(userId)
        }

        fetchProject()
        fetchTasks()
        fetchActivity()
        fetchUserRole()
        fetchFiles()
        // Only sets state after its request returns (the rule can't see past the await)
        // eslint-disable-next-line react-hooks/set-state-in-effect
        fetchProjectMembers()
    }, [project_id])

    // Live: any task change in this project (by anyone, including the database's
    // own task log and automatic unblocking) reloads the tasks and Recent
    // Activity, so the board and the Departments tab show who is holding things
    // up without a refresh; a change to its departments (an invite answered, a
    // part signed off) reloads those.
    // What the live reload compares with, to tell you when a task of yours is unblocked
    const tasksSeenRef = useRef([]) // with their waits (blocked_by)
    const currentUserRef = useRef(null)
    useEffect(() => {
        tasksSeenRef.current = attachDependencies(project_tasks, taskDependencies)
        currentUserRef.current = currentUserId
    }, [project_tasks, taskDependencies, currentUserId])
    useEffect(() => {
        if (!project_id) return
        let reloadTimer = null
        const reload = () => {
            clearTimeout(reloadTimer)
            reloadTimer = setTimeout(async () => {
                const [activity, tasks, dependencies] = await Promise.all([fetchProjectActivity(project_id), loadProjectTasks(project_id), fetchTaskDependencies(project_id)])
                if (!activity.error) setActivityLog(activity.data)
                if (!dependencies.error) setTaskDependencies(dependencies.data)
                if (tasks.error) { console.error("Reloading tasks failed:", tasks.error); return }
                const fresh = tasks.data || []
                const unblocked = dependencies.error
                    ? []
                    : newlyUnblocked(tasksSeenRef.current, attachDependencies(fresh, dependencies.data), currentUserRef.current)
                if (unblocked.length > 0) {
                    setPanelToast({
                        type: "success",
                        title: "Task unblocked",
                        message: unblocked.length === 1
                            ? `You can continue working on “${unblocked[0].title}”.`
                            : `${unblocked.length} of your tasks can go ahead.`,
                    })
                }
                setProjectTasks(fresh.filter((t) => !hiddenTaskIds.current.has(t.id)))
                invalidateHoldups()
            }, ACTIVITY_RELOAD_DELAY_MS)
        }
        const reloadDepartments = () => setDepartmentsVersion((v) => v + 1)
        const channel = supabase
            .channel(`project-live-${project_id}`)
            .on("postgres_changes", { event: "*", schema: "public", table: "tasks", filter: `project_id=eq.${project_id}` }, reload)
            .on("postgres_changes", { event: "*", schema: "public", table: "project_departments", filter: `project_id=eq.${project_id}` }, reloadDepartments)
            .on("postgres_changes", { event: "*", schema: "public", table: "task_dependencies", filter: `project_id=eq.${project_id}` }, reload)
            .subscribe()
        return () => {
            clearTimeout(reloadTimer)
            supabase.removeChannel(channel)
        }
    }, [project_id])

    // Recent Activity again, for entries the database writes itself that no task
    // change announces, e.g. a completed sprint (B-05)
    const reloadActivity = async () => {
        const { data, error } = await fetchProjectActivity(project_id)
        if (!error) setActivityLog(data)
    }

    // ── Delete this project
    const handleDeleteProject = async () => {
        setDeletingProject(true)
        setDeleteProjectError("")
        // Server-side delete: also removes stored files and the project's chat channels
        const { error } = await deleteWorkspaceItem("project", project_id)
        if (error) {
            setDeleteProjectError(error)
            setDeletingProject(false)
            return
        }
        // Navigate home after deletion
        window.location.href = "/"
    }

    const assignedMemberIds = new Set(project_tasks.map(t => t.assignee_id).filter(Boolean))
    const assignedMembers = orgUsers.filter(u => assignedMemberIds.has(u.id))

    const handleFilePick = async (file) => {
        if (!file) return
        setUploadError("")
        const { valid, error } = await validateFile(file)
        if (!valid) {
            setUploadError(error)
            return
        }
        if (pendingUrl) URL.revokeObjectURL(pendingUrl)
        setPendingFile(file)
        setPendingUrl(URL.createObjectURL(file))
    }
    const cancelPending = () => {
        if (pendingUrl) URL.revokeObjectURL(pendingUrl)
        setPendingFile(null); setPendingUrl(null); setUploadError("")
    }
    const confirmUpload = async () => {
        if (!pendingFile) return
        setUploading(true); setUploadError("")
        const path = `${project_id}/${Date.now()}-${pendingFile.name}`
        const { error: storageError } = await supabase.storage
            .from("project-files").upload(path, pendingFile, { contentType: pendingFile.type, upsert: false })
        if (storageError) { setUploadError("Upload failed: " + storageError.message); setUploading(false); return }
        const userData = { user: await getSessionUser() }
        const uploaderName = userData?.user?.email?.split("@")[0] || "You"
        // No stored URL: the bucket is private, links are signed when the list loads
        const { data: fileData, error: dbError } = await supabase.from("project_files").insert({
            project_id, name: pendingFile.name, type: pendingFile.type,
            size: pendingFile.size, path, url: "",
            uploaded_by: uploaderName,
        }).select().single()

        if (!dbError && fileData) {
            const logEntry = {
                entity_type: "file",
                entity_id: fileData.id,
                actor_id: userData?.user?.id,
                action: "file_added",
                new_state: { project_id: project_id, name: pendingFile.name }
            }
            const { data: newLog } = await supabase.from("activity_log").insert(logEntry).select("*, actor:users(name, email)").single()
            if (newLog) setActivityLog(prev => [newLog, ...prev])
        }

        URL.revokeObjectURL(pendingUrl)
        setPendingFile(null); setPendingUrl(null); setShowUploadZone(false); setUploading(false)
        fetchFiles()
    }
    const deleteFile = async (f) => {
        // Record first, then the stored file: a refused delete must not leave a
        // listed file whose contents are gone (B-04)
        setUploadError("")
        const { data: deleted, error } = await supabase.from("project_files").delete().eq("id", f.id).select("id")
        if (error || !deleted?.length) {
            if (error) console.error("Deleting file failed:", error)
            const message = `Couldn't delete "${f.name}". You may not have permission.`
            setUploadError(message)
            setConfirmDeleteId(null)
            return message
        }
        const { error: storageError } = await supabase.storage.from("project-files").remove([f.path])
        if (storageError) console.error("Removing the stored file failed:", storageError)
        {
            const userData = { user: await getSessionUser() }
            const logEntry = {
                entity_type: "file",
                entity_id: f.id,
                actor_id: userData?.user?.id,
                action: "file_removed",
                new_state: { project_id: project_id, name: f.name }
            }
            const { data: newLog } = await supabase.from("activity_log").insert(logEntry).select("*, actor:users(name, email)").single()
            if (newLog) setActivityLog(prev => [newLog, ...prev])
        }
        setConfirmDeleteId(null); fetchFiles()
        return null
    }

    const uploadTaskFile = async (file, taskId) => {
        if (!file || !taskId) return
        setTaskUploading(true)
        setTaskUploadError("")

        const { valid, error } = await validateFile(file)
        if (!valid) {
            setTaskUploadError(error)
            setTaskUploading(false)
            return
        }

        const path = `${project_id}/task-${taskId}/${Date.now()}-${file.name}`
        try {
            const { error: storageError } = await supabase.storage
                .from("project-files").upload(path, file, { contentType: file.type, upsert: false })
            if (storageError) {
                setTaskUploadError("Upload failed: " + storageError.message)
                setTaskUploading(false)
                return
            }
            const userData = { user: await getSessionUser() }
            const uploaderName = userData?.user?.email?.split("@")[0] || "You"
            const { data: fileData, error: dbError } = await supabase.from("project_files").insert({
                project_id,
                task_id: taskId,
                name: file.name,
                type: file.type,
                size: file.size,
                path,
                url: "",
                uploaded_by: uploaderName,
            }).select().single()

            if (dbError) {
                setTaskUploadError("Database save failed: " + dbError.message)
            } else if (fileData) {
                const logEntry = {
                    entity_type: "file",
                    entity_id: fileData.id,
                    actor_id: userData?.user?.id,
                    action: "file_added",
                    new_state: { project_id: project_id, name: file.name, task_id: taskId }
                }
                const { data: newLog } = await supabase.from("activity_log").insert(logEntry).select("*, actor:users(name, email)").single()
                if (newLog) setActivityLog(prev => [newLog, ...prev])
            }
        } catch (err) {
            console.error("Task upload error:", err)
            setTaskUploadError("An unexpected error occurred.")
        } finally {
            setTaskUploading(false)
        }
        fetchFiles()
    }

    const renderPreUploadPreview = () => {
        const isImage = pendingFile?.type?.startsWith("image/")
        const isPDF = pendingFile?.type === "application/pdf"
        const { icon, color, bg } = getFileStyle(pendingFile?.type)
        return (
            <div className="mt-lg border border-line/40 rounded-xl overflow-hidden">
                <div className="bg-surface1 flex items-center justify-center" style={{ minHeight: 220 }}>
                    {isImage && <img src={pendingUrl} alt={pendingFile.name} className="max-w-full max-h-[220px] object-contain rounded" />}
                    {isPDF && <iframe src={pendingUrl} title={pendingFile.name} className="w-full border-0" style={{ height: 220 }} />}
                    {!isImage && !isPDF && (
                        <div className="flex flex-col items-center gap-3 py-8">
                            <div className={`w-16 h-16 ${bg} flex items-center justify-center rounded-2xl`}>
                                <span className={`material-symbols-outlined text-4xl ${color}`} style={{ fontVariationSettings: "'FILL' 1" }}>{icon}</span>
                            </div>
                            <p className="text-muted text-sm">No visual preview for this file type</p>
                        </div>
                    )}
                </div>
                <div className="bg-raised px-md py-sm flex items-center justify-between gap-md border-t border-line/30">
                    <div className="min-w-0">
                        <p className="text-sm text-white font-semibold truncate">{pendingFile?.name}</p>
                        <p className="text-caption text-muted">{formatBytes(pendingFile?.size)}</p>
                    </div>
                    <div className="flex items-center gap-sm shrink-0">
                        <button type="button" onClick={cancelPending} className="px-md py-sm rounded-lg border border-line text-muted hover:bg-line text-sm font-semibold transition-colors cursor-pointer">Cancel</button>
                        <button type="button" onClick={confirmUpload} disabled={uploading} className="px-md py-sm rounded-lg bg-[var(--primary-color)] text-on-accent font-semibold hover:opacity-90 active:scale-95 cursor-pointer flex items-center gap-xs disabled:opacity-60">
                            {uploading
                                ? <><PlanetLoader className="text-[16px]" /> Uploading…</>
                                : <><span className="material-symbols-outlined text-[16px]">cloud_upload</span> Confirm Upload</>}
                        </button>
                    </div>
                </div>
            </div>
        )
    }

    // The project's own department, for the "Delete locked" note: from the project,
    // else your departments, else its department list (that one may say just "Department")
    const lockedDepartmentName = projectDepartmentName
        || myDepartments.find((d) => String(d.team_space_id) === String(teamSpaceId))?.name
        || projectDepartments.find((d) => String(d.team_space_id) === String(teamSpaceId) && d.name !== "Department")?.name
        || null

    // Name and deadline: shown at once when saved, otherwise placeholder bars until the fetch returns
    const isProjectTitleLoading = !project_name && !isProjectLoaded
    // The task filter bar: the same filters (and saved views) on the board,
    // the list and the timeline
    const taskFilterBar = (isTimeline) => (
        <TaskViewToolbar
            isTimeline={isTimeline}
            view={taskView}
            onChange={(changes) => {
                if (changes.mode === "board") setSelectedTaskIds(new Set())
                taskViews.change(changes)
            }}
            shownCount={visibleTasks.length}
            totalCount={boardTasks.length}
            hasDepartments={isCrossDepartment}
            people={projectPeople}
            departmentFilter={isCrossDepartment && <DepartmentFilterBar departments={projectDepartments} filter={departmentFilter} onChange={setDepartmentFilter} />}
            // Saved views also set Board/List, grouping and sorting, which the
            // timeline doesn't show, so they're offered on the Tasks tab only
            views={!isTimeline && taskViews.isSavingAvailable && (
                <SavedViewsMenu
                    views={taskViews.savedViews}
                    activeViewId={taskViews.activeViewId}
                    currentView={taskView}
                    meId={currentUserId}
                    canShare={canDeleteProject === true}
                    onApply={taskViews.apply}
                    onCreate={taskViews.create}
                    onUpdate={taskViews.update}
                    onDelete={taskViews.remove}
                    onReset={taskViews.reset}
                />
            )}
        />
    )
    const clearTaskFilters = () => { taskViews.change(CLEARED_FILTERS); setDepartmentFilter({ departmentId: null, isBlockedOnly: false }) }

    const isDeadlinePending = !project_due_date && (!isProjectLoaded || canDeleteProject === null)
    const projectDeadline = isDeadlinePending
        ? <div className="h-7 w-32 rounded-full bg-line animate-pulse" aria-label="Loading deadline" />
        : <ProjectDeadline dueDate={project_due_date} canEdit={canDeleteProject === true} onSave={handleDeadlineSave} />

    return (
        <div className="bg-canvas min-h-screen text-white font-sans antialiased">
            <Sidebar onCollapsedChange={setSidebarCollapsed} />
            <Header />
            {/* relative: anything positioned inside (e.g. a table's sr-only label) is
                placed within this scroll area, not the page, so the page itself never
                grows taller than the window and scrolls along with it */}
            <main className={`${sidebarCollapsed ? "md:ml-[72px]" : "md:ml-[260px]"} relative p-4 md:p-lg h-[calc(100vh-64px)] overflow-y-auto scroll-hide transition-all duration-300 ease-out`}>
                {recordView && (
                    <RecordScreen
                        projectId={project_id}
                        definition={workspace.definition}
                        people={projectPeople}
                        currentUserId={currentUserId}
                        canEdit={canAddTasks === true}
                        canManage={canDeleteProject === true}
                        tasks={project_tasks}
                        columns={boardColumns}
                        onTaskCreated={addCreatedFollowUp}
                    />
                )}
                {/* The tabs stay mounted under a record page, so Back finds them as they were */}
                <div hidden={Boolean(recordView)}>
                {/* Project Header */}
                <div className="mb-lg">
                    <PageHeader
                        title={project_name ? <ProjectName key={project_name} name={project_name} canEdit={canDeleteProject === true} onSave={handleNameSave} /> : "Project not found"}
                        isTitleLoading={isProjectTitleLoading}
                        meta={(
                            <>
                                {projectDeadline}
                                {projectState.status === "closed" && (
                                    <span className="px-2.5 py-1 rounded-full border border-line text-caption font-semibold text-soft flex items-center gap-1" title="Closed from the Resolve tab; its managers can reopen it there">
                                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">lock</span>
                                        Closed
                                    </span>
                                )}
                                {isCrossDepartment && (
                                    <ProjectHealthPill
                                        health={projectHealth({ departments: projectDepartments, tasks: linkedTasks, projectDueDate: project_due_date })}
                                        onOpen={() => setActiveTab("departments")}
                                    />
                                )}
                            </>
                        )}
                    >
                        {/* Tabs scroll sideways on a phone */}
                        <Tabs
                            label="Project sections"
                            value={activeTab}
                            onChange={setActiveTab}
                            items={templateTabs ? templateTabs.main : [
                                { id: "summary", label: "Summary", icon: "dashboard" },
                                { id: "tasks", label: "Orbit", icon: "view_kanban" },
                                // Collab projects only
                                ...(isCollab ? [
                                    { id: "departments", label: "Departments", icon: "lan" },
                                    { id: "timeline", label: "Timeline", icon: "view_timeline" },
                                    { id: "resolve", label: "Resolve", icon: "bolt" },
                                ] : []),
                                { id: "sprint", label: "Sprint", icon: "directions_run" },
                                // An internal project shows these in the row too
                                ...(isCollab ? [] : OTHER_PROJECT_TABS),
                            ]}
                            // On a Collab project the rest sit under "More" (the open one shows in the row),
                            // with, for its managers, a way to bring in yet another department
                            overflow={templateTabs ? templateTabs.overflow : (isCollab ? [
                                ...OTHER_PROJECT_TABS,
                                ...(canDeleteProject === true ? [{ id: "add-department", label: "Add a department", icon: "group_add", onSelect: () => setIsAddingDepartment(true) }] : []),
                            ] : [])}
                            end={canDeleteProject === null ? null : (
                                <>
                                    {canAddDepartment && (
                                        <button
                                            type="button"
                                            onClick={() => setIsAddingDepartment(true)}
                                            title="Make this a Collab project by bringing in another department"
                                            className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-md text-muted hover:text-white hover:bg-surface2 transition-colors cursor-pointer text-ui font-medium"
                                        >
                                            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">group_add</span>
                                            <span className="hidden lg:inline">Add a department</span>
                                        </button>
                                    )}
                                    {/* Trash — only when the server allows deleting this project */}
                                    {canDeleteProject === true && (
                                        <button
                                            type="button"
                                            title="Delete this project"
                                            onClick={() => setShowDeleteConfirm(true)}
                                            aria-label="Delete this project"
                                            className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-md text-muted hover:text-danger hover:bg-danger/10 transition-colors cursor-pointer text-ui font-medium"
                                        >
                                            <span className="material-symbols-outlined text-[18px]">delete</span>
                                            <span className="hidden lg:inline">Delete project</span>
                                        </button>
                                    )}
                                    {canDeleteProject === false && (
                                        // Compact pill; the full reason shows in a tooltip on hover or focus
                                        <span
                                            tabIndex={0}
                                            aria-describedby="delete-locked-reason"
                                            className="group relative shrink-0 flex items-center gap-1.5 whitespace-nowrap rounded-md border border-line bg-panel px-2.5 py-1.5 text-small font-medium text-muted cursor-help outline-none hover:text-danger hover:border-danger/40 hover:bg-danger/10 focus-visible:text-danger focus-visible:border-danger/40 focus-visible:bg-danger/10 focus-visible:ring-2 focus-visible:ring-danger/30 transition-colors"
                                        >
                                            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">lock</span>
                                            Delete locked
                                            <span
                                                id="delete-locked-reason"
                                                role="tooltip"
                                                className="pointer-events-none absolute right-0 top-full z-50 mt-2 w-64 whitespace-normal rounded-lg border border-line bg-surface1 px-3 py-2 text-left text-small font-normal leading-relaxed text-soft shadow-xl opacity-0 translate-y-1 transition-all duration-150 group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0"
                                            >
                                                {/* Every project has a department; its name may just not be readable here */}
                                                Only an admin or team lead of {lockedDepartmentName
                                                    ? <span className="text-white font-semibold">{lockedDepartmentName}</span>
                                                    : "this project's department"} can delete this project.
                                            </span>
                                        </span>
                                    )}
                                </>
                            )}
                        />
                    </PageHeader>
                </div>
                {/* Tab Contents */}
                <div id="content-area">
                    {workspace.status === "error" && <p role="alert" className="mb-md text-small text-danger">{workspace.error}</p>}
                    {/* A template's own tabs (Overview, its tables, Reports) */}
                    {activeTemplateTab && (
                        <WorkspaceTabContent
                            tab={activeTemplateTab}
                            definition={workspace.definition}
                            projectId={project_id}
                            people={projectPeople}
                            currentUserId={currentUserId}
                            canEdit={canAddTasks === true}
                            canManage={canDeleteProject === true}
                            tasks={project_tasks}
                            onTaskCreated={addCreatedFollowUp}
                        />
                    )}
                    {/* Summary Tab */}
                    {activeTab === "summary" && isOrdinaryProject && (
                        <div className="tab-pane block" id="section-summary">
                            {projectDescription && (
                                <p className="mb-lg max-w-3xl text-sm text-soft leading-relaxed">{projectDescription}</p>
                            )}
                            <div className="bento-grid">
                                {/* Task Status Overview */}
                                <div className="col-span-12 bg-raised border border-line p-xl rounded-xl mb-lg">
                                    <h3 className="font-headline-lg text-xl mb-xl text-white">Task Overview</h3>
                                    <div className="space-y-lg max-w-3xl">
                                        {/* Same columns and counts as the Tasks board, custom columns included */}
                                        {[...boardColumns, OVERDUE_COLUMN].map(column => ({
                                            key: column.key,
                                            label: column.name,
                                            count: (tasksByColumn[column.key] ?? []).length,
                                            color: column.isOverdue ? 'text-error' : column.base_status === 'done' ? 'text-accent-ink' : 'text-white',
                                            barColor: column.isOverdue ? 'bg-error' : column.base_status === 'done' ? 'bg-[var(--primary-color)]' : 'bg-muted',
                                        })).map(stat => {
                                            const total = Math.max(1, project_tasks.length);
                                            const percent = (stat.count / total) * 100;
                                            return (
                                                <div key={stat.key} className="flex items-center gap-6">
                                                    <span className={`w-28 text-right font-headline-sm tracking-wide ${stat.color}`}>{stat.label}</span>
                                                    <div className="flex-1 h-3.5 bg-line rounded-full overflow-hidden">
                                                        <div className={`h-full ${stat.barColor} rounded-full transition-all duration-1000`} style={{ width: `${percent}%` }}></div>
                                                    </div>
                                                    <span className="w-12 font-headline-sm text-white">{stat.count}</span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Recent Activity Feed (Full Width) */}
                                <div className="col-span-12 bg-raised border border-line p-lg rounded-xl">
                                    <div className={`flex items-center gap-2 ${isActivityCollapsed ? "" : "mb-lg"}`}>
                                        <button
                                            type="button"
                                            onClick={() => setIsActivityCollapsed(v => !v)}
                                            aria-expanded={!isActivityCollapsed}
                                            aria-controls="project-recent-activity"
                                            title={isActivityCollapsed ? "Expand recent activity" : "Collapse recent activity"}
                                            className="w-7 h-7 rounded-lg bg-canvas border border-line hover:border-line-strong text-muted hover:text-white flex items-center justify-center transition-all cursor-pointer"
                                        >
                                            <span className={`material-symbols-outlined text-[18px] transition-transform duration-200 ${isActivityCollapsed ? "-rotate-90" : ""}`}>expand_more</span>
                                        </button>
                                        <h3 className="font-headline-md text-lg text-white">Recent Activity</h3>
                                    </div>
                                    <div id="project-recent-activity" hidden={isActivityCollapsed} className="space-y-lg overflow-y-auto max-h-[600px] scroll-hide">
                                        {visibleActivity.length === 0 ? (
                                            <p className="text-muted text-sm">No recent activity found.</p>
                                        ) : (
                                            visibleActivity.map(activity => (
                                                <div key={activity.id} className="flex gap-sm">
                                                    <div className="w-8 h-8 shrink-0 rounded-full overflow-hidden bg-line flex items-center justify-center font-semibold text-xs text-muted uppercase">
                                                        <PersonPhoto userId={activity.actor_id} fallback={activity.actor?.name?.charAt(0) || '?'} />
                                                    </div>
                                                    <div className="flex-1">
                                                        <p className="text-xs leading-snug">
                                                            <span className="text-primary font-semibold">{activity.actor?.name || 'Unknown User'}</span>
                                                            {' '}
                                                            {activity.action === "created" && activity.entity_type === "project" && (
                                                                <>created the project <span className="text-primary-fixed-dim font-semibold">{activity.new_state?.project_name}</span></>
                                                            )}
                                                            {activity.action === "created" && activity.entity_type !== "project" && (
                                                                <>created task <span className="text-primary-fixed-dim font-semibold">{activity.new_state?.title}</span></>
                                                            )}
                                                            {activity.action === "updated" && (
                                                                <>updated task <span className="text-primary-fixed-dim font-semibold">{activity.new_state?.title}</span></>
                                                            )}
                                                            {activity.action === "member_added" && (
                                                                <>added <span className="text-primary-fixed-dim font-semibold">{activity.new_state?.name || "a member"}</span> to the project</>
                                                            )}
                                                            {activity.action === "deleted" && (
                                                                <>deleted task <span className="text-error font-semibold">{activity.new_state?.title}</span></>
                                                            )}
                                                            {activity.action === "status_changed" && (
                                                                <>moved task <span className="text-primary-fixed-dim font-semibold">{activity.new_state?.title}</span> to <span className="text-white capitalize border border-line rounded px-1">{activity.new_state?.status?.replace("_", " ")}</span></>
                                                            )}
                                                            {activity.action === "priority_changed" && (
                                                                <>changed priority of task <span className="text-primary-fixed-dim font-semibold">{activity.new_state?.title}</span> to <span className="text-white capitalize border border-line rounded px-1">{activity.new_state?.priority}</span></>
                                                            )}
                                                            {activity.action === "file_added" && (
                                                                <>uploaded file <span className="text-primary-fixed-dim font-semibold">{activity.new_state?.name}</span></>
                                                            )}
                                                            {activity.action === "file_removed" && (
                                                                <>deleted file <span className="text-error font-semibold">{activity.new_state?.name}</span></>
                                                            )}
                                                            {activity.action === "sprint_started" && (
                                                                <>started <span className="text-primary-fixed-dim font-semibold">{activity.new_state?.name}</span> with {activity.new_state?.totalTasks} task{activity.new_state?.totalTasks === 1 ? "" : "s"}{activity.new_state?.committedPoints > 0 && ` (${activity.new_state.committedPoints} pts)`}</>
                                                            )}
                                                            {["department_invited", "department_joined", "department_declined", "department_added", "department_removed"].includes(activity.action) && (
                                                                <>{{ department_invited: "invited", department_joined: "accepted the invite for", department_declined: "declined the invite for", department_added: "added", department_removed: "removed" }[activity.action]} <span className="text-primary-fixed-dim font-semibold">{activity.new_state?.department || "a department"}</span>{activity.action === "department_invited" ? " to work on this project" : ""}</>
                                                            )}
                                                            {activity.action === "department_nudged" && (
                                                                <>nudged <span className="text-primary-fixed-dim font-semibold">{activity.new_state?.department || "a department"}</span> about this project</>
                                                            )}
                                                            {activity.action === "sprint_completed" && (
                                                                <>completed {activity.new_state?.name ? <span className="text-primary-fixed-dim font-semibold">{activity.new_state.name}</span> : "a sprint"} with <span className="text-accent-ink font-semibold">{activity.new_state?.completionPercent}%</span> done ({activity.new_state?.completedCount}/{activity.new_state?.totalTasks} tasks)</>
                                                            )}
                                                        </p>
                                                        <p className="text-muted text-micro mt-xs">{new Date(activity.created_at).toLocaleString()}</p>
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Sprint Tab */}
                    {activeTab === "departments" && departmentsError && (
                        <p role="alert" className="mb-md text-xs text-danger">{departmentsError} Reload the page to try again.</p>
                    )}
                    {activeTab === "departments" && hasDepartmentsTab && (
                        <DepartmentsTab
                            projectId={project_id}
                            projectDueDate={project_due_date}
                            departments={projectDepartments}
                            invitedDepartments={invitedDepartments}
                            tasks={linkedTasks}
                            orgUsers={orgUsers}
                            memberIds={isMembersLoaded ? projectMembers.map((m) => m.user_id) : null}
                            currentUserId={currentUserId}
                            canManage={canDeleteProject === true}
                            leadsDepartment={leadsDepartment}
                            onResolve={(departmentId) => { setDepartmentFilter({ departmentId, isBlockedOnly: false }); setActiveTab("tasks") }}
                            onOpenTask={openTask}
                            onDepartmentsChanged={() => setDepartmentsVersion((v) => v + 1)}
                        />
                    )}
                    {activeTab === "timeline" && (
                        <div className="space-y-lg">
                            {taskFilterBar(true)}
                            <ProjectTimeline
                                tasks={visibleTasks}
                                allTasks={linkedTasks}
                                isFiltered={visibleTasks.length < boardTasks.length || boardTasks.length < linkedTasks.length}
                                onClearFilters={clearTaskFilters}
                                departments={isCrossDepartment ? projectDepartments : []}
                                projectDueDate={project_due_date}
                                people={orgUsers}
                                onOpenTask={openTask}
                            />
                        </div>
                    )}
                    {activeTab === "resolve" && (
                        <ResolveTab
                            projectId={project_id}
                            project={projectState}
                            departments={projectDepartments}
                            invitedDepartments={invitedDepartments}
                            tasks={linkedTasks}
                            people={orgUsers}
                            canManage={canDeleteProject === true}
                            canNudge={canDeleteProject === true || projectDepartments.some((d) => d.lead_id && d.lead_id === currentUserId)}
                            canComplete={canAddTasks === true}
                            canReassign={canEditTask}
                            canChangeDueDate={canEditTaskDeadline}
                            onCompleteTask={async (task) => {
                                const done = boardColumns.find((c) => c.base_status === "done")
                                if (!done) return "This board has no Done column."
                                const message = await moveTask(task, done)
                                return message?.startsWith("Couldn't") ? message : null
                            }}
                            onOpenTask={openTaskAt}
                            onShowDepartmentTasks={(departmentId) => { setDepartmentFilter({ departmentId, isBlockedOnly: false }); setActiveTab("tasks") }}
                            onGoToDepartments={hasDepartmentsTab ? () => setActiveTab("departments") : null}
                            onStatusChanged={(status) => setProjectState((prev) => ({
                                ...prev,
                                status,
                                closed_at: status === "closed" ? new Date().toISOString() : null,
                                closed_by: status === "closed" ? currentUserId : null,
                            }))}
                        />
                    )}
                    {activeTab === "sprint" && (
                        <SprintTab
                            projectId={project_id}
                            tasks={project_tasks}
                            onTasksChange={setProjectTasks}
                            canManage={canDeleteProject === true}
                            members={projectMembers}
                            onOpenTask={openTask}
                            onActivityLogged={reloadActivity}
                        />
                    )}

                    {/* Messages Tab */}
                    {activeTab === "messages" && (
                        <div className="tab-pane block h-full">
                            <GroupChat 
                                projectId={project_id} 
                                currentUserId={currentUserId} 
                                members={orgUsers} 
                            />
                        </div>
                    )}

                    {/* Tasks Tab — Orbit Board */}
                    {activeTab === "tasks" && (
                        <div className="tab-pane block" id="section-tasks">
                            <div className="flex items-start gap-md">
                                <div className="flex-1 min-w-0">
                                    {taskFilterBar(false)}
                                </div>
                                <Button variant="secondary" size="sm" icon="download" aria-label="Export CSV" title="Download the tasks shown as a CSV file" onClick={exportTasksCsv} disabled={visibleTasks.length === 0}>
                                    <span className="hidden sm:inline">Export CSV</span>
                                </Button>
                                {canAddTasks === true && (
                                    <Button variant="primary" size="sm" icon="add" aria-label="Add Task" onClick={() => { setCreateTaskInitialStatus("todo"); setIsCreateTaskModalOpen(true) }}>
                                        <span className="hidden sm:inline">Add Task</span>
                                    </Button>
                                )}
                            </div>
                            {boardNotice && (
                                <div role="status" className="mt-md px-md py-sm rounded-lg border border-warning/40 bg-warning/10 text-warning text-xs">
                                    {boardNotice}
                                </div>
                            )}
                            {canDeleteProject === true && !columnsAvailable && (
                                <p className="mt-md text-small text-muted">
                                    Custom columns need a database update: run the <span className="text-white">20261026100000_project_columns</span> migration in Supabase.
                                </p>
                            )}
                            {!isTasksLoaded && (taskView.mode === "list" ? <ListSkeleton /> : <BoardSkeleton />)}
                            {isTasksLoaded && visibleTasks.length === 0 && (
                                <TasksEmptyState
                                    isFiltered={boardTasks.length > 0}
                                    canAdd={canAddTasks === true}
                                    onClear={clearTaskFilters}
                                    onAdd={() => { setCreateTaskInitialStatus("todo"); setIsCreateTaskModalOpen(true) }}
                                />
                            )}
                            {isTasksLoaded && taskView.mode === "list" && (
                                <TaskListView
                                    groups={listGroups}
                                    isGrouped={taskView.groupBy !== "none"}
                                    selectedIds={selectedTaskIds}
                                    canQuickAdd={canAddTasks === true}
                                    onQuickAdd={quickAddTask}
                                    onToggleMany={setTasksSelected}
                                    columns={boardColumns}
                                    columnKeyOf={(t) => columnKeyForTask(t, boardColumns)}
                                    people={projectPeople}
                                    departmentName={departmentNameOf}
                                    parentOf={(t) => parentOf(t, tasksById)}
                                    isCrossDepartment={isCrossDepartment}
                                    can={{ edit: canEditTask, move: canAddTasks === true, editDeadline: canEditTaskDeadline }}
                                    handlers={{
                                        onOpen: openTask,
                                        onToggleSelect: toggleTaskSelection,
                                        onMove: moveTask,
                                        onSave: (task, changes) => saveTask(task.id, changes),
                                        onDeadline: (task, date) => handleTaskDeadlineSave(task.id, date),
                                        onNotice: showBoardNotice,
                                    }}
                                />
                            )}
                            {taskView.mode === "list" && selectedTaskList.length > 0 && (
                                <BulkBar
                                    count={selectedTaskList.length}
                                    columns={boardColumns}
                                    people={projectPeople}
                                    canDelete={selectedTaskList.some((t) => canDeleteProject === true || t.created_by === currentUserId)}
                                    onMove={bulkMove}
                                    onSave={bulkSave}
                                    onDelete={bulkDelete}
                                    onClear={() => setSelectedTaskIds(new Set())}
                                />
                            )}
                            {isTasksLoaded && taskView.mode === "board" && (
                            // On phones the board scrolls a column at a time
                            <div className="flex gap-md overflow-x-auto scroll-hide pb-md mt-md snap-x snap-mandatory md:snap-none scroll-px-4" style={{ minHeight: 'calc(100vh - 280px)' }}>
                                {[...boardColumns, OVERDUE_COLUMN].map((column, columnIndex) => {
                                    const columnTasks = boardTasksByColumn[column.key] ?? [];
                                    // "Overdue" is derived from the due date, not a column you can drop into
                                    const acceptsDrop = !column.isOverdue;
                                    const isDropTarget = acceptsDrop && (draggingColumnKey ? columnDropKey === column.key : dragOverColumn === column.key);
                                    const editable = canManageColumns && !column.isOverdue;
                                    return (
                                        <div
                                            key={column.key}
                                            onDragOver={acceptsDrop ? (e) => {
                                                e.preventDefault()
                                                if (draggingColumnKey) setColumnDropKey(column.key)
                                                else setDragOverColumn(column.key)
                                            } : undefined}
                                            onDragLeave={acceptsDrop ? (e) => {
                                                if (!e.currentTarget.contains(e.relatedTarget)) { setDragOverColumn(null); setColumnDropKey(null) }
                                            } : undefined}
                                            onDrop={acceptsDrop ? (e) => {
                                                if (draggingColumnKey) {
                                                    e.preventDefault()
                                                    const fromKey = draggingColumnKey
                                                    setDraggingColumnKey(null)
                                                    setColumnDropKey(null)
                                                    handleMoveColumn(fromKey, columnIndex)
                                                } else {
                                                    handleDrop(e, column)
                                                }
                                            } : undefined}
                                            className={`orbit-column snap-start flex-shrink-0 w-[85vw] max-w-[320px] sm:w-[280px] flex flex-col rounded-xl transition-all duration-200 bg-raised/50 border ${isDropTarget ? 'border-accent-ink bg-[var(--primary-color)]/5' : 'border-line/30'} ${draggingColumnKey === column.key ? 'opacity-50' : ''}`}
                                        >
                                            {/* Column Header */}
                                            <BoardColumnHeader
                                                column={column}
                                                count={columnTasks.length}
                                                dotColor={column.isOverdue ? "bg-error" : statusInfo(column.base_status).dot}
                                                editable={editable}
                                                canMoveLeft={columnIndex > 0}
                                                canMoveRight={columnIndex < boardColumns.length - 1}
                                                canDelete={boardColumns.length > 1}
                                                onRename={(name) => handleRenameColumn(column, name)}
                                                onMoveLeft={() => handleMoveColumn(column.key, columnIndex - 1)}
                                                onMoveRight={() => handleMoveColumn(column.key, columnIndex + 1)}
                                                onDelete={() => { setDeleteColumnError(""); setColumnToDelete(column) }}
                                                onDragStart={(e) => {
                                                    e.dataTransfer.effectAllowed = "move"
                                                    e.dataTransfer.setData("text/plain", column.key)
                                                    setDraggingColumnKey(column.key)
                                                }}
                                                onDragEnd={() => { setDraggingColumnKey(null); setColumnDropKey(null) }}
                                            />

                                            {/* Task Cards */}
                                            <div className="flex-1 overflow-y-auto scroll-hide px-sm space-y-sm pb-sm">
                                                {columnTasks.map(task => (
                                                    <div
                                                        key={task.id}
                                                        draggable
                                                        onDragStart={(e) => handleDragStart(e, task.id)}
                                                        onDragEnd={() => setDragOverColumn(null)}
                                                        onClick={() => openTask(task)}
                                                        className={`bg-raised border border-line rounded-lg p-md cursor-grab active:cursor-grabbing hover:border-accent-ink/50 transition-all group ${HOLDUP_EDGE[holdupRoles.get(String(task.id))] || ""}`}
                                                    >
                                                        {/* Type and priority */}
                                                        <div className="mb-sm flex items-center flex-wrap gap-xs">
                                                            <TaskTypeIcon type={task.type} />
                                                            {task.type === "bug" && <SeverityBadge severity={task.severity} />}
                                                            <span className={`inline-flex items-center gap-xs px-sm py-[2px] rounded text-micro font-semibold uppercase ${task.priority === 'urgent' ? 'bg-error/15 text-error' :
                                                                task.priority === 'high' ? 'bg-warning/15 text-warning' :
                                                                    task.priority === 'medium' ? 'bg-tertiary/15 text-tertiary' :
                                                                        'bg-primary-fixed-dim/15 text-primary-fixed-dim'
                                                                }`}>
                                                                <span className={`w-1.5 h-1.5 rounded-sm ${task.priority === 'urgent' ? 'bg-error' :
                                                                    task.priority === 'high' ? 'bg-warning' :
                                                                        task.priority === 'medium' ? 'bg-tertiary' :
                                                                            'bg-primary-fixed-dim'
                                                                    }`}></span>
                                                                {task.priority || 'Normal'}
                                                            </span>
                                                            {/* In the Overdue column, show the task's real status */}
                                                            {column.key === "overdue" && (
                                                                <span className="inline-flex items-center px-sm py-[2px] rounded text-micro font-semibold uppercase bg-line text-soft">
                                                                    {statusLabel(task.status, { board: true })}
                                                                </span>
                                                            )}
                                                        </div>

                                                        {/* Key, and the parent when it's a subtask */}
                                                        <TaskCardContext task={task} parent={parentOf(task, tasksById)} />

                                                        {/* Task Title */}
                                                        <h4 className="text-sm text-white font-semibold leading-snug mb-xs">{task.title}</h4>
                                                        <LabelChips labelIds={taskLabelIds.get(task.id) || []} labels={orgLabels} />
                                                        {task.type === "epic"
                                                            ? <EpicCardProgress epic={task} tasks={project_tasks} />
                                                            : epicOf(task, project_tasks) && <div className="mb-xs"><EpicChip epic={epicOf(task, project_tasks)} /></div>}

                                                        {/* Waiting on another department / holding others up */}
                                                        <TaskDependencyNote task={task} tasks={linkedTasks} departments={isCrossDepartment ? projectDepartments : []} />

                                                        {/* Description */}
                                                        {task.description && (
                                                            <p className="text-caption text-muted/70 leading-relaxed mb-md" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{task.description}</p>
                                                        )}

                                                        {/* Subtasks and checklist progress */}
                                                        <TaskCardProgress task={task} tasks={linkedTasks} />

                                                        {/* Footer */}
                                                        <div className="flex items-center justify-between mt-auto pt-sm border-t border-line/20">
                                                            <div className="flex items-center gap-sm text-muted">
                                                                {(() => {
                                                                    const assignee = orgUsers.find(u => u.id === task.assignee_id);
                                                                    return task.assignee_id ? (
                                                                        <div className="relative w-5 h-5 rounded-full bg-surface1 border border-line flex items-center justify-center" title={assignee?.name || 'Assigned'}>
                                                                            {/* Clipped on its own so the away dot can sit outside the circle */}
                                                                            <span className="w-full h-full rounded-full overflow-hidden flex items-center justify-center text-micro font-semibold text-muted uppercase">
                                                                                <PersonPhoto userId={task.assignee_id} fallback={assignee?.name?.charAt(0) || '?'} />
                                                                            </span>
                                                                            <AwayDot person={awayPeriods.get(task.assignee_id)} />
                                                                        </div>
                                                                    ) : null;
                                                                })()}
                                                            </div>
                                                            <div className="flex items-center gap-sm text-muted">
                                                                {task.due_date && (
                                                                    <span className="flex items-center gap-[3px] text-micro">
                                                                        <span className="material-symbols-outlined text-[13px]">calendar_today</span>
                                                                        {task.due_date.includes('T') || task.due_date.includes(' ')
                                                                            ? new Date(task.due_date).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })
                                                                            : new Date(task.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                                                    </span>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => { e.stopPropagation(); deleteWithUndo([task]); }}
                                                                    className="text-muted hover:text-error transition-colors cursor-pointer opacity-0 group-hover:opacity-100"
                                                                    title="Delete Task"
                                                                >
                                                                    <span className="material-symbols-outlined text-[13px]">delete</span>
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))}
                                                {columnTasks.length === 0 && (
                                                    <div className="flex flex-col items-center justify-center py-xl text-center opacity-40">
                                                        <span className="material-symbols-outlined text-[32px] text-muted mb-xs">drag_indicator</span>
                                                        <p className="text-caption text-muted">{column.isOverdue ? "No overdue tasks" : "Drag tasks here"}</p>
                                                    </div>
                                                )}
                                            </div>
                                            {!column.isOverdue && canAddTasks === true && (
                                                <div className="px-sm pb-sm">
                                                    <QuickAddTask onAdd={(title) => quickAddTask(title, { column })} />
                                                </div>
                                            )}
                                        </div>
                                    )
                                })}
                                {canManageColumns && <AddColumnTile columns={boardColumns} onAdd={handleAddColumn} saving={columnSaving} />}
                            </div>
                            )}
                            {/* Collab projects only */}
                            {isCollab && (
                                <DependencySummaryBar
                                    tasks={linkedTasks}
                                    departments={taskModalDepartments}
                                    hasAnyDependency={taskDependencies.some((d) => !d.resolved_at)}
                                    viewLabel="View dependencies"
                                    onView={() => setActiveTab("departments")}
                                />
                            )}
                        </div>
                    )}

                    {/* Public Files Tab */}
                    {activeTab === "files" && (
                        <div className="tab-pane block" id="section-files">
                            <div className="bg-raised p-lg rounded-xl glass-panel">
                                {/* Header */}
                                <div className="flex items-center justify-between mb-lg">
                                    <div className="flex items-center gap-sm">
                                        <span className="material-symbols-outlined text-primary-fixed-dim">move_to_inbox</span>
                                        <h3 className="font-headline-md text-lg">Project Files</h3>
                                        <span className="text-caption text-muted">
                                            {projectFiles.length} file{projectFiles.length !== 1 ? "s" : ""}
                                        </span>
                                    </div>
                                    <button type="button"
                                        onClick={() => { if (showUploadZone) { cancelPending(); setShowUploadZone(false) } else setShowUploadZone(true) }}
                                        className="flex items-center gap-xs text-caption text-primary-fixed-dim font-label-md uppercase tracking-wide hover:underline cursor-pointer">
                                        <span className="material-symbols-outlined text-[16px]">{showUploadZone ? "close" : "upload"}</span>
                                        {showUploadZone ? "Close" : "Upload"}
                                    </button>
                                </div>

                                {/* Upload zone */}
                                {showUploadZone && (
                                    <div className="mb-lg">
                                        <input ref={fileInputRef} type="file" accept={ACCEPTED} className="hidden"
                                            onChange={(e) => handleFilePick(e.target.files[0])} />
                                        {!pendingFile && (
                                            <div
                                                className={`rounded-xl border-2 border-dashed p-10 flex flex-col items-center justify-center gap-3 cursor-pointer transition-colors ${dragOver ? "border-accent-ink bg-[var(--primary-color)]/10" : "border-line hover:border-outline hover:bg-line/50"}`}
                                                onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                                                onDragLeave={() => setDragOver(false)}
                                                onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFilePick(e.dataTransfer.files[0]) }}
                                                onClick={() => fileInputRef.current?.click()}>
                                                <span className="material-symbols-outlined text-muted text-6xl">upload_file</span>
                                                <p className="text-sm text-white font-semibold">Drop a file here or click to browse</p>
                                                <p className="text-small text-muted text-center">JPG · PNG · PDF · DOCX · XLSX · ZIP · CSV and more</p>
                                                <p className="text-caption text-muted/70 text-center">Max file size: {MAX_FILE_SIZE_MB} MB · Files are screened for viruses and disguised executables</p>
                                            </div>
                                        )}
                                        {pendingFile && renderPreUploadPreview()}
                                        {uploadError && <p className="mt-2 text-xs text-error">{uploadError}</p>}
                                    </div>
                                )}

                                {/* File list */}
                                {projectFiles.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
                                        <span className="material-symbols-outlined text-muted text-5xl">folder_open</span>
                                        <p className="text-muted text-sm">No files uploaded yet.</p>
                                        <p className="text-small text-muted">Click <strong>Upload</strong> above to add the first file.</p>
                                    </div>
                                ) : (
                                    <div className="space-y-sm">
                                        {projectFiles.map((f) => {
                                            const { icon, color, bg } = getFileStyle(f.type)
                                            const isConfirming = confirmDeleteId === f.id
                                            return (
                                                <div key={f.id} className="rounded-lg overflow-hidden">
                                                    <div
                                                        className={`flex items-center justify-between p-sm transition-colors group cursor-pointer ${isConfirming ? "bg-error/5" : "hover:bg-line"}`}
                                                        onClick={() => { if (!isConfirming) setReviewFile(f) }}>
                                                        <div className="flex items-center gap-md">
                                                            {f.type?.startsWith("image/") ? (
                                                                <img src={f.url} alt={f.name} className="w-10 h-10 rounded-lg object-cover shrink-0" />
                                                            ) : (
                                                                <div className={`w-10 h-10 ${bg} flex items-center justify-center rounded-lg shrink-0`}>
                                                                    <span className={`material-symbols-outlined ${color}`} style={{ fontVariationSettings: "'FILL' 1" }}>{icon}</span>
                                                                </div>
                                                            )}
                                                            <div>
                                                                <p className={`text-sm ${isConfirming ? "text-error" : "text-primary"}`}>{f.name}</p>
                                                                <p className="text-muted text-caption">
                                                                    {f.uploaded_by ? `Added by ${f.uploaded_by}` : "Uploaded"}
                                                                    {f.size ? ` · ${formatBytes(f.size)}` : ""}
                                                                    {f.created_at ? ` · ${new Date(f.created_at).toLocaleDateString()}` : ""}
                                                                </p>
                                                            </div>
                                                        </div>
                                                        {!isConfirming && (
                                                            <div className="flex items-center gap-sm opacity-0 group-hover:opacity-100 transition-opacity">
                                                                <button type="button" title="Preview"
                                                                    onClick={(e) => { e.stopPropagation(); setReviewFile(f) }}
                                                                    className="material-symbols-outlined text-muted hover:text-white transition-colors text-[18px]">visibility</button>
                                                                <a href={downloadUrl(f.url, f.name)} download={f.name} target="_blank" rel="noreferrer"
                                                                    title="Download" onClick={(e) => e.stopPropagation()}
                                                                    className="material-symbols-outlined text-muted hover:text-white transition-colors text-[18px]">download</a>
                                                                <button type="button" title="Delete"
                                                                    onClick={(e) => { e.stopPropagation(); setConfirmDeleteId(f.id) }}
                                                                    className="material-symbols-outlined text-muted hover:text-error transition-colors text-[18px]">delete</button>
                                                            </div>
                                                        )}
                                                    </div>
                                                    {isConfirming && (
                                                        <div className="flex items-center justify-between px-sm py-sm bg-error/10 border-t border-error/20">
                                                            <div className="flex items-center gap-xs text-error text-ui font-semibold">
                                                                <span className="material-symbols-outlined text-[16px]">warning</span>
                                                                Are you sure you want to delete this file?
                                                            </div>
                                                            <div className="flex items-center gap-sm">
                                                                <button type="button"
                                                                    onClick={(e) => { e.stopPropagation(); setConfirmDeleteId(null) }}
                                                                    className="px-md py-[5px] rounded-lg border border-line text-muted hover:bg-line text-small font-semibold transition-colors cursor-pointer">No, keep it</button>
                                                                <button type="button"
                                                                    onClick={(e) => { e.stopPropagation(); deleteFile(f) }}
                                                                    className="px-md py-[5px] rounded-lg bg-error text-white text-small font-semibold hover:opacity-90 cursor-pointer flex items-center gap-xs">
                                                                    <span className="material-symbols-outlined text-[14px]">delete</span>Yes, delete
                                                                </button>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            )
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Members Tab */}
                    {activeTab === "members" && (
                        <ProjectMembers
                            projectMembers={projectMembers}
                            assignedUsers={assignedMembers}
                            currentUserId={currentUserId}
                            canManage={canDeleteProject === true}
                            isLoading={!isMembersLoaded || !isOrgUsersLoaded}
                            onRemove={removeProjectMember}
                            onAdd={addProjectMember}
                        />
                    )}

                </div>
                </div>
            </main>
            {/* ── Floating button: only where the tab's main action has no other home.
                 Tasks are added from the Tasks tab or the header's Create menu. ── */}
            {(() => {
                const fabConfig = {
                    files:   { icon: "upload",      label: "Upload File",    action: () => { setShowUploadZone(true); window.scrollTo({ top: 0, behavior: "smooth" }) } },
                    ...(canAddMembers ? { members: { icon: "person_add", label: "Add Member", action: () => setShowAddMemberModal(true) } } : {}),
                }
                const cfg = fabConfig[activeTab]
                if (!cfg || recordView) return null
                return (
                    <button
                        type="button"
                        onClick={cfg.action}
                        className="fixed bottom-[96px] right-lg w-14 h-14 bg-primary-fixed-dim text-on-primary rounded-full shadow-[0_8px_32px_rgba(182,255,51,0.3)] flex items-center justify-center hover:scale-105 transition-transform active:scale-95 group z-30 cursor-pointer"
                    >
                        <span className="material-symbols-outlined text-[28px] font-semibold">{cfg.icon}</span>
                        <span className="absolute right-full mr-md px-md py-sm bg-raised text-white font-label-md text-xs rounded shadow-xl opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap border border-line">
                            {cfg.label}
                        </span>
                    </button>
                )
            })()}
            {isCreateTaskModalOpen && (
                <CreateTaskModal projectId={project_id} organizationId={organizationId} teamSpaceId={teamSpaceId}
                    departments={taskModalDepartments} defaultDepartmentId={newTaskDepartmentId}
                    initialStatus={createTaskInitialStatus} onClose={() => setIsCreateTaskModalOpen(false)}
                    onCreated={(newTask) => { setProjectTasks(prev => [newTask, ...prev]) }} />
            )}

            {/* Task panel (?task_id=…) */}
            {selectedTask && (
                <TaskPanel
                    key={selectedTask.id}
                    task={selectedTask}
                    parent={parentOf(selectedTask, tasksById)}
                    subtasks={subtasksOf(linkedTasks, selectedTask.id)}
                    projectName={project_name}
                    linkUrl={`${window.location.origin}/project_page/${project_id}?task_id=${selectedTask.id}`}
                    columns={boardColumns}
                    columnKey={columnKeyForTask(selectedTask, boardColumns)}
                    departmentId={selectedTask.team_space_id ?? leadDepartmentId}
                    people={orgUsers}
                    awayPeriods={awayPeriods}
                    files={projectFiles.filter((f) => String(f.task_id) === String(selectedTask.id))}
                    uploadState={{ isUploading: taskUploading, error: taskUploadError }}
                    can={{
                        edit: canEditTaskDetails,
                        move: canAddTasks === true,
                        editDeadline: canEditTaskDeadline(selectedTask),
                        addSubtasks: canAddTasks === true && canHaveSubtasks(selectedTask),
                        delete: canDeleteProject === true || selectedTask.created_by === currentUserId,
                    }}
                    historyVersion={[
                        selectedTask.updated_at || `${selectedTask.status}|${selectedTask.title}`,
                        // A dependency added, removed or ended doesn't touch the task row
                        ...(selectedTask.blocked_by || []).map((e) => `${e.id}:${e.resolved_at || ""}`),
                    ].join("|")}
                    focusControl={panelFocus && panelFocus.taskId === String(selectedTask.id) ? panelFocus.control : null}
                    onFocusHandled={clearPanelFocus}
                    statusNote={selectedTask.status === "waiting" ? waitingLabel(selectedTask, linkedTasks, taskModalDepartments) : null}
                    notice={<UnblockedBanner task={selectedTask} tasks={linkedTasks} departments={taskModalDepartments} onOpenTask={openTask} />}
                    detailsExtra={(
                        <>
                        {/* Work item type, a bug's severity, and labels */}
                        <div className="mt-4 flex flex-wrap gap-2">
                            <TaskTypePicker type={selectedTask.type} canEdit={canEditTaskDetails} onChange={(type) => updateTaskType(selectedTask.id, type)} />
                            {selectedTask.type === "bug" && "severity" in selectedTask && (
                                <SeverityPicker
                                    severity={selectedTask.severity}
                                    canEdit={canEditTaskDetails}
                                    onChange={(severity) => updateTaskFields(selectedTask.id, { severity }, "The severity couldn't be saved. Please try again.")}
                                />
                            )}
                        </div>
                        <div className="mt-4">
                            <TaskLabelsSection
                                labelIds={taskLabelIds.get(selectedTask.id) || []}
                                labels={orgLabels}
                                canEdit={canEditTaskDetails}
                                onToggle={(label, isOn) => toggleTaskLabel(selectedTask.id, label, isOn)}
                                onCreate={(name, color) => createTaskLabel(selectedTask.id, name, color)}
                            />
                        </div>
                        <TaskWaitingSection
                            task={selectedTask}
                            tasks={linkedTasks}
                            departments={taskModalDepartments}
                            can={{
                                markWaiting: canAddTasks === true && taskWaiting.choices.length > 0,
                                addDependency: taskWaiting.choices.length > 0,
                                changeAssignee: canEditTaskDetails,
                                adjustDueDate: canEditTaskDeadline(selectedTask),
                            }}
                            onOpenTask={openTask}
                            onMarkWaiting={() => taskWaiting.open("waiting")}
                            onAddDependency={() => taskWaiting.open("dependency")}
                            onChangeAssignee={() => openPanelControl("#task-assignee")}
                            onAdjustDueDate={() => openPanelControl("#task-due-date button")}
                        />
                        {selectedTask.record_id && (
                            <FollowUpTaskSection task={selectedTask} canEdit={canAddTasks === true} onSave={(changes) => saveTask(selectedTask.id, changes)} />
                        )}
                        </>
                    )}
                    mainExtra={(
                        <>
                            {selectedTask.type === "epic" ? (
                                <EpicTasksSection epic={selectedTask} tasks={project_tasks} keyOf={taskKeyOf} onOpenTask={openTask} />
                            ) : "epic_id" in selectedTask && (
                                <EpicPicker
                                    task={selectedTask}
                                    epics={epicsIn(project_tasks)}
                                    canEdit={canEditTaskDetails}
                                    onChange={(epicId) => updateTaskFields(selectedTask.id, { epic_id: epicId }, "The task couldn't be moved to that epic. Please try again.")}
                                    onOpenEpic={openTask}
                                />
                            )}
                            {/* Relates to / duplicates; "waits on" is the dependencies section */}
                            <TaskLinksSection
                                key={`links-${selectedTask.id}`}
                                taskId={selectedTask.id}
                                candidates={project_tasks}
                                keyOf={taskKeyOf}
                                canEdit={canEditTaskDetails}
                                onOpenTask={(taskId) => {
                                    const linked = project_tasks.find((t) => String(t.id) === String(taskId))
                                    if (linked) openTask(linked)
                                }}
                            />
                        </>
                    )}
                    dependencies={(
                        <TaskDependenciesPanel
                            key={selectedTask.id}
                            task={selectedTask}
                            tasks={linkedTasks}
                            departments={isCrossDepartment ? projectDepartments : []}
                            canChangeDepartment={canEditTaskDetails || canDeleteProject === true}
                            canSetFor={canBlockTask}
                            onDepartmentChange={(id) => handleTaskDepartmentChange(selectedTask.id, id)}
                            onAddDependency={handleAddDependency}
                            onRemoveDependency={handleRemoveDependency}
                        />
                    )}
                    onClose={closeTask}
                    onOpenTask={openTask}
                    onSave={(changes) => saveTask(selectedTask.id, changes)}
                    onMove={(column) => moveTask(selectedTask, column).then((m) => (m?.startsWith("Couldn't") ? m : null))}
                    onDeadlineSave={(nextDate) => handleTaskDeadlineSave(selectedTask.id, nextDate)}
                    onChecklistChange={(items) => updateTaskSubtasks(selectedTask.id, items)}
                    onAddSubtask={(title) => addSubtask(selectedTask, title)}
                    onToggleSubtask={toggleSubtask}
                    onUpload={(file) => uploadTaskFile(file, selectedTask.id)}
                    onPreviewFile={setReviewFile}
                    onDeleteFile={async (f) => { const message = await deleteFile(f); setTaskUploadError(message || "") }}
                    onDelete={(task) => deleteWithUndo([task])}
                    onStep={(direction) => {
                        // J / K: the next or previous task in what the Tasks tab shows
                        const order = visibleTasks.some((t) => String(t.id) === String(selectedTask.id)) ? visibleTasks : linkedTasks
                        const at = order.findIndex((t) => String(t.id) === String(selectedTask.id))
                        const next = order[at + direction]
                        if (next) openTask(next)
                    }}
                />
            )}

            <UndoToast pending={undoable.pending} onUndo={undoable.undo} />
            {selectedTask && taskWaiting.mode && (
                <MarkWaitingModal
                    key={`${selectedTask.id}-${taskWaiting.mode}`}
                    mode={taskWaiting.mode}
                    task={selectedTask}
                    choices={taskWaiting.choices}
                    departments={taskModalDepartments}
                    onConfirm={taskWaiting.confirm}
                    onClose={taskWaiting.close}
                />
            )}
            <Toast toast={panelToast} onClose={closePanelToast} />

            {/* Post-upload file review modal */}
            {reviewFile && (
                <DocViewer file={reviewFile} onClose={() => setReviewFile(null)} />
            )}

            {/* ── Delete column confirmation modal ── */}
            {columnToDelete && (
                <DeleteColumnModal
                    column={columnToDelete}
                    target={fallbackColumn(boardColumns, columnToDelete)}
                    taskCount={tasksInColumn(columnToDelete).length}
                    deleting={deletingColumn}
                    error={deleteColumnError}
                    onCancel={() => { if (!deletingColumn) { setColumnToDelete(null); setDeleteColumnError("") } }}
                    onConfirm={confirmDeleteColumn}
                />
            )}

            {/* ── Delete project confirmation ── */}
            {/* Bring another department into an internal project (it becomes a Collab project) */}
            {isAddingDepartment && (
                <Dialog
                    title="Add a department"
                    description={isCollab
                        ? "Bring another department into this project."
                        : "Share this project with another department. It then gets the Departments, Timeline and Resolve tabs."}
                    onClose={() => setIsAddingDepartment(false)}
                >
                    <AddDepartmentForm
                        startOpen
                        projectId={project_id}
                        projectDueDate={project_due_date}
                        onProjectIds={[...projectDepartments, ...invitedDepartments].map((d) => d.team_space_id).concat(teamSpaceId ? [teamSpaceId] : [])}
                        onAdded={() => {
                            setIsAddingDepartment(false)
                            setDepartmentsVersion((v) => v + 1)
                            setShouldOpenDepartments(true)
                        }}
                        onCancel={() => setIsAddingDepartment(false)}
                    />
                </Dialog>
            )}
            {showDeleteConfirm && (
                <Dialog
                    size="sm"
                    title="Delete this project?"
                    isCentered
                    icon="delete_forever"
                    isDismissable={!deletingProject}
                    onClose={() => { setShowDeleteConfirm(false); setDeleteProjectError("") }}
                    footer={(
                        <>
                            <Button className="flex-1 justify-center" onClick={() => { setShowDeleteConfirm(false); setDeleteProjectError("") }} disabled={deletingProject}>
                                No, keep it
                            </Button>
                            <Button className="flex-1 justify-center" variant="danger" icon="delete" isLoading={deletingProject} onClick={handleDeleteProject}>
                                {deletingProject ? "Deleting…" : "Yes, delete"}
                            </Button>
                        </>
                    )}
                >
                    <p className="text-ui text-muted mb-1">You are about to permanently delete</p>
                    <p className="text-large text-white font-semibold mb-3 break-words">"{project_name}"</p>
                    <p className="text-small text-muted">
                        All tasks, files, and chat channels in this project will also be removed. This cannot be undone.
                    </p>
                    {deleteProjectError && (
                        <p role="alert" className="text-danger text-small mt-3">{deleteProjectError}</p>
                    )}
                </Dialog>
            )}

            {/* ── Add Member modal ── */}
            {showAddMemberModal && (() => {
                const alreadyIn = new Set([
                    ...projectMembers.map(pm => pm.user_id),
                    ...assignedMembers.map(u => u.id),
                ])
                const available = addableProjectMembers(departmentMemberRows, memberDepartments, alreadyIn)
                // Who can be added is only known once every list is in
                const isReady = isMembersLoaded && isOrgUsersLoaded && memberDepartmentKey !== "" && loadedMemberKey === memberDepartmentKey
                const fromWhere = canDeleteProject !== true && departmentsILead.length > 0
                    ? departmentsILead.map((d) => d.name).join(" and ")
                    : isCrossDepartment ? "this project's departments" : (projectDepartmentName || "this project's department")

                const addMember = (user) => addProjectMember(user)

                return (
                    <div
                        className="fixed inset-0 z-[100] flex items-center justify-center p-4"
                        style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(6px)" }}
                        onClick={() => setShowAddMemberModal(false)}
                    >
                        <div
                            className="bg-surface1 border border-line rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Header */}
                            <div className="flex items-center justify-between px-6 py-4 border-b border-line">
                                <div>
                                    <h2 className="text-white font-semibold text-large">Add Members</h2>
                                    <p className="text-muted text-small">Pick people from {fromWhere} to add to this project</p>
                                </div>
                                <button onClick={() => setShowAddMemberModal(false)} className="w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:text-white hover:bg-line transition-colors cursor-pointer">
                                    <span className="material-symbols-outlined text-[20px]">close</span>
                                </button>
                            </div>

                            {/* List */}
                            <div className="max-h-80 overflow-y-auto p-4 space-y-2">
                                {!isReady ? (
                                    <div className="space-y-2" aria-busy="true" aria-label="Loading people">
                                        {[0, 1, 2].map((row) => (
                                            <div key={row} className="flex items-center gap-3 p-3 rounded-xl bg-raised border border-line/50">
                                                <div className="w-9 h-9 rounded-full bg-line animate-pulse shrink-0" />
                                                <div className="flex-1 space-y-1.5">
                                                    <div className="h-3 w-32 rounded bg-line animate-pulse" />
                                                    <div className="h-2.5 w-44 rounded bg-line animate-pulse" />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : available.length === 0 ? (
                                    <div className="text-center py-8">
                                        <span className="material-symbols-outlined text-muted text-4xl mb-2 block">group</span>
                                        <p className="text-muted text-ui">Everyone in {fromWhere} is already on this project.</p>
                                    </div>
                                ) : (
                                    available.map(user => (
                                        <div key={user.id} className="flex items-center justify-between p-3 rounded-xl bg-raised border border-line/50 hover:border-accent-ink/30 transition-colors group">
                                            <div className="flex items-center gap-3">
                                                <div className="w-9 h-9 rounded-full overflow-hidden bg-line flex items-center justify-center font-semibold text-body text-white uppercase shrink-0">
                                                    <PersonPhoto userId={user.id} fallback={user.name?.charAt(0) || "?"} />
                                                </div>
                                                <div>
                                                    <p className="text-white text-ui font-semibold">{user.name}</p>
                                                    <p className="text-muted text-caption">
                                                        {user.email}
                                                        {/* Which department, when the project has several */}
                                                        {isCrossDepartment && user.departments.length > 0 && ` · ${user.departments.join(", ")}`}
                                                    </p>
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => addMember(user)}
                                                className="px-3 py-1.5 rounded-lg bg-[var(--primary-color)]/10 border border-accent-ink/30 text-accent-ink text-small font-semibold hover:bg-[var(--primary-color)]/20 transition-colors cursor-pointer flex items-center gap-1"
                                            >
                                                <span className="material-symbols-outlined text-[14px]">add</span>
                                                Add
                                            </button>
                                        </div>
                                    ))
                                )}
                            </div>

                            <div className="px-6 py-4 border-t border-line">
                                <button onClick={() => setShowAddMemberModal(false)} className="w-full py-2.5 rounded-xl bg-line text-white text-ui font-semibold hover:bg-line-strong transition-colors cursor-pointer">
                                    Done
                                </button>
                            </div>
                        </div>
                    </div>
                )
            })()}
        </div>
    )
}

export default ProjectPage
