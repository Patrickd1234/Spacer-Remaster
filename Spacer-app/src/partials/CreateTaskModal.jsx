import { useState, useEffect, useRef } from "react";
import { supabase, getSessionUser } from "../supabase";
import Select from "../components/Select";
import { useAwayPeriods } from "../availability/availabilityData";
import { assignWarning, assigneeOptionLabel, dayKeyOf, withAvailability } from "../availability/availability";
import { BUG_SEVERITIES, DEFAULT_TASK_TYPE, TASK_TYPES, canReplaceDescription, descriptionTemplate } from "../tasks/taskTypes";
import { TaskTypeIcon } from "../tasks/TaskTypeParts";
import { dateProblem, EARLIEST_DATE, LATEST_DATE } from "../dateLimits";

const byName = (a, b) => (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" });

const STATUS_OPTIONS = [
    { value: "todo", label: "To-do" },
    { value: "in_progress", label: "In progress" },
    { value: "waiting", label: "Waiting" },
    { value: "in_review", label: "In review" },
    { value: "done", label: "Done" },
];

const PRIORITY_OPTIONS = [
    { value: "low", label: "Low" },
    { value: "medium", label: "Normal" },
    { value: "high", label: "High" },
    { value: "urgent", label: "Urgent" },
];

const fieldClass = "w-full bg-panel border border-line rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-accent-ink transition-colors placeholder-muted/60";

const Label = ({ htmlFor, children, isRequired = false }) => (
    <label htmlFor={htmlFor} className="block text-xs font-medium text-white mb-2">
        {children}{isRequired && <span className="text-danger"> *</span>}
    </label>
);

const CustomDropdown = ({ options, value, onChange, placeholder, icon = null, isDisabled = false }) => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const selectedOption = options.find(opt => String(opt.value) === String(value));

    return (
        <div className="relative" ref={dropdownRef}>
            <button
                type="button"
                disabled={isDisabled}
                onClick={() => setIsOpen(!isOpen)}
                className={`w-full bg-panel border rounded-lg px-3 py-2.5 text-sm text-white flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${isOpen ? "border-accent-ink" : "border-line hover:border-line-strong"}`}
            >
                {icon && <span className="material-symbols-outlined text-[16px] text-muted">{icon}</span>}
                <span className={`flex-1 text-left truncate ${!selectedOption ? "text-muted" : ""}`}>{selectedOption ? selectedOption.label : placeholder}</span>
                <span className={`material-symbols-outlined text-muted text-[18px] transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}>expand_more</span>
            </button>
            {isOpen && (
                <div className="font-body-md absolute z-50 top-full mt-1 w-full min-w-[160px] bg-surface1 border border-line rounded-lg shadow-2xl max-h-60 overflow-y-auto p-1">
                    {options.length === 0 && <p className="px-3 py-2 text-xs text-muted">Nothing to choose yet</p>}
                    {options.map((opt) => (
                        <button
                            type="button"
                            key={opt.value}
                            className={`w-full text-left px-3 py-2 rounded-md text-sm transition-colors cursor-pointer ${String(value) === String(opt.value) ? "bg-surface2 text-white font-semibold" : "text-soft hover:bg-surface2 hover:text-white"}`}
                            onClick={() => {
                                onChange(opt.value);
                                setIsOpen(false);
                            }}
                        >
                            {opt.label}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

// `departments` ({ team_space_id, name }[]): a cross-department project's departments.
// With more than one, the task gets a Department field; its members are the assignees.
// `initialTeamSpaceId` / `initialProjectId` preselect the department and project
// pickers (shown when there's no fixed `projectId`); `departments` then applies
// only while that project stays picked.
export default function CreateTaskModal({ projectId, organizationId: organizationIdProp, teamSpaceId, initialTeamSpaceId = "", initialProjectId = "", departments = [], defaultDepartmentId = "", initialStatus = "todo", initialDate = "", onClose, onCreated, isInline = false }) {
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [dueDate, setDueDate] = useState(String(initialDate || "").slice(0, 10));
    const [status, setStatus] = useState(STATUS_OPTIONS.some(o => o.value === initialStatus) ? initialStatus : "todo");
    const [priority, setPriority] = useState("medium");
    const [type, setType] = useState(DEFAULT_TASK_TYPE);
    const [severity, setSeverity] = useState("");
    // Bugs and stories start from a template, unless something is already written
    const chooseType = (nextType) => {
        if (canReplaceDescription(description)) setDescription(descriptionTemplate(nextType));
        setType(nextType);
    };
    const [assigneeId, setAssigneeId] = useState("");
    const [teamSpaces, setTeamSpaces] = useState([]);
    const [selectedTeamSpaceId, setSelectedTeamSpaceId] = useState(teamSpaceId || initialTeamSpaceId || "");
    const [pickedDepartmentId, setTaskDepartmentId] = useState(defaultDepartmentId || "");
    const [selectedProjectId, setSelectedProjectId] = useState(projectId || initialProjectId || "");
    const hasDepartments = departments.length > 1
        && (Boolean(projectId) || String(selectedProjectId) === String(initialProjectId));
    const taskDepartmentId = departments.some((d) => String(d.team_space_id) === String(pickedDepartmentId))
        ? pickedDepartmentId
        : departments[0]?.team_space_id ?? "";
    const [projects, setProjects] = useState([]);
    const [users, setUsers] = useState([]);
    // Who is away, so the list can say so and warn when the due date falls in it
    const awayPeriods = useAwayPeriods();
    const today = dayKeyOf();
    const assignableUsers = withAvailability(users, awayPeriods);
    const awayWarning = assignWarning(assignableUsers.find((u) => u.id === assigneeId), { today, dueDate });
    const [error, setError] = useState(null);
    const [saving, setSaving] = useState(false);
    // The user's own organization, looked up when the page didn't pass one
    const [ownOrganizationId, setOwnOrganizationId] = useState(null);
    const organizationId = organizationIdProp || ownOrganizationId;

    useEffect(() => {
        if (organizationIdProp) return;
        let active = true;
        getSessionUser().then(async (user) => {
            if (!user) return;
            const { data, error: orgError } = await supabase.from("users").select("organization_id").eq("id", user.id).maybeSingle();
            if (orgError) console.error("Looking up your organization for the task failed:", orgError);
            if (active) setOwnOrganizationId(data?.organization_id ?? null);
        });
        return () => { active = false; };
    }, [organizationIdProp]);

    // Departments to choose from (row-level security keeps this to what the user can see)
    useEffect(() => {
        if (projectId || !organizationId) return;
        let active = true;
        supabase
            .from("team_spaces")
            .select("id, name")
            .eq("organization_id", organizationId)
            .order("name")
            .then(({ data, error: tsError }) => {
                if (tsError) console.warn("Error fetching departments for task modal:", tsError);
                if (!active) return;
                setTeamSpaces(data || []);
                if (!teamSpaceId && data?.length === 1) setSelectedTeamSpaceId(data[0].id);
            });
        return () => { active = false; };
    }, [projectId, organizationId, teamSpaceId]);

    // Projects in the chosen department
    useEffect(() => {
        if (projectId || !selectedTeamSpaceId) return;
        let active = true;
        supabase
            .from("project_spaces")
            .select("id, name")
            .eq("team_space_id", selectedTeamSpaceId)
            .order("name")
            .then(({ data, error: projError }) => {
                if (projError) console.warn("Error fetching projects for task modal:", projError);
                if (active) setProjects(data || []);
            });
        return () => { active = false; };
    }, [projectId, selectedTeamSpaceId]);

    useEffect(() => {
        // A slower, older request must not replace the list for the current choice
        let active = true;
        const fetchTeamMembers = async () => {
            let activeTeamSpaceId = (hasDepartments && taskDepartmentId) || teamSpaceId || selectedTeamSpaceId;

            if (!activeTeamSpaceId && selectedProjectId) {
                const { data: projData } = await supabase
                    .from("project_spaces")
                    .select("team_space_id")
                    .eq("id", selectedProjectId)
                    .maybeSingle();
                if (projData?.team_space_id) {
                    activeTeamSpaceId = projData.team_space_id;
                }
            }

            if (!activeTeamSpaceId) {
                if (organizationId) {
                    const { data } = await supabase
                        .from("users")
                        .select("id, name")
                        .eq("organization_id", organizationId);
                    if (data && active) {
                        setUsers([...data].sort(byName));
                    }
                }
                return;
            }

            // Assignable = the project's department members + people added to this project directly
            const [{ data: deptMembers, error: deptError }, { data: projectMembers, error: projectError }] = await Promise.all([
                supabase
                    .from("memberships")
                    .select("user:users(id, name)")
                    .eq("team_space_id", activeTeamSpaceId),
                selectedProjectId
                    ? supabase
                        .from("project_members")
                        .select("user:users(id, name)")
                        .eq("project_id", selectedProjectId)
                    : Promise.resolve({ data: [] }),
            ]);

            if (deptError) console.error("Loading department members for task modal failed:", deptError);
            if (projectError) console.error("Loading project members for task modal failed:", projectError);
            if (!active) return;

            const byId = new Map();
            [...(deptMembers || []), ...(projectMembers || [])]
                .map(m => m.user)
                .filter(Boolean)
                .forEach(u => byId.set(u.id, u));
            setUsers([...byId.values()].sort(byName));
        };
        fetchTeamMembers();
        return () => { active = false; };
    }, [teamSpaceId, selectedTeamSpaceId, selectedProjectId, organizationId, hasDepartments, taskDepartmentId]);

    const chooseTeamSpace = (id) => {
        setSelectedTeamSpaceId(id);
        setSelectedProjectId("");
        setProjects([]);
        setAssigneeId("");
    };

    const createTask = async () => {
        setError(null);

        if (!title.trim()) {
            setError("Please specify a task name.");
            return;
        }
        if (dateProblem(dueDate)) {
            setError(dateProblem(dueDate));
            return;
        }

        const finalProjectId = projectId || selectedProjectId;

        if (!finalProjectId) {
            setError("Please select a project.");
            return;
        }
        if (!organizationId) {
            setError("Couldn't find your organization. Reload the page and try again.");
            return;
        }

        setSaving(true);
        const userData = { user: await getSessionUser() };

        const { data, error } = await supabase
            .from("tasks")
            .insert({
                project_id: finalProjectId,
                organization_id: organizationId,
                title: title.trim(),
                description: description.trim() || null,
                due_date: dueDate || null,
                priority: priority,
                assignee_id: assigneeId || null,
                created_by: userData?.user?.id || null,
                status,
                // Sent only when it isn't the default, so tasks can still be created before migration 20261127090001
                ...(type !== DEFAULT_TASK_TYPE ? { type } : {}),
                ...(type === "bug" && severity ? { severity } : {}),
                // Only cross-department projects send it (the column comes with that migration)
                ...(hasDepartments ? { team_space_id: taskDepartmentId } : {}),
            })
            .select()
            .single();

        setSaving(false);

        if (error) {
            setError(error.message);
            return;
        }

        // No activity entry here: the database logs every new task itself (tasks_log_activity)
        onCreated?.(data);
        onClose();
    };

    const content = (
        <div
            className={`@container bg-raised border border-line flex flex-col text-white ${isInline ? "w-full h-full border-none rounded-none" : "w-full max-w-[600px] rounded-2xl shadow-2xl overflow-visible"}`}
            onClick={(e) => !isInline && e.stopPropagation()}
        >
            <div className={`px-6 pt-5 pb-4 border-b border-line flex justify-between items-start shrink-0 ${isInline ? "hidden" : ""}`}>
                <div>
                    <h2 className="text-base font-semibold text-white">Create Task</h2>
                    <p className="text-muted text-xs mt-1">Add a task, choose where it belongs, and assign it to someone.</p>
                </div>
                <button type="button" aria-label="Close" className="text-muted hover:text-white transition-colors cursor-pointer" onClick={onClose}>
                    <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
            </div>

            <div className="px-6 py-5 space-y-5">
                <div>
                    <Label htmlFor="task-title" isRequired>Task Name</Label>
                    <input id="task-title" className={fieldClass} placeholder="Enter the task name" type="text" value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>

                <div>
                    <Label>Type</Label>
                    <div role="radiogroup" aria-label="Type" className="flex flex-wrap gap-2">
                        {TASK_TYPES.map((t) => (
                            <button
                                key={t.value}
                                type="button"
                                role="radio"
                                aria-checked={type === t.value}
                                onClick={() => chooseType(t.value)}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${type === t.value ? "border-accent-ink bg-[var(--primary-color)]/10 text-white" : "border-line bg-panel text-muted hover:text-white"}`}
                            >
                                <TaskTypeIcon type={t.value} className="text-[16px]" />
                                {t.label}
                            </button>
                        ))}
                    </div>
                    {type === "bug" && (
                        <div className="mt-3">
                            <Label>Severity <span className="text-muted">(how bad is it?)</span></Label>
                            <div role="radiogroup" aria-label="Severity" className="flex flex-wrap gap-2">
                                {BUG_SEVERITIES.map((s) => (
                                    <button
                                        key={s.value}
                                        type="button"
                                        role="radio"
                                        aria-checked={severity === s.value}
                                        title={s.hint}
                                        onClick={() => setSeverity(severity === s.value ? "" : s.value)}
                                        className={`px-3 py-1 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${severity === s.value ? s.tone : "border-line bg-panel text-muted hover:text-white"}`}
                                    >
                                        {s.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                <div>
                    <Label htmlFor="task-description">Task Description <span className="text-muted">(optional)</span></Label>
                    <textarea
                        id="task-description"
                        className={`${fieldClass} min-h-[80px] resize-y`}
                        placeholder="Briefly describe what needs to be done and the expected outcome."
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                    />
                </div>

                {!projectId && (
                    <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
                        <div>
                            <Label>Team Space</Label>
                            <CustomDropdown
                                options={teamSpaces.map(ts => ({ value: ts.id, label: ts.name }))}
                                value={selectedTeamSpaceId}
                                onChange={chooseTeamSpace}
                                placeholder="Select a department"
                                isDisabled={Boolean(teamSpaceId)}
                            />
                        </div>
                        <div>
                            <Label isRequired>Project</Label>
                            <CustomDropdown
                                options={projects.map(p => ({ value: p.id, label: p.name }))}
                                value={selectedProjectId}
                                onChange={setSelectedProjectId}
                                placeholder={selectedTeamSpaceId ? "Select a project" : "Choose a department first"}
                                isDisabled={!selectedTeamSpaceId}
                            />
                        </div>
                    </div>
                )}

                {hasDepartments && (
                    <div>
                        <Label isRequired>Department</Label>
                        <CustomDropdown
                            options={departments.map((d) => ({ value: d.team_space_id, label: d.name }))}
                            value={taskDepartmentId}
                            onChange={(id) => { setTaskDepartmentId(id); setAssigneeId(""); }}
                            placeholder="Department"
                            icon="groups"
                        />
                    </div>
                )}

                <div className="grid grid-cols-2 @lg:grid-cols-4 gap-3">
                    <div>
                        <Label isRequired>Status</Label>
                        <CustomDropdown options={STATUS_OPTIONS} value={status} onChange={setStatus} placeholder="Status" />
                    </div>
                    <div>
                        <Label>Assignee</Label>
                        {/* The shared Select floats above the page, so a long list isn't cut off by this window or a side panel */}
                        <Select
                            aria-label="Assignee"
                            value={assigneeId}
                            onChange={(e) => setAssigneeId(e.target.value)}
                            className={fieldClass}
                        >
                            <option value="">Unassigned</option>
                            {assignableUsers.map(u => <option key={u.id} value={u.id}>{assigneeOptionLabel(u, today)}</option>)}
                        </Select>
                    </div>
                    <div>
                        <Label htmlFor="task-due-date">Due Date</Label>
                        <input id="task-due-date" className={`${fieldClass} [color-scheme:dark]`} type="date" min={EARLIEST_DATE} max={LATEST_DATE} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
                    </div>
                    <div>
                        <Label>Priority</Label>
                        <CustomDropdown options={PRIORITY_OPTIONS} value={priority} onChange={setPriority} placeholder="Priority" icon="flag" />
                    </div>
                </div>

                {/* A heads-up only: the task can still be assigned */}
                {awayWarning && (
                    <p role="status" className="text-xs text-warning flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">event_busy</span>{awayWarning}
                    </p>
                )}

                {error && (
                    <p className="text-xs text-danger flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[14px]">error</span>{error}
                    </p>
                )}
            </div>

            <div className="px-6 py-4 border-t border-line flex justify-end gap-3">
                <button type="button" className="flex items-center gap-1 px-3 py-2 text-xs text-muted hover:text-white transition-colors cursor-pointer" onClick={onClose}>
                    <span className="material-symbols-outlined text-[14px]">close</span> Cancel
                </button>
                <button
                    type="button"
                    className="flex items-center gap-1.5 px-4 py-2 btn-primary-accent rounded-lg text-xs font-semibold transition-all disabled:opacity-50 cursor-pointer"
                    onClick={createTask}
                    disabled={saving}
                >
                    <span className="material-symbols-outlined text-[16px]">add_task</span>
                    {saving ? "Creating…" : "Create Task"}
                </button>
            </div>
        </div>
    );

    if (isInline) return content;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
            {content}
        </div>
    );
}
