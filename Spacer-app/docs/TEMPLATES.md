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

| Required customer fields (1 Dec 2026) | **Follow the design**: full name, email, phone, customer type, lead source, first contact date and status. Revisit if it proves too strict. In definition version 2. |
| Campaign currency (1 Dec 2026) | **Per campaign.** Money is never added up across currencies: totals are shown per currency. |
| Campaign formulas (1 Dec 2026, Claude's suggestion, the user agreed to start from it) | Conversion rate = conversions ÷ clicks; cost per lead = spent ÷ leads; ROI = (revenue recorded on performance records − spent) ÷ spent; spend rate = spent ÷ budget. Each is "N/A" when what it divides by is zero or missing. Worked out in the app (`campaignMetrics.js`), never stored, so changing one is one edit. |
| Campaign files (1 Dec 2026) | **25 MB a file; folders one level deep; add the cover image** (5 MB, JPG/PNG/WebP, as the design says). |
| Follow-up reminders (1 Dec 2026) | **In-app only** (the bell). Email reminders are a later feature: the email provider limits how many can be sent per day. |
| KPI data source (2 Dec 2026, T4) | **Typed in, plus CSV upload.** Targets and actuals are entered in Spacer with a note and optional evidence file, or uploaded as a CSV of actuals for many KPIs at once (match columns, show row errors, nothing saved until every row is valid). Actuals are add-only: a correction is a new entry, the old one stays in history. No connected systems. |
| KPI formulas (2 Dec 2026, T4) | Each KPI says whether **higher or lower is better**. Variance = actual − target (an amount, coloured good or bad by direction). Achievement = actual ÷ target when higher is better, target ÷ actual when lower is better. "N/A" when dividing by zero or a value is missing. Worked out in the app, never stored. |
| KPI status (2 Dec 2026, T4) | From achievement: **On Track ≥ 95%, At Risk 85% to under 95%, Below Target under 85%**. Each KPI may set its own two thresholds. |
| Business units (2 Dec 2026, T4) | **The organization's team spaces, plus extra units** the workspace adds by name (e.g. "Retail", "EMEA"). A KPI belongs to one. Department Performance compares them. |
| Reporting periods (2 Dec 2026, T4) | **Fully custom.** BI defines each period by hand: name, start, end, and type (month, quarter, year or other). Periods of one type must not overlap. Targets and actuals are per KPI and period. |
| KPI permissions (2 Dec 2026, T4) | Anyone who can edit the workspace adds KPIs and sets targets. **Actuals are recorded by the KPI's owner or a workspace manager.** Everyone with access views. Every change is in history. |
| BI Overview cards (2 Dec 2026, T4) | **Overall achievement with On Track / At Risk / Below counts, then up to 4 KPIs the workspace pins.** Never adds up KPIs with different units or currencies. |
| QA template scope (2 Dec 2026, T6) | **Test Case Management first**, from the QA spec PDF "Circle Corp QA Template 1: Test Case Management" (7 screens). No test runs or bug tracking in it, as the spec says. |
| Test case status (2 Dec 2026, T6) | **Draft → Ready for review → Approved → Obsolete**; no Pass/Fail (that's test execution). |
| Test steps (2 Dec 2026, T6) | **An ordered list on the test case**, each step with an action, optional test data and an expected result (at most 30). |
| Project / module / category (2 Dec 2026, T6) | **Project = a Team Space**; **modules and categories are their own small lists** the workspace adds to (like BI business units). |
| Test case ID (2 Dec 2026, T6) | **TC-001**, numbered per workspace (more digits past 999). |
| QA permissions (2 Dec 2026, T6) | Anyone who can edit the workspace writes and edits test cases; **only a workspace manager approves a case or marks it obsolete**. |
| Editing an approved test case (3 Dec 2026, T6) | **A change by someone who isn't a manager sends it back to Ready for review** (title, any detail or step; assigning it to someone doesn't count). A manager's own changes keep it Approved. The database applies it (`reviewOnEdit` rule); the edit form says so beforehand. |
| Attachments (3 Dec 2026, T6) | **Can be added on the Create form** (kept until the case is saved, then uploaded), and **adding or removing one shows in the History**. |
| ISTQB and fintech (2 Dec 2026, T6) | The user asked for an **ISTQB-standard** way, without hallucinations, covering top-priority **fintech** tests: positive and negative paths, edge cases, BVA, EP, security, API validations and E2E scenarios. Each case records its scenario type, ISTQB CTFL v4.0 design techniques, test type, test level and interface, and a **fintech starter set** of reviewed examples can be added from the Overview. Product limits are never invented: the set names them (<minimum transfer amount>) for the team to fill in. |
| BI reports and export (2 Dec 2026, T4) | **A saved report keeps its period, business units and filters and shows a printable page** (browser Print to PDF); tables export as CSV; shared in-app. A designed PDF layout is later. |

Calls made without asking (smallest reasonable reading; easy to change because they live in the definition):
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

Migration `supabase/migrations/20261201090000_templates_foundation.sql` (rollback in `supabase/rollback/`). Applied to live on 1 Dec 2026.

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
| T1 | Foundation: the tables above; gallery, preview, Use template; the workspace's template tabs, a records table per record type (search, filters, sorting and paging in the database, archived view), an add/edit side sheet (checks beside each field, duplicate email warning, reload when someone else saved, archive and restore), a generic Overview and first-pass Reports | Done (dadb38e), applied 1 Dec 2026 |
| T2 | Marketing Customer Log as designed: the full-page Add/Edit Customer layout, the customer profile (header, interactions, follow-ups, history), Log Interaction that can create a follow-up, follow-up details in the task panel linked to the customer (next actions as the checklist, reminder, completion note), CSV export | Done, applied |
| T3a | Campaign Planner: campaigns, activities (tasks with a type and channel), budget and expenses, performance records, workspace-wide Budget and Performance | Done (69b1c08), applied |
| T3b | Campaign files with folders and the cover image | Done (9f5b7d0), applied |
| T4 | Business Performance Dashboard: KPIs, business units, custom periods, targets, actuals (add-only, typed or CSV), the seven designed screens, saved reports with CSV and print; formulas and thresholds as decided in section 1 | Built (section 10); migration applied on live (checked 3 Dec 2026) |
| T5 | Executive Reporting: the nine designed screens, review and approval, versions, in-app distribution | Planned |
| T6 | QA: **Test Case Management** (section 11) first; then Project Task Tracker and Test Execution Tracker (need screen designs) | Test Case Management built and live (migration applied, checked 3 Dec 2026; first used by the user that day) |
| T7 | QA: QA Test Plan, Release Readiness Checklist | Planned |

Each milestone: tests first for the rules and calculations, migration dry-run on live inside a rolled-back transaction, `/code-review`, then a commit; this file and `DEVELOPMENT_LOG.md` updated in the same change.

## 5. Open questions (needed by the milestone shown)

| Needed by | Question |
|---|---|
| T5 | Who reviews and approves executive reports; one reviewer or several in turn; whether "Changes Requested" is a status (the BI spec has it, the Spacer spec doesn't); email or in-app distribution; export format. |
| T6 | Screen designs for the other QA templates; whether a failed test must link a defect; who may approve a release and whether people may approve their own. |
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

## 7. Customer Log as designed (T2)

Migration `20261201100000_customer_log_v2` (rollback in `supabase/rollback/`):
- **Definition version 2** (`definitions/marketing.customer_log.v2.json`): the design's required fields, the page layout (`sections` with a main and a side column), `page: true` for customers (they get their own pages), `newFollowUp` (a new customer's "Next follow-up date"; an interaction's "Follow-up required?"), `followUps` (follow-ups are tasks linked to a customer), and the table's worked-out columns. The one workspace made before (no records yet) moved to version 2; a workspace with records would have kept version 1.
- `tasks.remind_at` (in-app reminder) and `tasks.completion_note`.
- `create_record_with_follow_up()`: a record and its follow-up task in one transaction. The task goes in the board's first "to do" column and links to the customer (the new customer itself, or an interaction's customer). Any error, such as a follow-up without a date, undoes both.

Dry run on live (1 Dec 2026, rolled back): the empty workspace moved to version 2; a customer without a phone was refused; a customer with a follow-up became CUS-1 with its task linked in "Created"; an interaction's follow-up linked to its customer; a follow-up without a date was refused and undid its interaction; a reminder in year 0002 was refused.

Screens (inside the project page, addressed by `?record=…`, `templates/recordRoute.js`, so they can be linked and Back works; the tabs stay mounted underneath):

| Address | Screen |
|---|---|
| `?record=new&type=customer` | Add New Customer: Customer Information and Marketing & Engagement on the left; Quick Details (first contact, next follow-up date, notes) and Tags on the right |
| `?record=<id>` | The customer's page: badge, contact strip, Edit, Log Interaction, More (archive/restore); tabs Overview, Interactions, Follow-ups (add one there), History (who changed what); side cards Status (change it in place), Engagement Summary, Next Follow-up |
| `?record=<id>&view=edit` | Edit Customer, same layout, saved on the loaded version |
| `?record=<id>&view=log&type=interaction` | Log Interaction: details, Next Steps (follow-up switch, date, name); beside it the customer, their last three interactions, their notes |
| `?task_id=<follow-up>` | The usual task panel; for a follow-up it adds who it's for (opens their page), the reminder and a completion note. Next actions are the checklist; the status is the board's columns. |

Also: the Customers table opens a customer's page and adds "Last interaction" and "Next follow-up" (worked out from interactions and tasks); Export downloads the filtered records as CSV (up to 5,000; values that would start a formula are prefixed with '); the bell shows a follow-up's reminder to its assignee once its time comes (`taskReminders.js`); Overview's "Recently added" opens records.

Shared form logic is `useRecordForm.js` (the side sheet and the full pages both use it); page layout helpers are in `templateRecordView.js`.

## 8. Campaign Planner (T3a)

Migration `20261201110000_campaign_planner` (rollback in `supabase/rollback/`):
- **The definition** (`definitions/marketing.campaign_planner.v1.json`), now available in the gallery. Record types: campaign (its own pages), expense and performance record (children of a campaign, added in the side sheet on its page). Activities are tasks linked to a campaign with a type (required) and channel. The board's columns: Not Started, In Progress, In Review, Completed.
- **Rules across fields**, checked by `template_record_check()` and `templateEngine.js` alike: a campaign's end date can't be before its start date; a campaign needs an owner once it leaves Draft. Earlier definitions have no rules, so nothing changes for them.
- **`tasks.template_fields`**: an activity's type and channel, checked against the definition by `tasks_guard_record()` (only on a task linked to a record).

Dry run on live (1 Dec 2026, rolled back): a new campaign workspace got the four columns; a draft without an owner saved, then Active without an owner was refused and with one saved; an end date before the start and a campaign without channels were refused; an expense and a performance record (PRF-1) saved; an activity with a type and channel saved, an unknown type and a type on an unlinked task were refused; Customer Log records still saved. The badge, summary-strip and stats keys were added to the definition after that run; they only steer screens.

Screens:
- **Campaigns** (landing): Total, Active, Upcoming (draft or planned, starting within 30 days) and Completed over every campaign, then the campaigns table (channels as text), with Add campaign and Export.
- **Add / Edit Campaign**: Campaign Information and Target Audience on the left; Channels (toggle chips, at least one) and Budget (amount and currency) on the right.
- **A campaign's page**: status badge, description, a strip with Objective, Timeline, Channels and Owner; tabs Overview, Activities (type and channel shown and asked for), Budget (total, spent, remaining, spend rate; budget against spend; spend by category; expense records with a total), Performance (six totals; one metric's trend at a time with a hover readout; Key Figures with the formulas written under each; performance records), History.
- **Activities** (workspace tab): the project's board with the four columns; the task panel of an activity shows its campaign, type, channel, reminder and completion note.
- **Budget** and **Performance** (workspace tabs): one row per campaign in its own currency, totals per currency, the agreed rates per campaign.

Generic engine additions used here: `rules`, `multichoice` fields, `badgeField`, `summaryFields`, `profileTabs` (overview, workItems, budget, performance, history), `addInPanel` children, a records tab's `stats`, and `followUps.fields`.

## 9. Campaign files and cover (T3b)

Migration `20261201120000_campaign_files` (rollback in `supabase/rollback/`), plus the cover field in `20261201110000_campaign_planner` (not applied yet either, so it went straight into version 1):
- Campaign files are ordinary project files (`project_files`, private bucket `project-files`, whose rules already keep them to the workspace's people) with `record_id`, `folder_id` and `uploaded_by_id`. A record's file must sit at `<project>/files/<record>/…`, be at most 25 MB (the database checks too), and its folder must be the record's; afterwards only its name and folder can change (`project_files_guard_record()`). Editors can now move files (`project_files_update`; there was no update rule before).
- `record_file_folders`: one level of folders per record, names unique per record (any case), deleted only when empty.
- The campaign's `cover_image` is a new `image` field type: the path of a picture in `<project>/covers/`, checked by `template_record_check()` to be in the record's own workspace.
- App-side checks (`campaignFiles.js`): PDF, Word, Excel, PowerPoint, CSV, text, images and video; the first bytes must match the kind (a renamed program is refused); covers JPG, PNG or WebP up to 5 MB.

Dry run on live (1 Dec 2026, together with the T3a migration, rolled back): a cover in the workspace saved, a web link and another workspace's picture were refused; a folder's name was tidied and a same-named one refused; a file saved with its uploader; 26 MB and a file outside the record's folder were refused; moving and renaming worked, changing the path was refused; a folder with files couldn't be deleted, an empty one could; an ordinary project file still saved.

Screens: the campaign's **Files** tab (New Folder, Upload Files with several at once or dropped on the list, search, type filter, sorting, total size; per row open, move to a folder or out of it, delete with a confirmation; inside a folder a breadcrumb back); the cover on Add/Edit Campaign (drop or browse, Replace, Remove), in the campaign's header and beside each campaign in the table. Pictures and downloads use links signed for an hour.

Known gap: a cover uploaded on a form that's then cancelled stays in storage (nothing points at it); a clean-up job can come later.

## 10. Business Performance Dashboard (T4)

Migration `supabase/migrations/20261202090000_business_performance.sql` (rollback in `supabase/rollback/`). Applied on live (checked 3 Dec 2026).

Everything is a template record (definition `src/templates/definitions/bi.business_performance.v1.json`):

| Record type | What | Rules |
|---|---|---|
| `kpi` (KPI-n) | Name, description, business unit, category, owner, status (active/inactive), unit of measurement (number, money with a currency, percentage), unit name, which way is good, reporting frequency, own thresholds, pinned | Currency required for money; At Risk below On Track (empty = 85/95); at most 4 pinned |
| `unit` (BU-n) | An extra business unit (name, description, owner) | |
| `period` (PER-n) | Name, type (month, quarter, year, other), start, end | End not before start; periods of one type don't overlap ("other" may) |
| `target` (TGT-n) | A KPI's target for one period | One open target per KPI and period; the period is of the KPI's frequency |
| `actual` (ACT-n) | A KPI's actual for one period, with update date and note | **Add-only**: can't be changed or archived; the newest per KPI and period counts. Only the KPI's owner or a workspace manager adds one; not under an archived KPI. Period of the KPI's frequency |
| `report` (RPT-n) | A saved report: type, period, compare-with period, business unit, categories, statuses, notes, draft/final | |

New in `template_record_check()`: field types `record` (another record of the workspace) and `businessUnit` (a team space of the organization or a `unit` record), rules `numberOrder`, `countLimit`, `noOverlap`, `uniquePerParent`, `linkedMatches`; the function is now volatile (rules that count other records lock first). New trigger `template_records_type_rules` for `appendOnly` and `addedBy`.

Formulas (`src/templates/bi/kpiMetrics.js`, worked out in the app): variance = actual − target; achievement = actual ÷ target, or target ÷ actual when lower is better. **A negative target is measured from the target** (decided 2 Dec 2026): 100% + (actual − target) ÷ |target|, minus when lower is better, so −300 against a target of −500 is 140%. N/A when a value is missing or the divisor is zero. Status from the KPI's thresholds.

**Dry run on live** (2 Dec 2026, one transaction, rolled back): a unit and 5 periods saved (two overlapping "other" periods allowed); an overlapping month and a backwards period refused; KPIs on a team space and on a unit saved; an unknown business unit, money without a currency, At Risk above On Track and a fifth pin refused; a target saved, a second for the same period, a quarter on a monthly KPI and a unit given as the period refused; a target changed; a negative target saved; two actuals for one period saved (a correction); changing or archiving an actual refused; a member who isn't the owner or a manager refused, the same member as owner allowed; an actual on an archived KPI refused; archiving a pinned KPI freed its pin; a report saved; 21 history rows; the Campaign Planner still saved a campaign.

Screens (`src/templates/bi/`), all seven designed ones:

| Screen | What |
|---|---|
| Overview | Overall achievement with On Track / At Risk / Below counts, up to 4 pinned KPI cards, the achievement trend, "Needs attention" (worst first); period picker, Export, Add KPI |
| KPI Management | The register with target, actual, variance, achievement and status for the chosen period (or each KPI's newest), search, filters, sorting, paging, CSV export; Add KPI (full page); Set target and Record actual (side panel, periods limited to the KPI's frequency, update date today); **Upload actuals** (CSV checked row by row, `kpiCsv.js`, nothing saved unless every row is fine, then one insert); **Periods** with **Make periods** (`periodMaker.js`: a year of months, quarters or the year, starting in any month, skipping clashes); **Business units** |
| KPI Details | The KPI's own page: latest target, actual, variance, achievement, status; Overview (key information, performance history), Trend Analysis (target vs actual bars, achievement line), Related Reports, Activity Log (every actual recorded, corrections included, and the KPI's change history); Edit, Set target, Record actual, Archive |
| Performance Analysis | Average achievement, status counts, good/bad variances, the achievement trend by cadence, the KPI table lowest first; period and business-unit filters |
| Department Performance | Units side by side by average achievement, or by one measure (a KPI name several units track) with target, actual, variance (currencies never mixed); opening a unit lists its KPIs |
| Performance by Period | By cadence: all KPIs' average achievement per period with the change in percentage points, or one KPI's target and actual per period with the change in its unit and in % |
| Reports | Saved reports with search and filters; New report; a report opens as a page (summary, by unit, or this period against another) with Export CSV and **Print** (only the report prints, dark on white; browser Save as PDF) |

Charts (`BiCharts.jsx`) draw at their real width with one axis, a legend for two series, a dashed 100% line for achievement, and a readout on hover or keyboard focus. Tabs reload when you come back from a record page.

**Evidence**: each actual can have evidence files (the KPI's owner or a workspace manager adds them in KPI Details → Activity Log; stored with the actual like campaign files, up to 25 MB, same file types). **Restoring** an archived KPI, period or target is checked against the others again (`template_record_check_others()`): a 5th pin, an overlapping period or a second target for the period is refused with the usual message.

## 11. Test Case Management (T6, first QA template)

Migration `supabase/migrations/20261202130000_qa_test_cases.sql` (rollback in `supabase/rollback/`). Applied on live by the user on 3 Dec 2026 with `db push --remote` (with `20261202100000_batch_reorders`); the template is available. Later fixes needed no migration.

Everything is a template record (definition `src/templates/definitions/qa.test_cases.v1.json`):

| Record type | What | Rules |
|---|---|---|
| `testcase` (TC-001) | Title, description, project (a Team Space), module, category, priority, requirement / user story; **steps**; scenario type, design techniques, test type, test level, tested through (UI, API, database, batch); status, assignee, estimated time, environment; preconditions, postconditions | Steps: 1 to 30, each with an action and an expected result (500 characters), test data optional (300). Approved and Obsolete only by a workspace manager. |
| `category` (CAT-n) | Name, description, project | |
| `module` (MOD-n) | Name, description, project | |

New in the database: the `steps` field type in `template_record_check()`; the `managerOnlyValues` rule in `template_records_type_rules()` (on a new record, or when the value changes); the `reviewOnEdit` rule there (an Approved case whose title, fields, parent or date a non-manager changes is set to Ready for review; the status column only); `project_files_log_record_activity()`, an after insert / delete / update of name or folder trigger on `project_files` that logs `file_added`, `file_removed`, `file_renamed` (with `old_name`) and `file_moved` (with the folder's name, null when moved out) on the record (`entity_type` template_record, `new_state` with the file name; skipped when the record, workspace or organization is being deleted); `keyDigits` in `template_records_before_insert()` (TC-001). A business-unit field that's refused now names itself ("Pick a project (team space) from the list."). The functions were generated from their BI versions, changing only these (the rollback restores those versions).

**Dry run on live** (2 Dec 2026, in a DO block that ends with an error, so nothing was kept; checked afterwards): a QA workspace on version 1; CAT-1, MOD-1 and TC-001 saved; a step without an expected result, a step with an unknown key, 31 steps and no steps refused; a module given as the category and a category given as the project refused; a manager added an Approved case (TC-002); a member couldn't add an Approved case or approve one, could set Ready and edit an approved case without changing its status; the manager approved it; archive and restore worked; 7 history rows; a campaign (CMP-1) and a BI period (PER-1) still saved unpadded.

Screens (all seven designed ones):

| Screen | What |
|---|---|
| Overview (dashboard) | Total, Approved, Ready for review, Draft; the status breakdown; test cases by category; **ISTQB design coverage** (scenario types, techniques, test types, with gaps named); the most recently changed cases; Create test case; **Fintech starter set** (`qa/QaOverview.jsx`, numbers in `qa/qaMetrics.js`) |
| Test Cases (library) | The generic records table: search, filters by category, module, priority, status, scenario type, test type and assignee (record fields filter now), sorting, paging, export, Last updated |
| Create / Edit Test Case | The generic full-page form with the definition's sections; the steps editor (`components/StepsField.jsx`: add, move up or down, remove; labels on phones) |
| Test Case Details | The record page: header with ID, status and description; Project, Module, Category, Priority strip; details, description, the steps table, the ISTQB design, additional information; Conditions beside them (`profileAside`); Attachments tab (record files, as for campaigns); History |
| Categories, Modules | The generic records table with a **Test cases** count per row (`countColumns`) and Last updated; Archived for managers |
| Test Case History | Every change with its kind (Created, Status changed, Steps changed, Details updated, Archived, Restored), the changes line by line (steps step by step), filters by kind and date range, 20 a page (`components/RecordHistory.jsx`, used by every template) |

**Fintech starter set** (`qa/fintechStarterSet.js`, 26 cases, 7 categories, 12 modules): sign-in, two-factor codes, lockout, idle timeout, registration and the minimum age, identity verification states, transfers (valid, over the balance, minimum and maximum, decimal places, a decision table of approval rules, duplicate requests, IBAN check digits, a rejected payment reversed end to end), history date filters, statements, card freeze and masking, access control and injection (OWASP Top 10 2021), and the payment and account APIs (invalid requests, authentication, rate limit). Each names its ISTQB technique and the public reference it follows; boundaries the product decides are names in angle brackets, never made-up numbers. Added as Draft, skipping titles, categories and modules the workspace already has (`qa/starterPlan.js`, `qa/qaData.js`).

Engine additions any template can use: the `steps` field type, `keyDigits`, `managerOnlyValues`, `countColumns`, the `last_updated` derived column, filters on record and Team Space fields, `profileAside` sections, and pickers for any record type a field points at (`referencedRecordTypes()`; BI still loads periods and units).

Fixed on 3 Dec 2026 (the earlier gaps): an approved case edited by a non-manager goes back to Ready for review; attachments can be added on the Create form (`components/PendingFilesCard.jsx`, `pendingFiles.js`: at most 10, checked like any record file, uploaded one by one after the save; any that fail are named on the new case's page); adding and removing files is in the History ("Attachments changed") and the project's activity. The Attachments tab is titled "Test Case Attachments" (it said "Campaign Files"). Dry run on live repeated (3 Dec 2026): a member assigning an approved case kept it Approved; a member's edit set it to Ready; a manager's edit kept it Approved; a member moving it to Draft with an edit kept Draft; a file added and removed logged both with the member as actor; deleting a workspace with a file on a record still worked; nothing kept. Renaming a file and moving it in or out of a folder are in the History too (user asked, 3 Dec 2026; dry run: rename, move in, rename + move out in one update (two rows), delete, all logged with the member as actor; an update that keeps the name logged nothing).

**After the first live use (3 Dec 2026, user feedback):** a new workspace's Module and Category pickers were empty ("No module / feature yet") with no way to fill them from the form. Pickers for a record type whose only required field is its name now have **New module / feature** and **New category**: type a name, Add, and it's created and picked (`quickAddType()` in `bi/recordRefsContext.js`, `QuickAdd` in `RecordFieldInput.jsx`; a BI period still can't, it needs dates). The form's labels got ⓘ tips (status, module, category, priority, requirement, steps, scenario type, techniques, test type, test level), mapped in `src/templates/fieldHelp.js` rather than the definition, because a published definition version can't change; new help topics `qa-modules-categories`, `qa-steps`, `qa-priority`, `qa-traceability`.

**Code review (3 Dec 2026):** no security or data-loss findings. Fixed: Approved and Obsolete show as "(managers only)" and can't be picked by members on the form and the status card (they were offered, then refused on save; `managerOnlyOptions()`); the Create page now knows whether you're a manager (it treated everyone as a member); the inline New module / category picks an existing one of the same name instead of adding a duplicate; Overview category names come from the full list, not only the newest 2,000 records. Tested that re-saving an unchanged approved case sends the same title and fields, so it isn't sent back for review. Left as known: duplicate names can still be made on the Categories and Modules tabs (the published definition has no duplicate check); inline-added ones have no Team Space; the History doesn't say an Approved → Ready change was automatic; the starter set adds categories, modules and cases in separate inserts (adding it again completes a partial run); its duplicate check and the Overview cover the newest 2,000 records.

**Review gaps closed (3 Dec 2026, user: "7"):** a category or module can't share a name with another open one, any case (app rule `appRecordRules.js`, duplicate check mode "block"; the definition can't change, so the database doesn't enforce it); one added from a test case's picker takes the case's Team Space (`quickAddValues()`); the History says "Back to Ready for review: the test case was changed while Approved, so a manager approves it again." on such an entry (`reviewNote()`); the starter set reads every open test case, category and module fresh before adding (not only the Overview's newest 2,000), and if it stops after the lists went in it says to add it again to finish. No migration needed.
