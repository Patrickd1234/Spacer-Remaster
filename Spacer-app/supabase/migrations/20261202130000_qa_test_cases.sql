-- Department templates, milestone T6 (first QA template): Test Case Management
-- (docs/TEMPLATES.md section 11). Rollback:
-- supabase/rollback/20261202130000_qa_test_cases_rollback.sql
-- Needs 20261202090000_business_performance first (this changes the functions
-- as that migration left them).
--
--   1. The Test Case Management definition (version 1), now available: test
--      cases with ordered steps and ISTQB test design fields, categories and
--      modules, all template records.
--   2. template_record_check() learns the "steps" field type: a list of at
--      most maxItems steps, each { action, data, expected }, action and
--      expected result required (500 characters), test data optional (300).
--   3. template_records_type_rules() learns the managerOnlyValues rule: only
--      a workspace manager sets a test case to Approved or Obsolete; and the
--      reviewOnEdit rule: an approved test case changed by someone who isn't
--      a manager goes back to Ready for review.
--   4. template_records_before_insert() learns keyDigits: test cases are
--      numbered TC-001, TC-002, … (more digits once past 999).
--   5. Files added to, removed from, renamed or moved between folders of any
--      template record are logged to its history
--      (project_files_log_record_activity()).
--   A business-unit field that's refused now names itself ("Pick a project
--   (team space) from the list."); the BI field still reads "business unit".
-- Decisions agreed with the user on 2 Dec 2026 (docs/TEMPLATES.md section 1).

-- ─── 1. The definition ──────────────────────────────────────────────────────
-- The definition below is src/templates/definitions/qa.test_cases.v1.json,
-- copied verbatim (src/templates/qaTestCases.test.js fails if they differ).
insert into public.template_versions (template_id, version, definition)
select id, 1, $definition${
  "key": "qa.test_cases",
  "version": 1,
  "name": "Test Case Management",
  "team": "qa",
  "icon": "fact_check",
  "summary": "Create, organise, review and audit test cases with ordered steps, ISTQB test design techniques and a fintech starter set.",
  "recordTypes": [
    {
      "key": "testcase",
      "label": "Test Case",
      "plural": "Test Cases",
      "keyPrefix": "TC",
      "keyDigits": 3,
      "icon": "fact_check",
      "page": true,
      "titleField": "name",
      "statusField": "status",
      "ownerField": "assignee",
      "badgeField": "status",
      "summaryFields": ["project", "module", "category", "priority"],
      "searchFields": ["name", "description", "requirement_ref"],
      "listFields": ["name", "category", "priority", "scenario_type", "status", "assignee"],
      "filterFields": ["category", "module", "priority", "status", "scenario_type", "test_type", "assignee"],
      "derivedColumns": ["last_updated"],
      "rules": [
        {
          "type": "managerOnlyValues",
          "field": "status",
          "values": ["approved", "obsolete"],
          "message": "Only a workspace manager can approve a test case or mark it obsolete."
        },
        {
          "type": "reviewOnEdit",
          "field": "status",
          "from": ["approved"],
          "to": "ready",
          "message": "This test case is approved. Saving changes to it sends it back to Ready for review, for a workspace manager to approve again."
        }
      ],
      "sections": [
        { "key": "details", "label": "Test Case Details", "description": "What the test case verifies, where it belongs and how important it is.", "icon": "description", "column": "main" },
        { "key": "steps", "label": "Test Steps", "description": "The ordered actions a tester performs, the test data and the expected result of each.", "icon": "format_list_numbered", "column": "main" },
        { "key": "design", "label": "Test Design (ISTQB)", "description": "How the test was designed, using the terms of the ISTQB Foundation Level syllabus (v4.0).", "icon": "schema", "column": "main" },
        { "key": "additional", "label": "Additional Information", "description": "Review status, who looks after it and where it runs.", "icon": "info", "column": "side" },
        { "key": "conditions", "label": "Conditions", "description": "What must be true before the test, and the state it leaves.", "icon": "rule", "column": "side", "profileAside": true }
      ],
      "profileTabs": [
        { "kind": "overview" },
        { "kind": "files", "label": "Attachments", "icon": "attach_file", "description": "Evidence, specifications, screenshots and test data files for this test case." },
        { "kind": "history", "label": "History" }
      ],
      "fields": [
        { "key": "name", "label": "Test case title", "type": "text", "required": true, "maxLength": 150, "section": "details" },
        { "key": "description", "label": "Description", "type": "longtext", "required": true, "maxLength": 1000, "section": "details" },
        { "key": "project", "label": "Project (Team Space)", "type": "businessUnit", "unitType": "none", "required": true, "section": "details" },
        { "key": "module", "label": "Module / feature", "type": "record", "recordType": "module", "required": true, "section": "details" },
        { "key": "category", "label": "Category", "type": "record", "recordType": "category", "required": true, "section": "details" },
        {
          "key": "priority", "label": "Priority", "type": "choice", "required": true, "section": "details",
          "options": [
            { "value": "critical", "label": "Critical", "tone": "red" },
            { "value": "high", "label": "High", "tone": "amber" },
            { "value": "medium", "label": "Medium", "tone": "blue" },
            { "value": "low", "label": "Low", "tone": "muted" }
          ]
        },
        { "key": "requirement_ref", "label": "Requirement / user story", "type": "text", "maxLength": 120, "section": "details" },
        { "key": "steps", "label": "Test steps", "type": "steps", "required": true, "maxItems": 30, "section": "steps" },
        {
          "key": "scenario_type", "label": "Scenario type", "type": "choice", "required": true, "section": "design",
          "options": [
            { "value": "positive", "label": "Positive (valid input)", "tone": "green" },
            { "value": "negative", "label": "Negative (invalid input)", "tone": "red" },
            { "value": "edge", "label": "Edge case", "tone": "amber" },
            { "value": "e2e", "label": "End-to-end scenario", "tone": "purple" }
          ]
        },
        {
          "key": "techniques", "label": "Test design techniques", "type": "multichoice", "section": "design",
          "options": [
            { "value": "ep", "label": "Equivalence partitioning (EP)" },
            { "value": "bva", "label": "Boundary value analysis (BVA)" },
            { "value": "decision_table", "label": "Decision table testing" },
            { "value": "state_transition", "label": "State transition testing" },
            { "value": "error_guessing", "label": "Error guessing" },
            { "value": "checklist", "label": "Checklist-based testing" },
            { "value": "exploratory", "label": "Exploratory testing" }
          ]
        },
        {
          "key": "test_type", "label": "Test type", "type": "choice", "required": true, "section": "design",
          "options": [
            { "value": "functional", "label": "Functional", "tone": "blue" },
            { "value": "security", "label": "Security", "tone": "red" },
            { "value": "performance", "label": "Performance efficiency", "tone": "amber" },
            { "value": "usability", "label": "Usability", "tone": "purple" },
            { "value": "compatibility", "label": "Compatibility", "tone": "muted" },
            { "value": "reliability", "label": "Reliability", "tone": "muted" },
            { "value": "regression", "label": "Regression", "tone": "green" },
            { "value": "confirmation", "label": "Confirmation (re-test)", "tone": "green" }
          ]
        },
        {
          "key": "test_level", "label": "Test level", "type": "choice", "section": "design",
          "options": [
            { "value": "component", "label": "Component testing" },
            { "value": "component_integration", "label": "Component integration testing" },
            { "value": "system", "label": "System testing" },
            { "value": "system_integration", "label": "System integration testing" },
            { "value": "acceptance", "label": "Acceptance testing" }
          ]
        },
        {
          "key": "interface", "label": "Tested through", "type": "choice", "section": "design",
          "options": [
            { "value": "ui", "label": "User interface" },
            { "value": "api", "label": "API" },
            { "value": "database", "label": "Database" },
            { "value": "batch", "label": "Batch / file" }
          ]
        },
        {
          "key": "status", "label": "Status", "type": "choice", "required": true, "default": "draft", "section": "additional",
          "options": [
            { "value": "draft", "label": "Draft", "tone": "muted" },
            { "value": "ready", "label": "Ready for review", "tone": "blue" },
            { "value": "approved", "label": "Approved", "tone": "green" },
            { "value": "obsolete", "label": "Obsolete", "tone": "red" }
          ]
        },
        { "key": "assignee", "label": "Assigned to", "type": "user", "section": "additional" },
        { "key": "estimated_minutes", "label": "Estimated time (minutes)", "type": "number", "min": 1, "max": 480, "section": "additional" },
        {
          "key": "environment", "label": "Test environment", "type": "choice", "section": "additional",
          "options": [
            { "value": "development", "label": "Development" },
            { "value": "test", "label": "Test / QA" },
            { "value": "staging", "label": "Staging" },
            { "value": "uat", "label": "UAT" },
            { "value": "sandbox", "label": "Partner sandbox" }
          ]
        },
        { "key": "preconditions", "label": "Preconditions", "type": "longtext", "maxLength": 1000, "section": "conditions" },
        { "key": "postconditions", "label": "Postconditions", "type": "longtext", "maxLength": 1000, "section": "conditions" }
      ]
    },
    {
      "key": "category",
      "label": "Category",
      "plural": "Categories",
      "keyPrefix": "CAT",
      "icon": "folder",
      "titleField": "name",
      "searchFields": ["name", "description"],
      "listFields": ["name", "description", "project"],
      "filterFields": ["project"],
      "countColumns": [{ "key": "test_cases", "label": "Test cases", "recordType": "testcase", "field": "category" }],
      "derivedColumns": ["last_updated"],
      "fields": [
        { "key": "name", "label": "Category name", "type": "text", "required": true, "maxLength": 80 },
        { "key": "description", "label": "Description", "type": "longtext", "maxLength": 300 },
        { "key": "project", "label": "Project (Team Space)", "type": "businessUnit", "unitType": "none" }
      ]
    },
    {
      "key": "module",
      "label": "Module",
      "plural": "Modules",
      "keyPrefix": "MOD",
      "icon": "widgets",
      "titleField": "name",
      "searchFields": ["name", "description"],
      "listFields": ["name", "description", "project"],
      "filterFields": ["project"],
      "countColumns": [{ "key": "test_cases", "label": "Test cases", "recordType": "testcase", "field": "module" }],
      "derivedColumns": ["last_updated"],
      "fields": [
        { "key": "name", "label": "Module / feature name", "type": "text", "required": true, "maxLength": 80 },
        { "key": "description", "label": "Description", "type": "longtext", "maxLength": 300 },
        { "key": "project", "label": "Project (Team Space)", "type": "businessUnit", "unitType": "none" }
      ]
    }
  ],
  "tabs": [
    { "key": "overview", "label": "Overview", "icon": "dashboard", "kind": "qaOverview" },
    { "key": "test_cases", "label": "Test Cases", "icon": "fact_check", "kind": "records", "recordType": "testcase" },
    { "key": "categories", "label": "Categories", "icon": "folder", "kind": "records", "recordType": "category" },
    { "key": "modules", "label": "Modules", "icon": "widgets", "kind": "records", "recordType": "module" }
  ],
  "preview": {
    "highlights": [
      { "icon": "table_view", "title": "Test case library", "text": "Every test case in one searchable table, filtered by category, module, priority, status and ISTQB scenario type." },
      { "icon": "format_list_numbered", "title": "Ordered steps", "text": "Each step has its action, test data and expected result; add, reorder or remove steps." },
      { "icon": "schema", "title": "ISTQB test design", "text": "Scenario type, design technique (EP, BVA, decision tables, state transitions), test type and test level on every case." },
      { "icon": "history", "title": "Review and audit", "text": "Draft, Ready for review, Approved and Obsolete, with managers approving, and a history of every change." }
    ],
    "howTo": [
      "Use the template and pick the Team Space the test cases belong to.",
      "Add your categories and modules, or add the fintech starter set from the Overview to begin with ready-made examples to review.",
      "Write test cases with their steps, test data and expected results, and record how each was designed.",
      "Move a case to Ready for review; a workspace manager approves it or marks it obsolete."
    ],
    "sample": {
      "recordType": "testcase",
      "rows": [
        { "name": "Transfer the minimum allowed amount", "priority": "high", "scenario_type": "edge", "status": "approved" },
        { "name": "Transfer more than the available balance", "priority": "critical", "scenario_type": "negative", "status": "ready" },
        { "name": "Sign in with a valid password and one-time code", "priority": "critical", "scenario_type": "positive", "status": "draft" }
      ]
    }
  }
}
$definition$::jsonb
from public.templates where key = 'qa.test_cases'
on conflict (template_id, version) do nothing;

update public.templates
set name = 'Test Case Management',
    summary = 'Create, organise, review and audit test cases with ordered steps, ISTQB test design techniques and a fintech starter set.',
    icon = 'fact_check',
    state = 'available',
    current_version = 1
where key = 'qa.test_cases';

-- ─── 2. The steps field type ────────────────────────────────────────────────
create or replace function public.template_record_check(p_definition jsonb, p_record public.template_records)
returns void
language plpgsql
volatile
security definer
set search_path to public, pg_temp
as $$
declare
  v_type jsonb;
  v_values jsonb;
  v_field jsonb;
  v_key text;
  v_kind text;
  v_label text;
  v_value jsonb;
  v_text text;
  v_limit integer;
  v_column_keys text[];
  v_allowed text[];
  v_parent template_records;
  v_parent_type jsonb;
  v_items text[];
  v_date date;
  v_instant timestamptz;
  v_rule jsonb;
  v_when text;
  v_low numeric;
  v_high numeric;
  v_linked template_records;
  v_linked_type jsonb;
  v_index integer;
  v_step jsonb;
begin
  select t into v_type from jsonb_array_elements(p_definition -> 'recordTypes') t
  where t ->> 'key' = p_record.record_type;
  if v_type is null then
    raise exception 'This workspace has no "%" records.', p_record.record_type using errcode = '22023';
  end if;

  if v_type ? 'parentType' then
    select t into v_parent_type from jsonb_array_elements(p_definition -> 'recordTypes') t
    where t ->> 'key' = v_type ->> 'parentType';
    if p_record.parent_record_id is null then
      raise exception '% needs a %.', v_type ->> 'label', lower(coalesce(v_parent_type ->> 'label', 'parent record'))
        using errcode = '23514', detail = 'parent_record_id';
    end if;
    select * into v_parent from template_records where id = p_record.parent_record_id;
    if not found or v_parent.project_id <> p_record.project_id or v_parent.record_type <> v_type ->> 'parentType' then
      raise exception 'The linked % isn''t in this workspace.', lower(coalesce(v_parent_type ->> 'label', 'record'))
        using errcode = '23514', detail = 'parent_record_id';
    end if;
  elsif p_record.parent_record_id is not null then
    raise exception '% records aren''t linked to another record.', v_type ->> 'label' using errcode = '23514';
  end if;

  if jsonb_typeof(p_record.fields) is distinct from 'object' then
    raise exception 'A record''s fields must be an object.' using errcode = '22023';
  end if;
  if octet_length(p_record.fields::text) > 16384 then
    raise exception 'This record is too large (at most 16 KB of fields).' using errcode = '22023';
  end if;

  -- Fields kept in their own columns, and every field the type has
  v_column_keys := array_remove(array[v_type ->> 'titleField', v_type ->> 'statusField',
                                      v_type ->> 'ownerField', v_type ->> 'occurredAtField'], null);
  select coalesce(array_agg(f ->> 'key'), '{}') into v_allowed from jsonb_array_elements(v_type -> 'fields') f;
  select k into v_key from jsonb_object_keys(p_record.fields) k
  where not (k = any(v_allowed)) or k = any(v_column_keys)
  limit 1;
  if v_key is not null then
    raise exception 'Unknown field "%".', v_key using errcode = '22023';
  end if;
  if (v_type ->> 'statusField' is null and p_record.status is not null)
     or (v_type ->> 'ownerField' is null and p_record.owner_id is not null)
     or (v_type ->> 'occurredAtField' is null and p_record.occurred_at is not null) then
    raise exception '% records don''t have that column.', v_type ->> 'label' using errcode = '22023';
  end if;

  -- Every value by field key, columns included
  v_values := p_record.fields || jsonb_build_object(v_type ->> 'titleField', p_record.title);
  if v_type ? 'statusField' then v_values := v_values || jsonb_build_object(v_type ->> 'statusField', p_record.status); end if;
  if v_type ? 'ownerField' then v_values := v_values || jsonb_build_object(v_type ->> 'ownerField', p_record.owner_id); end if;
  if v_type ? 'occurredAtField' then v_values := v_values || jsonb_build_object(v_type ->> 'occurredAtField', p_record.occurred_at); end if;

  for v_field in select f from jsonb_array_elements(v_type -> 'fields') f loop
    v_key := v_field ->> 'key';
    v_kind := v_field ->> 'type';
    v_label := coalesce(v_field ->> 'label', v_key);
    v_value := v_values -> v_key;

    if v_value is null or v_value = 'null'::jsonb
       or (jsonb_typeof(v_value) = 'string' and btrim(v_value #>> '{}') = '')
       or (jsonb_typeof(v_value) = 'array' and jsonb_array_length(v_value) = 0) then
      if coalesce((v_field ->> 'required')::boolean, false) then
        raise exception '% is required.', v_label using errcode = '23502', detail = v_key;
      end if;
      continue;
    end if;

    if v_kind in ('text', 'longtext', 'email', 'phone') then
      if jsonb_typeof(v_value) <> 'string' then
        raise exception '% must be text.', v_label using errcode = '22023', detail = v_key;
      end if;
      v_text := btrim(v_value #>> '{}');
      v_limit := coalesce((v_field ->> 'maxLength')::integer,
                          case v_kind when 'text' then 200 when 'longtext' then 5000 when 'email' then 254 else 25 end);
      if char_length(v_text) > v_limit then
        raise exception '% can be at most % characters.', v_label, v_limit using errcode = '22023', detail = v_key;
      end if;
      if v_kind = 'email' and v_text !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
        raise exception 'Enter a valid email address.' using errcode = '22023', detail = v_key;
      end if;
      if v_kind = 'phone' and v_text !~ '^\+?[0-9 ().-]{5,25}$' then
        raise exception 'Enter a valid phone number.' using errcode = '22023', detail = v_key;
      end if;

    elsif v_kind = 'number' then
      if jsonb_typeof(v_value) <> 'number' then
        raise exception '% must be a number.', v_label using errcode = '22023', detail = v_key;
      end if;
      if (v_value #>> '{}')::numeric < coalesce((v_field ->> 'min')::numeric, 0) then
        raise exception '% can''t be below %.', v_label, coalesce(v_field ->> 'min', '0') using errcode = '22023', detail = v_key;
      end if;
      if v_field ? 'max' and (v_value #>> '{}')::numeric > (v_field ->> 'max')::numeric then
        raise exception '% can be at most %.', v_label, v_field ->> 'max' using errcode = '22023', detail = v_key;
      end if;

    elsif v_kind = 'date' then
      v_text := v_value #>> '{}';
      begin
        v_date := v_text::date;
      exception when others then
        v_date := null;
      end;
      if jsonb_typeof(v_value) <> 'string' or v_text !~ '^\d{4}-\d{2}-\d{2}$' or v_date is null
         or v_date not between date '2000-01-01' and date '2099-12-31' then
        raise exception 'Use a date between 2000 and 2099.' using errcode = '22023', detail = v_key;
      end if;

    elsif v_kind = 'datetime' then
      begin
        v_instant := (v_value #>> '{}')::timestamptz;
      exception when others then
        v_instant := null;
      end;
      if jsonb_typeof(v_value) <> 'string' or v_instant is null
         or (v_instant at time zone 'UTC')::date not between date '2000-01-01' and date '2099-12-31' then
        raise exception 'Use a date between 2000 and 2099.' using errcode = '22023', detail = v_key;
      end if;

    elsif v_kind = 'choice' then
      if jsonb_typeof(v_value) <> 'string' or not exists (
        select 1 from jsonb_array_elements(v_field -> 'options') o where o ->> 'value' = v_value #>> '{}'
      ) then
        raise exception 'Pick one of the % options.', v_label using errcode = '22023', detail = v_key;
      end if;

    elsif v_kind = 'multichoice' then
      if jsonb_typeof(v_value) <> 'array' or exists (
        select 1 from jsonb_array_elements(v_value) item
        where jsonb_typeof(item) <> 'string'
           or not exists (select 1 from jsonb_array_elements(v_field -> 'options') o where o ->> 'value' = item #>> '{}')
      ) then
        raise exception 'Pick from the % options.', v_label using errcode = '22023', detail = v_key;
      end if;
      select array_agg(distinct item) into v_items from jsonb_array_elements_text(v_value) item;
      if cardinality(v_items) <> jsonb_array_length(v_value) then
        raise exception 'Each % option only once.', v_label using errcode = '22023', detail = v_key;
      end if;

    elsif v_kind = 'tags' then
      if jsonb_typeof(v_value) <> 'array' or exists (select 1 from jsonb_array_elements(v_value) item where jsonb_typeof(item) <> 'string') then
        raise exception '% must be a list of words.', v_label using errcode = '22023', detail = v_key;
      end if;
      if jsonb_array_length(v_value) > coalesce((v_field ->> 'maxItems')::integer, 10) then
        raise exception '% can have at most % items.', v_label, coalesce(v_field ->> 'maxItems', '10') using errcode = '22023', detail = v_key;
      end if;
      if exists (select 1 from jsonb_array_elements_text(v_value) item where char_length(btrim(item)) not between 1 and 40) then
        raise exception 'Each tag can be at most 40 characters.' using errcode = '22023', detail = v_key;
      end if;
      select array_agg(distinct lower(btrim(item))) into v_items from jsonb_array_elements_text(v_value) item;
      if cardinality(v_items) <> jsonb_array_length(v_value) then
        raise exception 'Each tag only once.' using errcode = '22023', detail = v_key;
      end if;

    elsif v_kind = 'user' then
      if jsonb_typeof(v_value) <> 'string' or (v_value #>> '{}') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
         or not exists (select 1 from users u where u.id = (v_value #>> '{}')::uuid and u.organization_id = p_record.organization_id) then
        raise exception 'Pick someone from the list.' using errcode = '23514', detail = v_key;
      end if;

    elsif v_kind = 'image' then
      -- A stored image in this workspace's own folder of the private bucket:
      -- "<project id>/covers/<file name>" (uploaded by the app first)
      if jsonb_typeof(v_value) <> 'string'
         or (v_value #>> '{}') !~ '^[0-9a-f-]{36}/covers/[A-Za-z0-9._-]{1,120}$'
         or split_part(v_value #>> '{}', '/', 1) <> p_record.project_id::text then
        raise exception '% must be an image uploaded to this workspace.', v_label using errcode = '22023', detail = v_key;
      end if;

    elsif v_kind = 'record' then
      -- Another record of this workspace, of the field's recordType (a target's period)
      if jsonb_typeof(v_value) <> 'string' or (v_value #>> '{}') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
         or not exists (select 1 from template_records r
                        where r.id = (v_value #>> '{}')::uuid and r.project_id = p_record.project_id
                          and r.record_type = v_field ->> 'recordType') then
        raise exception 'Pick a % from the list.', lower(v_label) using errcode = '23514', detail = v_key;
      end if;

    elsif v_kind = 'businessUnit' then
      -- One of the organization's team spaces, or a unit record of this workspace
      if jsonb_typeof(v_value) <> 'string' or (v_value #>> '{}') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
         or not (exists (select 1 from team_spaces t
                         where t.id = (v_value #>> '{}')::uuid and t.organization_id = p_record.organization_id)
                 or exists (select 1 from template_records r
                            where r.id = (v_value #>> '{}')::uuid and r.project_id = p_record.project_id
                              and r.record_type = v_field ->> 'unitType')) then
        raise exception 'Pick a % from the list.', lower(v_label) using errcode = '23514', detail = v_key;
      end if;

    elsif v_kind = 'steps' then
      -- Ordered test steps: [{ "action", "data", "expected" }], at most maxItems
      if jsonb_typeof(v_value) <> 'array' then
        raise exception '% must be a list of steps.', v_label using errcode = '22023', detail = v_key;
      end if;
      if jsonb_array_length(v_value) > coalesce((v_field ->> 'maxItems')::integer, 30) then
        raise exception '% can have at most % steps.', v_label, coalesce(v_field ->> 'maxItems', '30') using errcode = '22023', detail = v_key;
      end if;
      for v_index in 0 .. jsonb_array_length(v_value) - 1 loop
        v_step := v_value -> v_index;
        if jsonb_typeof(v_step) <> 'object'
           or exists (select 1 from jsonb_object_keys(v_step) k where k not in ('action', 'data', 'expected'))
           or (v_step ? 'action' and jsonb_typeof(v_step -> 'action') <> 'string')
           or (v_step ? 'expected' and jsonb_typeof(v_step -> 'expected') <> 'string')
           or (v_step ? 'data' and jsonb_typeof(v_step -> 'data') <> 'string') then
          raise exception 'Step % isn''t a valid step.', v_index + 1 using errcode = '22023', detail = v_key;
        end if;
        if char_length(btrim(coalesce(v_step ->> 'action', ''))) not between 1 and 500 then
          raise exception 'Step % needs an action (at most 500 characters).', v_index + 1 using errcode = '23514', detail = v_key;
        end if;
        if char_length(btrim(coalesce(v_step ->> 'expected', ''))) not between 1 and 500 then
          raise exception 'Step % needs an expected result (at most 500 characters).', v_index + 1 using errcode = '23514', detail = v_key;
        end if;
        if char_length(coalesce(v_step ->> 'data', '')) > 300 then
          raise exception 'Step %''s test data can be at most 300 characters.', v_index + 1 using errcode = '22023', detail = v_key;
        end if;
      end loop;

    elsif v_kind = 'boolean' then
      if jsonb_typeof(v_value) <> 'boolean' then
        raise exception '% must be yes or no.', v_label using errcode = '22023', detail = v_key;
      end if;

    else
      raise exception 'The template has a field of unknown type "%".', v_kind using errcode = '22023';
    end if;
  end loop;

  -- Rules across fields (the definition's "rules"; templateEngine.js has the same)
  for v_rule in select r from jsonb_array_elements(coalesce(v_type -> 'rules', '[]'::jsonb)) r loop
    if v_rule ->> 'type' = 'dateOrder' then
      if (v_values ->> (v_rule ->> 'start')) is not null and (v_values ->> (v_rule ->> 'end')) is not null
         and (v_values ->> (v_rule ->> 'end')) < (v_values ->> (v_rule ->> 'start')) then
        raise exception '%', v_rule ->> 'message' using errcode = '23514', detail = v_rule ->> 'end';
      end if;
    elsif v_rule ->> 'type' = 'requiredWhen' then
      v_when := v_values ->> (v_rule ->> 'whenField');
      if v_when is not null and (v_rule -> 'in') ? v_when
         and nullif(btrim(coalesce(v_values ->> (v_rule ->> 'field'), '')), '') is null then
        raise exception '%', v_rule ->> 'message' using errcode = '23514', detail = v_rule ->> 'field';
      end if;
    elsif v_rule ->> 'type' = 'numberOrder' then
      -- low below high, an empty one counting as its default (At Risk below On Track)
      v_low := coalesce((v_values ->> (v_rule ->> 'low'))::numeric, (v_rule ->> 'lowDefault')::numeric);
      v_high := coalesce((v_values ->> (v_rule ->> 'high'))::numeric, (v_rule ->> 'highDefault')::numeric);
      if v_low is not null and v_high is not null and v_low >= v_high then
        raise exception '%', v_rule ->> 'message' using errcode = '23514', detail = v_rule ->> 'low';
      end if;

    elsif v_rule ->> 'type' in ('managerOnlyValues', 'reviewOnEdit') then
      -- Who may set the value, and changes that send a record back for
      -- review, are template_records_type_rules()'s
      null;

    elsif v_rule ->> 'type' in ('countLimit', 'noOverlap', 'uniquePerParent') then
      -- Rules that look at the workspace's other records:
      -- template_record_check_others(), after this loop (and on restore)
      null;

    elsif v_rule ->> 'type' = 'linkedMatches' then
      -- The linked record's linkedField equals the parent's parentField
      -- (a target's period is of the KPI's reporting frequency)
      if (v_values ->> (v_rule ->> 'field')) is not null and v_parent.id is not null then
        select * into v_linked from template_records where id = (v_values ->> (v_rule ->> 'field'))::uuid;
        select t into v_linked_type from jsonb_array_elements(p_definition -> 'recordTypes') t where t ->> 'key' = v_linked.record_type;
        if (template_record_value(v_linked_type, v_linked, v_rule ->> 'linkedField') #>> '{}')
           is distinct from (template_record_value(v_parent_type, v_parent, v_rule ->> 'parentField') #>> '{}') then
          raise exception '%', v_rule ->> 'message' using errcode = '23514', detail = v_rule ->> 'field';
        end if;
      end if;

    else
      raise exception 'The template has a rule of unknown type "%".', v_rule ->> 'type' using errcode = '22023';
    end if;
  end loop;

  perform template_record_check_others(v_type, p_record);
end;
$$;

revoke execute on function public.template_record_check(jsonb, public.template_records) from public, anon, authenticated;

-- ─── 3. Values only a manager sets ──────────────────────────────────────────
create or replace function public.template_records_type_rules()
returns trigger
language plpgsql
security definer
set search_path to public, pg_temp
as $$
declare
  v_definition jsonb := workspace_definition(new.project_id);
  v_type jsonb;
  v_parent_type jsonb;
  v_parent template_records;
  v_rule jsonb;
  v_new_value text;
begin
  select t into v_type from jsonb_array_elements(v_definition -> 'recordTypes') t where t ->> 'key' = new.record_type;

  -- Some values are only a workspace manager's to set (approving a test case,
  -- marking it obsolete): on a new record, or when the value changes
  for v_rule in select r from jsonb_array_elements(coalesce(v_type -> 'rules', '[]'::jsonb)) r
                where r ->> 'type' = 'managerOnlyValues' loop
    v_new_value := template_record_value(v_type, new, v_rule ->> 'field') #>> '{}';
    if v_new_value is not null and (v_rule -> 'values') ? v_new_value
       and (tg_op = 'INSERT' or v_new_value is distinct from (template_record_value(v_type, old, v_rule ->> 'field') #>> '{}'))
       and not (can_manage_project(new.project_id) or extra_department_has_permission(new.project_id, 'project.manage')) then
      raise exception '%', v_rule ->> 'message' using errcode = '42501', detail = v_rule ->> 'field';
    end if;
  end loop;

  -- A reviewed record whose content is changed by someone who isn't a manager
  -- goes back for review (an approved test case returns to Ready for review).
  -- Content is the title, fields, parent and date: assigning someone,
  -- archiving and restoring don't count, nor does a change of status itself.
  if tg_op = 'UPDATE' and v_type ->> 'statusField' is not null
     and old.status is not distinct from new.status
     and (new.title is distinct from old.title or new.fields is distinct from old.fields
          or new.parent_record_id is distinct from old.parent_record_id or new.occurred_at is distinct from old.occurred_at)
     and not (can_manage_project(new.project_id) or extra_department_has_permission(new.project_id, 'project.manage')) then
    for v_rule in select r from jsonb_array_elements(coalesce(v_type -> 'rules', '[]'::jsonb)) r
                  where r ->> 'type' = 'reviewOnEdit' and r ->> 'field' = v_type ->> 'statusField' loop
      if (v_rule -> 'from') ? old.status then
        new.status := v_rule ->> 'to';
      end if;
    end loop;
  end if;

  if tg_op = 'UPDATE' then
    if coalesce((v_type ->> 'appendOnly')::boolean, false) then
      raise exception '% can''t be changed or archived. Record a new one instead.', v_type ->> 'plural' using errcode = '42501';
    end if;
    -- A restored record must still fit beside the others (a 5th pin, an
    -- overlapping period, a second target for the period are refused)
    if old.archived_at is not null and new.archived_at is null then
      perform template_record_check_others(v_type, new);
    end if;
    return new;
  end if;

  if new.parent_record_id is not null then
    select * into v_parent from template_records where id = new.parent_record_id;
    select t into v_parent_type from jsonb_array_elements(v_definition -> 'recordTypes') t where t ->> 'key' = v_parent.record_type;
  end if;
  if coalesce((v_type ->> 'appendOnly')::boolean, false) and v_parent.archived_at is not null then
    raise exception 'This % is archived. Restore it first.', v_parent_type ->> 'label' using errcode = '42501';
  end if;
  if v_type ->> 'addedBy' = 'parentOwnerOrManager'
     and auth.uid() is distinct from v_parent.owner_id
     and not (can_manage_project(new.project_id) or extra_department_has_permission(new.project_id, 'project.manage')) then
    raise exception 'Only the %''s owner or a workspace manager can add %.', v_parent_type ->> 'label', lower(v_type ->> 'plural')
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke execute on function public.template_records_type_rules() from public, anon, authenticated;

-- ─── 4. Padded record numbers ───────────────────────────────────────────────
create or replace function public.template_records_before_insert()
returns trigger
language plpgsql
security definer
set search_path to public, pg_temp
as $$
declare
  v_definition jsonb := workspace_definition(new.project_id);
  v_prefix text;
  v_number integer;
  v_digits integer;
begin
  if v_definition is null then
    raise exception 'This project isn''t a template workspace.' using errcode = '22023';
  end if;
  select team_space_org(ps.team_space_id) into new.organization_id from project_spaces ps where ps.id = new.project_id;
  new.fields := coalesce(new.fields, '{}'::jsonb);
  new.version := 1;
  new.archived_at := null;
  new.archived_by := null;
  new.created_by := auth.uid();
  new.updated_by := auth.uid();
  new.created_at := now();
  new.updated_at := now();
  new.record_key := 'pending';

  perform template_record_check(v_definition, new);

  select coalesce(t ->> 'keyPrefix', upper(left(new.record_type, 3))), (t ->> 'keyDigits')::integer into v_prefix, v_digits
  from jsonb_array_elements(v_definition -> 'recordTypes') t where t ->> 'key' = new.record_type;
  insert into template_record_counters (project_id, record_type, last_number)
  values (new.project_id, new.record_type, 1)
  on conflict (project_id, record_type) do update set last_number = template_record_counters.last_number + 1
  returning last_number into v_number;
  new.record_key := v_prefix || '-' || case
    when v_digits is null then v_number::text
    else lpad(v_number::text, greatest(v_digits, char_length(v_number::text)), '0')
  end;
  return new;
end;
$$;

-- ─── 5. A record's files in its history ─────────────────────────────────────
-- One activity_log row per change (entity template_record, so the record's
-- History reads it): file_added, file_removed, file_renamed (old_name and
-- name) and file_moved (folder: the folder's name, null when moved out of
-- one). A rename and a move in one update give two rows. Skipped when the
-- record, its workspace or its organization is itself being deleted (a
-- cascade).
create or replace function public.project_files_log_record_activity()
returns trigger
language plpgsql
security definer
set search_path to public, pg_temp
as $$
declare
  v_file_id uuid := case when tg_op = 'DELETE' then old.id else new.id end;
  v_record_id uuid := case when tg_op = 'DELETE' then old.record_id else new.record_id end;
  v_name text := case when tg_op = 'DELETE' then old.name else new.name end;
  v_record template_records;
  v_base jsonb;
begin
  if v_record_id is null then
    return null;
  end if;
  select * into v_record from template_records where id = v_record_id;
  if not found
     or not exists (select 1 from project_spaces where id = v_record.project_id)
     or not exists (select 1 from organizations where id = v_record.organization_id) then
    return null;
  end if;
  v_base := jsonb_build_object('project_id', v_record.project_id, 'record_id', v_record.id, 'record_key', v_record.record_key,
                               'title', v_record.title, 'file_id', v_file_id, 'name', v_name);

  if tg_op in ('INSERT', 'DELETE') then
    insert into activity_log (entity_type, entity_id, actor_id, action, new_state, organization_id)
    values ('template_record', v_record.id, auth.uid(), case when tg_op = 'DELETE' then 'file_removed' else 'file_added' end,
            v_base, v_record.organization_id);
    return null;
  end if;

  if new.name is distinct from old.name then
    insert into activity_log (entity_type, entity_id, actor_id, action, new_state, organization_id)
    values ('template_record', v_record.id, auth.uid(), 'file_renamed',
            v_base || jsonb_build_object('old_name', old.name), v_record.organization_id);
  end if;
  if new.folder_id is distinct from old.folder_id then
    insert into activity_log (entity_type, entity_id, actor_id, action, new_state, organization_id)
    values ('template_record', v_record.id, auth.uid(), 'file_moved',
            v_base || jsonb_build_object('folder', (select f.name from record_file_folders f where f.id = new.folder_id)),
            v_record.organization_id);
  end if;
  return null;
end;
$$;

revoke execute on function public.project_files_log_record_activity() from public, anon, authenticated;

drop trigger if exists project_files_log_record_activity on public.project_files;
create trigger project_files_log_record_activity
  after insert or delete or update of name, folder_id on public.project_files
  for each row execute function public.project_files_log_record_activity();
