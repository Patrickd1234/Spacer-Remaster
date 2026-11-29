# Project creation and cross-department workflow

Implementing the design doc "Spacers — Project Creation & Cross-Department Workflow" (10 reference screens), shared on 26 Nov 2026. Much of it already existed from the Collab work (`COLLAB_PROJECTS.md`, parts A to D) and the task workflow (`TASK_WORKFLOW.md`, parts E to H); this tracks what the design adds.

## 1. Decisions (26 Nov 2026)

| Question | Decision |
|---|---|
| Who can open a project | **Picked members only.** Members and Viewers see a project once they're added to it; team leads, department admins, Owner and Organization Admin still see every project of their departments. Everyone who could open an existing project kept it (added as a member, without a notice). |
| Waiting and In review | **Real task statuses** `waiting` and `in_review`. Mark as waiting sets Waiting; when every task it waits on is done it goes back to the status it had before, unless someone changed it meanwhile. Progress counts Done only. |
| Project tabs | Keep the current names (Summary, Orbit, Public Files…); only **add a Resolve tab**. |
| Project Calendar tab (27 Nov) | **Removed**: it only showed the project's tasks by due date, which the Timeline's week view now covers. The personal Calendar and the Company Calendar are separate pages and stay. |
| Order (27 Nov) | The Timeline (P6) before the Resolve tab (P5). |
| Checkpoint | Parts E to H were committed first (`ecbfc65`). |

Calls made without asking (smallest reasonable reading of the design):
- An invited department's members are picked as a **proposal**; that department's lead confirms or changes it when accepting (the existing invite rule stays).
- The overall deadline, the project lead, and each joined department's lead and due date are **required**, as the design marks them; before, a one-department project could go without a deadline.
- A department's lead always joins the project; in the member picker their row reads "Lead · Added" and can't be removed.
- Assignee lists stay as they were (the task's department plus people added to the project). If someone from one of the project's departments is given a task in a project they can't open, they are added to it quietly (the assignment notice is the news).
- The "unblocked" task screen (design 09) will live in the existing side panel, not a separate page.

## 2. Status

| Step | Design screens | What | State |
|---|---|---|---|
| P1 | 01 | Create Project: two columns, description, per-department lead, due date and member picker (search, scroll, + / Added), ⋮ Change or Remove department, discard warning, opens the new project. Access by picked members. | Done, applied 26 Nov 2026 |
| P2 | 04, 10 | Statuses `waiting` and `in_review` across the app; board columns | Done, applied 26 Nov 2026 |
| P3 | 03, 05, 09 | Task panel: Blocking this task, actions, Mark as Waiting modal with a note, unblocked banner and chain | Done, applied 26 Nov 2026 |
| P4 | 02, 04 | Departments tab redesign; board filters and dependency summary | Code done (no migration) |
| P5 | 06 | Resolve tab and Close project | Done, applied 28 Nov 2026 |
| P6 | 07 | Timeline week grid, key dates, insights; project Calendar tab removed | Done (no migration) |
| P7 | 08 | Notifications page; read state per account; deadline notices | Applied and verified 2026-11-29 |

## 3. Who can open a project (since P1)

`has_project_access()` and `can_edit_project()` (and the `project_spaces_select` policy) are true for:
- members of the project (`project_members`); a member whose roles in the project's departments are view-only (Viewer) reads it but can't change it (`project_member_is_viewer_only()`), and
- people holding `project.manage` in the project's department or one of its joined departments (team lead, department admin; Owner and Organization Admin everywhere in their organization).

Everything else that reads projects (tasks, files, columns, sprints, dependencies, saved views, milestones, members) goes through those two functions, so nothing else changed. No app code checked `project.view` directly.

Who becomes a member:
- **Creating**: the project lead, each joined department's lead, and the people picked for each joined department (all get the "added to a project" notice and email).
- **Accepting an invite**: the department's chosen lead and the members kept from the proposal.
- **Members tab**: project managers add anyone in the project's departments; a department's lead adds their own department's people (unchanged).
- **Being assigned a task**: someone in one of the project's joined departments, quietly (`tasks_add_assignee_to_project`).

## 4. Create Project (P1)

- **Left**: Project name, Project lead (from the lead department; you by default), Overall deadline, Description (optional, 250 characters, counted).
- **Right**: one card per department. The first is the lead department (tagged LEAD, only departments you can create projects in). Others you can't create projects in are invited (tagged INVITE: no lead picker, a proposed due date, proposed members). **Add department** opens a search over the departments not on the project yet (tagged INVITE where you can only invite); the picked one is added open. One card is open at a time; closed cards show how many people are picked. ⋮ offers Change department and (not the lead department) Remove department. Changing the department clears its lead and picks.
- **Member picker**: the department's people with their job titles, a search over name and job title, a scrolling list; + adds, the row then shows Added and clicking again removes. People come from `org_team_memberships()`, so an invited department's people can be proposed.
- **Footer**: "Only selected members from the added departments will be able to see and work on this project." Cancel, the close button, Escape or clicking outside asks before discarding anything typed.
- **Create Project** runs `create_project()` in one transaction, announces the project to the sidebar and opens it.
- **Accepting an invite** (Home): the lead, the due date, and the proposed members to keep or change, in the same picker.

## 5. Statuses (P2)

| Status | Default board column | Counts as (three-bucket pages) |
|---|---|---|
| `todo` | Backlog | To do |
| `in_progress` | Doing | In progress |
| `waiting` | Waiting | In progress |
| `in_review` | In review | In progress |
| `done` | Done | Done |

- `src/taskStatuses.js` holds the labels, board names and colours, and `statusGroup()` for pages with three buckets (Reports, My Space, All Tasks, sprints). Progress everywhere counts Done only.
- **Board**: a project that never customised its board shows the five columns. A customised board keeps its own columns; if a task has a status with no column there (Waiting, say), the board adds one for it, in status order, which is saved the next time the board is customised. Column settings offer the two new statuses; the "Review" and "Testing" suggestions now mean In review, "Blocked" means Waiting.
- **Back from Waiting**: becoming Waiting remembers the status before (`tasks.status_before_waiting`); leaving it by hand forgets it. When the last task it waits on is done, a task still Waiting goes back to that status (To do if it was created as Waiting), in that status's first column, and its owner's "can go ahead" notice says where it went. A task someone already moved is left alone.
- **Checklist**: ticking some items no longer pulls a Waiting or In review task back to Doing; ticking all still makes it Done.

## 6. Waiting in the task panel (P3)

- **Status**: a Waiting task's status reads "Waiting on Design" under the picker (the departments of the open tasks it waits on; "Waiting on “Task”" on a one-department project).
- **Blocking this task** (details column): each open task waited on, its department, an open button, the note, and "It will be automatically unblocked once it's marked as Done". Without open waits: "Blocked by — No blockers yet".
- **Actions**: Mark as waiting, Add dependency (both open the same window; the second leaves the status alone), Change assignee and Adjust due date (they open those pickers in the panel). Disabled with a reason when not allowed or when nothing could be waited on.
- **Mark as Waiting window**: department waited on (on a Collab project), then the task (open ones of that department the task may wait on: no loops, not itself, not finished; with no rights on this task, only tasks you have rights on), an optional note (500 characters). `mark_task_waiting()` adds the dependency and sets Waiting in one go. A notice confirms: "This task is now waiting on Design. The project will be updated."
- **Unblocked** (design 09): for a week after the last task it waited on is done, the panel opens with "Dependency resolved — Design completed “…”. Product can continue work." and the chain (the finished task, then this one with its status). If you're on the project page when a task of yours is unblocked, a "Task unblocked" notice says so.
- **History**: "made it wait on “…” (Design): “note”", "stopped it waiting on “…”", "finished “…” (Design), so this task was unblocked automatically", with their own markers; the project's Recent Activity names them too. A dependency removed because its task was deleted or moved isn't logged.
- Kept as it was: the dependency lists ("Waiting on" / "Blocking") further down the panel, where dependencies are also added and removed, and the board cards' "waits on" lines.

## 7. Departments tab and board filters (P4)

- **Departments tab** (design 02), top to bottom: the hold-up banner (who is delaying the project and why, Nudge, View delayed tasks), four tiles (departments, tasks completed of all, overdue tasks, departments waiting on another), "Departments (n)" with the project's status, deadline and an All statuses filter, a card per department, Add a department (managers), invites waiting for a reply, Department dependencies, Department task breakdown, Tasks causing the delay.
- **A department's card**: name (opens its tasks on the board), status, LEAD tag, its lead; how many of the project's members are in it and its task count; progress bar and percentage; Completed, Overdue (red when any), Waiting on (amber when any), Due. A short reason when it isn't on track. The lead's and managers' actions (sign off, change due date, edit, remove) stay at the foot of the card.
- **Department dependencies**: one box pair per "waits on" ("Product — Waiting on → Design"), red only when the department waited on holds the other up.
- **Breakdown table**: total, completed, in progress (being worked on or in review and not waiting on anyone), waiting on, overdue, progress; the arrow opens that department's tasks. It follows the status filter.
- **Colour**: cards no longer have coloured borders; colour is kept for status pills, progress bars, overdue and waiting figures, and the hold-up lines.
- **Board filters** (design 04): All assignees (or Unassigned), All statuses, All priorities next to the search; they combine with the department bar and the quick filters, are saved with a view, and Clear resets them. Saved views from before keep working (the new keys default to "all").
- **Dependency summary** under the Tasks tab: "2 tasks are waiting on Design • 1 task is blocking other departments". On a Collab project only waits on another department count (a task counts as blocking when an open task of another department waits on it); on a one-department project, every open wait. View dependencies goes to the Departments tab (or the Timeline on a one-department project). Shown on Collab projects and on any project with a dependency still open.
- **Saved views** replace the whole view when applied: a filter the saved view doesn't mention goes back to "all".

## 8. Timeline (P6)

- **Tiles**: overall progress (Done of all tasks), total tasks, overdue tasks, active dependencies (open tasks waiting on open tasks).
- **Window**: Week view (two weeks from this week's Monday, wide day columns labelled "Mon 8") or Month view (six weeks); Today, ← and → move it a week or four weeks at a time. Today's day is highlighted and has a line; the deadline has a red line; each department's due date a dashed line across its rows.
- **Rows**: one per task, its status icon, name (opens the task) and assignee on the left, lined up with its bar on the right. On a Collab project the rows are grouped by department, lead first, with a count; a group folds. The grid keeps a minimum height, so a project with one task doesn't shrink to a strip.
- **Bars**: from the day the task was created to its due date (a short dashed bar on its creation day without one), cut square where they run past the window. Red when holding another task up, amber when held up, grey when done. A waiting task's bar carries "Waiting on Design". Arrows go from a task to the tasks waiting on it (red when it holds them up).
- **Key dates**: project start (the earliest task), the deadline, the next milestone (the next department due date still open on a Collab project, else the next open task's due date).
- **Insights** (at most three, worked out each time): who is delaying the project and why; a department (or, on a one-department project, a task) due within a week with work left; overdue tasks; open tasks without a due date; otherwise "On schedule".
- **Project Calendar tab removed**, with the day drawer it opened (a day's tasks, and creating a task or meeting on that day). Tasks are still created from Orbit and meetings from the Create menu.

## 9. Resolve tab (P5)

- **Where**: a Resolve tab after Timeline on every project.
- **Banner**: who is holding the project up (the department behind it on a Collab project, as on the Departments tab; otherwise the most overdue blocking task).
- **Project blockers**: open tasks that other open tasks wait on, most urgent first ("Overdue by 2 days", "Due today", "Due tomorrow"…), with whose work waits ("Blocking Product"), the assignee, and a menu: Open task, Reassign, Adjust due date, Nudge the department. The tick box marks the task Done (anyone who can move tasks on the board), which lets the waiting tasks go ahead.
- **Department status & next steps** (Collab projects): status, one line ("2 overdue tasks • Action needed", "1 task blocking another department", "No overdue tasks", "All its tasks are done"), and Nudge team for a department that's behind and has a lead, else View tasks.
- **Take action**: Nudge department (an in-app reminder to its lead; no email is sent, and the same person can nudge a department once an hour, as before), Reassign task and Adjust deadline (open the task's panel with that picker open; the panel's usual rights apply; department due dates stay on the Departments tab), Add a note (up to 1000 characters; listed under Notes & decisions and in Recent Activity; anyone who can open the project).
- **Close project**: the project's managers can close it once every task is done and no department invite is waiting; until then the button is locked and says why. Closing asks first. A closed project shows "Closed" by its name and "Closed on … by …" on the Resolve tab, stays readable and editable, and can be reopened by its managers. Closing and reopening are logged.
- Assumption (the design doesn't say): closing doesn't lock the project or hide it from the sidebar; "complete departments" means every task done, so signing a part off isn't required.
- If work is added or reopened after closing, the Resolve tab says so and suggests reopening. Reassign and Adjust due date follow the task panel's rules (managers and the assignee; managers and the department lead) and are greyed out otherwise.

## 10. Notifications page (P7)

- **Where**: `/notifications`, from "View all notifications" at the bottom of the bell's panel.
- **What's listed**: the `notifications` table, which the database fills when something happens to you (assigned, added to a project, a task you wait on is done, someone waits on your task, a nudge, a holdup, a comment or mention, a status change on a task you created, a meeting invite, a department invite or its answer, and now a due-date change). Nothing is made up in the browser. The bell's other rows (activity in your departments, today's task reminders) stay in the bell only.
- **Filters**: All, Blocking (someone waits on your task, holdups, nudges), Updates (unblocked, status changes, due dates, invite answers, meetings), Assignments (assigned, added to a project, your department invited), Mentions (mentions and comments on your tasks). Each shows its unread count. The ⋯ menu has Show unread only, Refresh and Notification settings.
- **Rows**: grouped by day (Today, Yesterday, weekday, then the date); a short title ("Task unblocked.", "A dependency was added.", "A task was completed."), what happened, the time, and a dot while unread. An unread blocking notice is tinted amber; nothing else is coloured. Clicking marks it read and opens the task's panel (`?task_id=`), the project, the Resolve tab for a nudge (`?tab=resolve`), the calendar for a meeting, or Home for a department invite. The button at the row's end marks it read or unread. 50 at a time, then "Show older notifications". New ones appear as they arrive (realtime).
- **Read state per account**: `notifications.read_at`, so reading on one device counts on all of them. Mark all as read (page or bell) marks every unread one. The bell's badge follows the page. People can change `read_at` on their own rows and nothing else.
- **Due-date notices** (new): a task's assignee hears when someone else moves or clears its due date (not when they were just assigned it, and not for a done task); a department's lead hears when someone else moves the department's due date on a project (not while the department is only invited).
- Assumptions (the design doesn't say): Mentions also lists comments on your tasks; on the first day, notices older than 7 days count as read (read state used to be kept per browser, so everyone would otherwise open the page to hundreds of unread notices); the page lists everything even when in-app notifications are off in Settings (it says so), while the bell stays quiet.

## 11. Code

| File | What |
|---|---|
| `src/partials/CreateProjectModal.jsx` | The form |
| `src/partials/ProjectDepartmentCard.jsx` | One department: header, ⋮ menu, lead, due date, members |
| `src/partials/createProject/MemberPicker.jsx` | Search and scrolling list with + / Added (also used when accepting an invite) |
| `src/partials/createProject/useOrganizationPeople.js` | Everyone's departments, names and job titles |
| `src/newProject.js` | The form's rules, `create_project()` arguments, people per department, search, toggling (tests: `newProject.test.js`) |
| `src/partials/DepartmentInvites.jsx`, `src/departmentInvitesData.js` | Accepting with members |
| `src/taskStatuses.js` | The five statuses: labels, board names, colours, three-bucket grouping (tests: `taskStatuses.test.js`) |
| `src/boardGrouping.js` `withStatusColumns()`, `src/projectColumns.js` | Columns for statuses a customised board lacks; saving a mix of saved and new columns |
| `src/tasks/waiting.js` | Open waits, "Waiting on …", a recent unblock, picker choices per department, tasks newly unblocked (tests: `waiting.test.js`) |
| `src/tasks/panel/TaskWaitingSection.jsx`, `MarkWaitingModal.jsx`, `UnblockedBanner.jsx`, `useTaskWaiting.js` | The panel's box and actions, the window, the banner and chain, the saving |
| `src/departmentsView.js` | Tiles, status filter, dependency pairs, members per department, the board's dependency summary (tests: `departmentsView.test.js`) |
| `src/components/DepartmentsTab.jsx`, `DepartmentsParts.jsx` | The Departments tab and its pieces |
| `src/tasks/taskViews.js`, `src/tasks/views/TaskViewToolbar.jsx`, `DependencySummaryBar.jsx` | Assignee, status and priority filters; the summary bar |
| `src/timelineLayout.js` | The window, spans, rows by department, arrows, tiles, key dates, insights (tests: `timelineLayout.test.js`) |
| `src/components/ProjectTimeline.jsx`, `TimelineParts.jsx` | The Timeline tab, key dates and insights cards |
| `src/resolveView.js` | Blockers, next steps, due wording, when the project can close (tests: `resolveView.test.js`) |
| `src/components/ResolveTab.jsx`, `ResolveParts.jsx`, `TakeActionPanel.jsx` | The Resolve tab, its rows and cards, Take action |
| `src/notificationsView.js` | Categories, titles, icons, day groups, time labels, unread counts (tests: `notificationsView.test.js`) |
| `src/notifications.js` | Loading pages of notifications, unread types, marking read/unread, realtime, where a notification leads |
| `src/NotificationsPage.jsx`, `src/components/NotificationsParts.jsx` | The page, its chips, menu and rows |

## 12. Migrations

| Migration | Rollback | What |
|---|---|---|
| `20261128090000_project_member_access` (applied 26 Nov 2026) | `supabase/rollback/20261128090000_project_member_access_rollback.sql` | Access by membership; backfill; `project_spaces.description`; `project_departments.proposed_member_ids`; quiet adds (`spacer.quiet_member_add`); `tasks_add_assignee_to_project`; `project_member_is_viewer_only()`; `create_project()` with members and description; `respond_to_department_invite()` with members; `my_department_invites()` with the proposal. Dry run on live, rolled back: see the development log, 26 Nov 2026 |

| `20261128100000_task_statuses` (applied 26 Nov 2026) | `supabase/rollback/20261128100000_task_statuses_rollback.sql` | `waiting` and `in_review` allowed on tasks and board columns; `status_before_waiting` and `tasks_track_waiting`; `tasks_dependencies_follow()` returns a Waiting task when its last blocker is done; department stats. Dry run on live, rolled back: see the development log |

| `20261128110000_task_waiting` (applied 26 Nov 2026) | `supabase/rollback/20261128110000_task_waiting_rollback.sql` | `task_dependencies.note`; `mark_task_waiting()`; History rows for dependencies added, removed and unblocked (`task_dependencies_log`, `tasks_dependencies_follow()`); `task_department_name()`. Dry run on live, rolled back: see the development log |

| `20261128120000_resolve_project` (applied 28 Nov 2026) | `supabase/rollback/20261128120000_resolve_project_rollback.sql` | `project_spaces.status` may be `closed`, `closed_at`, `closed_by`; `close_project()`; `add_project_note()`. Dry run on live, rolled back: see the development log |

| `20261128130000_notifications_page` (applied 2026-11-29) | `supabase/rollback/20261128130000_notifications_page_rollback.sql` | Only `read_at` of your own notifications can be changed; notices older than 7 days marked read once; index on (user_id, created_at); type `deadline_changed` with `tasks_deadline_notify()` and `project_departments_deadline_notify()`. Dry run on live, rolled back: see the development log |

Apply each migration before using a build that needs it: the new form calls `create_project()` with `p_description`, and the five-column board writes the new statuses: the form calls `create_project()` with `p_description`, which only the new version has.

## 13. Open items

- Not checked in a browser yet (needs a signed-in account).
- Department icons and colours in the design (purple Design, blue Product…) aren't stored anywhere; cards use one neutral icon.
