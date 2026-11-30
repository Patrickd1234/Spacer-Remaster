# Department templates

Plan for the template system described in three documents shared on 30 Nov 2026:
"Spacer – Template Functional Requirements & Implementation Guide" (nine templates, shared rules),
"Circle Corp – Marketing Department Template Implementation Specification" (Customer Log and Campaign Planner, 14 screens)
and "Circle Corp – BI Department Template Implementation Specification" (Business Performance Dashboard and Executive Reporting, 16 screens; three more BI templates planned but not designed).
"Circle Corp" is the organization name in the mock-ups; the sidebar and look are Spacer's.

The flow follows Jira (project templates) and monday.com (board templates): pick a template from a gallery, preview it, use it, and get a workspace you open like any other project.

## 1. Decisions

| Question | Decision (30 Nov 2026) |
|---|---|
| How template data is stored | **Hybrid.** Versioned template definitions (JSON) decide tabs, columns, fields, choices, required fields and statuses. Records go in one table with real columns for what every record has and checked JSON for the rest. Work items (follow-ups, campaign activities, QA tasks) are ordinary Spacer tasks. Dedicated tables only where a spec needs a guarantee: saved versions, add-only history, many-to-many links. |
| Where a workspace lives | **As a project.** "Use template" creates a project that remembers its template and template version. It sits under Projects and in its department and keeps the existing members, access rules, notices and search. |
| First template | **Marketing Customer Log**, then Campaign Planner, then BI, QA last (QA has no screen designs yet). |
| Customising | **Fixed for now.** Templates ship as the specs define them. Editing a template later makes a new version; existing workspaces keep theirs. |

Calls made without asking (smallest reasonable reading; easy to change because they live in the definition):
- Customer required fields: name, email, customer type, status. The Marketing design also stars phone, lead source and first contact date, but both specs say to confirm a stricter required-field policy before enforcing it.
- A duplicate email in the same workspace warns and offers to open the existing customer; it does not block (the Spacer spec makes this configurable).
- "Next follow-up" and "Last interaction" are worked out from the follow-ups and interactions, never stored, so they can't drift (Marketing spec, "avoid storing repeated derived values"). Filling "Next follow-up date" on the Add Customer form creates a follow-up.
- An interaction's "assigned staff" defaults to the person logging it.

## 2. The flow

1. **Gallery**: "Templates" in the department header (where the mock-ups put it) and "From template" in the Create menu. Cards per template, filtered by team (Marketing, BI, QA, All). Planned templates show as "Coming soon", not as working screens.
2. **Preview**: what the template includes (record types, columns, views), "How to use", and a sample table marked as example data. Example names and figures from the mock-ups are never saved as data.
3. **Use template**: the Create Project form with the template chosen: name, department, lead, members. Creates the project in one transaction.
4. **Workspace**: `/project_page/<id>` shows the template's tabs (Customer Log: Overview, Customers, Interactions, Follow-ups, Reports) plus the usual Members and Files. Record tabs are tables first: search, filters, sorting, paging over the whole data set, saved views, bulk changes, editing in cells. A record opens in the side panel (details, linked records, comments, history); long forms (Add Customer, Report Editor) are full pages, as designed.
5. **Work items are tasks**: a follow-up is a task linked to its customer, so it shows on the workspace board, in My Space, the Calendar, reminders, notices and Ctrl+K without new code.

## 3. Database changes (milestone T1)

Migration `supabase/migrations/20261201090000_templates_foundation.sql` (rollback in `supabase/rollback/`). **Not applied to live yet**: run `npx supabase db push --remote`. Until then the app treats every project as ordinary and the gallery says the update is needed.

| Change | What |
|---|---|
| `templates` | One row per template: key (`marketing.customer_log`), team (`marketing`, `bi`, `qa`), name, description, icon, state (`available` or `planned`), current version. Seeded by migration; everyone signed in can read; nobody writes from the app. |
| `template_versions` | `(template_id, version)` and the definition JSON. Can't be changed or deleted once written (trigger), so a workspace's template never shifts under it. |
| `project_spaces.template_id`, `template_version` | Null for an ordinary project. Set only while `create_project_from_template()` runs (it names the template in a setting local to the transaction and calls `create_project()` unchanged, then adds the template's board columns); can't be changed afterwards (`project_spaces_template_guard`). |
| `template_records` | `id`, `organization_id`, `project_id`, `record_type` (`customer`, `interaction`…), a key per workspace (`CUS-12`), `title`, `status`, `owner_id`, `parent_record_id` (an interaction's customer), `occurred_at`, `fields` (JSON, at most 16 KB), `version`, `archived_at`, `created_by/at`, `updated_by/at`. |
| Checks on `template_records` | A trigger reads the workspace's template version and refuses: an unknown record type; a missing required field; an unknown field; a wrong type (email, number ≥ 0, date, a choice not in the list, a person outside the organization); a parent of the wrong type or in another workspace; changes to an archived record (restore first). `version` must go up by exactly one, so the app saves with "where version = what I loaded" and a zero-row result means someone else saved first (reload or compare, never a silent overwrite). |
| Access | Row rules use the existing `has_project_access()` and `can_edit_project()`, so who can see and change records is exactly who can see and change the project. Archive and restore: the project's managers. No hard delete from the app. |
| History | A trigger writes each change to `activity_log` with the row before and after (the same pattern as tasks), shown as the record's History. |
| `tasks.record_id` | Links a task (a follow-up) to its record. Same workspace, open records only (`tasks_guard_record`). |

Key numbers come from `template_record_counters` (CUS-1, CUS-2, … per workspace and type); authorship, timestamps and the organization are set by the database whatever the app sends. Errors carry the field's key in `detail`, so the app shows them beside the field.

**Dry run on live** (30 Nov 2026, one transaction, rolled back): using the template recorded version 1 and created the 4 board columns; a valid customer became CUS-1; a missing email, an unknown status and an unknown field were refused; a save from an old version was refused (40001); an interaction without a customer was refused, one with it became INT-1; a task linked to the customer; an archived record refused edits; changing a workspace's template and rewriting a version were refused; 4 history rows were written; an ordinary project still had no template.

Later milestones add `template_record_versions` (approved report and test plan snapshots), add-only rules for test runs and KPI actuals, and `template_record_links` (test case ↔ test plan) when they are needed, not before.

The definition JSON lives once in `src/templates/definitions/` and is copied into the migration; a unit test fails if the two differ.

## 4. Milestones

| # | What | State |
|---|---|---|
| T1 | Foundation: the tables above; gallery, preview, Use template; the workspace's template tabs, a records table per record type (search, filters, sorting and paging in the database, archived view), an add/edit side sheet (checks beside each field, duplicate email warning, reload when someone else saved, archive and restore), a generic Overview and first-pass Reports | Code done, migration not applied |
| T2 | Marketing Customer Log as designed: the full-page Add/Edit Customer layout, the customer profile (header, interactions, follow-ups, history), Log Interaction that can create a follow-up, follow-up details in the task panel linked to the customer (next actions as the checklist, reminder, completion note), CSV export | Planned |
| T3 | Campaign Planner: campaigns, activities (tasks), budget and expenses, performance records, campaign files with folders | Planned |
| T4 | Business Performance Dashboard: KPIs, periods, targets, actuals (add-only), the seven designed screens; formulas and thresholds configurable and labelled "not confirmed" until BI signs them off | Planned |
| T5 | Executive Reporting: the nine designed screens, review and approval, versions, in-app distribution | Planned |
| T6 | QA: Project Task Tracker, Test Case Template, Test Execution Tracker (needs screen designs first) | Planned |
| T7 | QA: QA Test Plan, Release Readiness Checklist | Planned |

Each milestone: tests first for the rules and calculations, migration dry-run on live inside a rolled-back transaction, `/code-review`, then a commit; this file and `DEVELOPMENT_LOG.md` updated in the same change.

## 5. Open questions (needed by the milestone shown)

| Needed by | Question |
|---|---|
| T2 | Required customer fields: keep the four above, or also phone, lead source, first contact date as the design stars them? |
| T2 | Reminders: in-app only, or email too (the design shows "Email & In-app")? |
| T3 | Campaign currency: one per organization, or per campaign with no totals across currencies? |
| T3 | Conversion rate denominator (clicks or audience) and ROI's "attributable return". |
| T4 | Where KPI targets and actuals come from (typed in, uploaded, connected system); each KPI's formula, which direction is good, and the On Track / At Risk / Below Target thresholds; reporting periods. |
| T5 | Who reviews and approves executive reports; one reviewer or several in turn; whether "Changes Requested" is a status (the BI spec has it, the Spacer spec doesn't); email or in-app distribution; export format. |
| T6 | Screen designs for the QA templates; whether a failed test must link a defect; who may approve a release and whether people may approve their own. |
| All | File type and size limits, retention and archive rules. |

## 6. How it fits together (T1)

| Where | What |
|---|---|
| `src/templates/definitions/` | Definitions as JSON, copied into the migration (a test keeps them equal) |
| `templateEngine.js` | Form values ↔ a `template_records` row, the same checks as the database, the workspace's tabs |
| `recordQuery.js` | Search, filters, sorting and paging as one query |
| `templateFormat.js`, `templateClasses.js` | How values, counts and status chips read |
| `templatesData.js` | Every read and write, with readable errors |
| `TemplatesGallery.jsx` (`/templates`), `TemplatePreview.jsx` (`/templates/:key`) | Gallery and preview; Use template opens Create Project with the template (`CreateProjectModal` `template` prop) |
| `components/WorkspaceTabContent.jsx` and the rest of `components/` | The template's tabs on `/project_page/:id`; its "tasks" tab is the project's own board |
| Entry points | "Templates" in a department's header (team leads and admins), "From a template" in the Create menu, "Templates" in Ctrl+K |

React compiler: in memoised render code, write `loaded ? loaded.x : null` rather than `loaded?.x`; the compiler turned `loaded?.parent_record_id` into a plain `loaded.parent_record_id` check, which crashed the Add sheet (`RecordFormPanel.jsx`).
