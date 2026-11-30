-- Department templates, milestone T1 (docs/TEMPLATES.md).
-- Rollback: supabase/rollback/20261201090000_templates_foundation_rollback.sql
--
-- A template is a versioned definition (record types, fields, choices, tabs,
-- board columns). "Use template" creates a project that remembers its
-- template and version (a workspace); the records made in it live in
-- template_records, checked against that version's definition. Follow-ups and
-- other work items are ordinary tasks linked to a record (tasks.record_id).
--
-- Additive: nothing existing changes. Ordinary projects have no template and
-- behave exactly as before.
--
--   1. templates, template_versions (versions can't be changed or deleted)
--   2. the Marketing Customer Log definition, and the eight planned templates
--   3. project_spaces.template_id / template_version (set once, by
--      create_project_from_template(); can't change afterwards)
--   4. template_records: one row per record; checked against the definition;
--      saves must name the version they were based on; archive instead of
--      delete; every change logged to activity_log
--   5. tasks.record_id
--   6. create_project_from_template()

-- ─── 1. Templates and their versions ────────────────────────────────────────
create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z]+\.[a-z_]+$'),
  team text not null check (team in ('marketing', 'bi', 'qa')),
  name text not null check (char_length(name) between 1 and 80),
  summary text not null default '' check (char_length(summary) <= 300),
  icon text not null default 'description',
  state text not null default 'planned' check (state in ('available', 'planned')),
  current_version integer,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  check (state = 'planned' or current_version is not null)
);

create table if not exists public.template_versions (
  template_id uuid not null references public.templates(id),
  version integer not null check (version >= 1),
  definition jsonb not null check (jsonb_typeof(definition) = 'object'),
  created_at timestamptz not null default now(),
  primary key (template_id, version)
);

-- A workspace's definition never shifts under it: a new version is a new row
create or replace function public.template_versions_immutable()
returns trigger language plpgsql set search_path to public, pg_temp
as $$
begin
  raise exception 'A template version can''t be changed or deleted; add a new version instead.' using errcode = '42501';
end;
$$;

drop trigger if exists template_versions_immutable on public.template_versions;
create trigger template_versions_immutable
  before update or delete on public.template_versions
  for each row execute function public.template_versions_immutable();

alter table public.templates enable row level security;
alter table public.template_versions enable row level security;
revoke all on public.templates, public.template_versions from anon, authenticated;
grant select on public.templates, public.template_versions to authenticated;

drop policy if exists templates_select on public.templates;
create policy templates_select on public.templates for select to authenticated using (true);
drop policy if exists template_versions_select on public.template_versions;
create policy template_versions_select on public.template_versions for select to authenticated using (true);

-- ─── 2. The catalogue ───────────────────────────────────────────────────────
-- The definition below is src/templates/definitions/marketing.customer_log.v1.json,
-- copied verbatim (src/templates/templateEngine.test.js fails if they differ).
insert into public.templates (key, team, name, summary, icon, state, current_version, sort_order) values
  ('marketing.customer_log', 'marketing', 'Marketing Customer Log', 'Manage customers, interactions and follow-ups in one place.', 'groups', 'available', 1, 10),
  ('marketing.campaign_planner', 'marketing', 'Campaign Planner', 'Plan, run and measure campaigns: activities, budget, performance and files.', 'campaign', 'planned', null, 20),
  ('bi.business_performance', 'bi', 'Business Performance Dashboard', 'Track KPIs against targets across departments and reporting periods.', 'monitoring', 'planned', null, 30),
  ('bi.executive_reporting', 'bi', 'Executive Reporting', 'Write, review, approve and distribute executive reports.', 'summarize', 'planned', null, 40),
  ('qa.task_tracker', 'qa', 'Project Task Tracker', 'Assign and track QA work, owners, deadlines and blockers.', 'checklist', 'planned', null, 50),
  ('qa.test_plan', 'qa', 'QA Test Plan', 'Testing scope, approach, environments, schedule and entry/exit criteria.', 'fact_check', 'planned', null, 60),
  ('qa.test_cases', 'qa', 'Test Case Template', 'Repeatable test scenarios with steps, data and expected results.', 'rule', 'planned', null, 70),
  ('qa.test_execution', 'qa', 'Test Execution Tracker', 'Record test runs, results, evidence and defects.', 'play_circle', 'planned', null, 80),
  ('qa.release_readiness', 'qa', 'Release Readiness Checklist', 'Check quality, defects and approvals before a release.', 'rocket_launch', 'planned', null, 90)
on conflict (key) do nothing;

insert into public.template_versions (template_id, version, definition)
select id, 1, $definition$
{
  "key": "marketing.customer_log",
  "version": 1,
  "name": "Marketing Customer Log",
  "team": "marketing",
  "icon": "groups",
  "summary": "Manage customers, interactions and follow-ups in one place.",
  "recordTypes": [
    {
      "key": "customer",
      "label": "Customer",
      "plural": "Customers",
      "keyPrefix": "CUS",
      "icon": "person",
      "titleField": "full_name",
      "statusField": "status",
      "ownerField": "assigned_to",
      "duplicateCheck": { "field": "email", "mode": "warn" },
      "searchFields": ["full_name", "email", "company"],
      "listFields": ["full_name", "company", "customer_type", "status", "assigned_to", "priority"],
      "filterFields": ["customer_type", "status", "assigned_to", "priority"],
      "fields": [
        { "key": "full_name", "label": "Full name", "type": "text", "required": true, "maxLength": 120, "section": "info" },
        { "key": "company", "label": "Company / organisation", "type": "text", "maxLength": 120, "section": "info" },
        { "key": "job_title", "label": "Job title", "type": "text", "maxLength": 120, "section": "info" },
        { "key": "email", "label": "Email address", "type": "email", "required": true, "section": "info" },
        { "key": "phone", "label": "Phone number", "type": "phone", "section": "info" },
        {
          "key": "customer_type", "label": "Customer type", "type": "choice", "required": true, "section": "info",
          "options": [
            { "value": "lead", "label": "Lead", "tone": "green" },
            { "value": "prospect", "label": "Prospect", "tone": "blue" },
            { "value": "existing_customer", "label": "Existing customer", "tone": "purple" },
            { "value": "potential_partner", "label": "Potential partner", "tone": "amber" },
            { "value": "other", "label": "Other", "tone": "muted" }
          ]
        },
        {
          "key": "lead_source", "label": "Lead source", "type": "choice", "section": "info",
          "options": [
            { "value": "website", "label": "Website" },
            { "value": "referral", "label": "Referral" },
            { "value": "social_media", "label": "Social media" },
            { "value": "event", "label": "Event" },
            { "value": "email_campaign", "label": "Email campaign" },
            { "value": "outreach", "label": "Outreach" },
            { "value": "partner", "label": "Partner" },
            { "value": "other", "label": "Other" }
          ]
        },
        { "key": "location", "label": "Location", "type": "text", "maxLength": 120, "section": "info" },
        { "key": "first_contact_date", "label": "First contact date", "type": "date", "section": "details" },
        { "key": "notes", "label": "Notes", "type": "longtext", "maxLength": 5000, "section": "details" },
        { "key": "tags", "label": "Tags", "type": "tags", "maxItems": 10, "section": "details" },
        { "key": "interest", "label": "Interest / need", "type": "longtext", "maxLength": 1000, "section": "engagement" },
        {
          "key": "status", "label": "Status", "type": "choice", "required": true, "default": "new", "section": "engagement",
          "options": [
            { "value": "new", "label": "New", "tone": "purple" },
            { "value": "contacted", "label": "Contacted", "tone": "blue" },
            { "value": "engaged", "label": "Engaged", "tone": "green" },
            { "value": "converted", "label": "Converted", "tone": "green" },
            { "value": "inactive", "label": "Inactive", "tone": "muted" },
            { "value": "lost", "label": "Lost", "tone": "red" }
          ]
        },
        {
          "key": "priority", "label": "Priority", "type": "choice", "section": "engagement",
          "options": [
            { "value": "high", "label": "High", "tone": "red" },
            { "value": "medium", "label": "Medium", "tone": "amber" },
            { "value": "low", "label": "Low", "tone": "muted" }
          ]
        },
        { "key": "assigned_to", "label": "Assigned to", "type": "user", "section": "engagement" }
      ]
    },
    {
      "key": "interaction",
      "label": "Interaction",
      "plural": "Interactions",
      "keyPrefix": "INT",
      "icon": "forum",
      "parentType": "customer",
      "titleField": "subject",
      "ownerField": "assigned_staff",
      "occurredAtField": "occurred_at",
      "searchFields": ["subject", "summary"],
      "listFields": ["subject", "interaction_type", "channel", "occurred_at", "outcome", "assigned_staff"],
      "filterFields": ["interaction_type", "channel", "outcome", "assigned_staff"],
      "fields": [
        { "key": "subject", "label": "Subject", "type": "text", "required": true, "maxLength": 160, "section": "details" },
        {
          "key": "interaction_type", "label": "Interaction type", "type": "choice", "required": true, "section": "details",
          "options": [
            { "value": "initial_contact", "label": "Initial contact" },
            { "value": "follow_up", "label": "Follow-up" },
            { "value": "product_inquiry", "label": "Product inquiry" },
            { "value": "complaint", "label": "Complaint" },
            { "value": "feedback", "label": "Feedback" },
            { "value": "sales_discussion", "label": "Sales discussion" },
            { "value": "partnership_discussion", "label": "Partnership discussion" }
          ]
        },
        { "key": "occurred_at", "label": "Date & time", "type": "datetime", "required": true, "section": "details" },
        {
          "key": "channel", "label": "Channel", "type": "choice", "required": true, "section": "details",
          "options": [
            { "value": "email", "label": "Email" },
            { "value": "phone", "label": "Phone" },
            { "value": "social_media", "label": "Social media" },
            { "value": "website", "label": "Website" },
            { "value": "meeting", "label": "Meeting" },
            { "value": "other", "label": "Other" }
          ]
        },
        {
          "key": "outcome", "label": "Outcome", "type": "choice", "section": "details",
          "options": [
            { "value": "positive", "label": "Positive", "tone": "green" },
            { "value": "neutral", "label": "Neutral", "tone": "muted" },
            { "value": "negative", "label": "Negative", "tone": "red" },
            { "value": "no_response", "label": "No response", "tone": "amber" }
          ]
        },
        { "key": "summary", "label": "Notes", "type": "longtext", "required": true, "maxLength": 5000, "section": "details" },
        { "key": "customer_feedback", "label": "Customer feedback", "type": "longtext", "maxLength": 5000, "section": "details" },
        { "key": "assigned_staff", "label": "Assigned staff", "type": "user", "required": true, "section": "details" }
      ]
    }
  ],
  "taskColumns": [
    { "name": "Created", "baseStatus": "todo" },
    { "name": "In Progress", "baseStatus": "in_progress" },
    { "name": "Followed Up", "baseStatus": "in_review" },
    { "name": "Completed", "baseStatus": "done" }
  ],
  "tabs": [
    { "key": "overview", "label": "Overview", "icon": "dashboard", "kind": "overview" },
    { "key": "customers", "label": "Customers", "icon": "group", "kind": "records", "recordType": "customer" },
    { "key": "interactions", "label": "Interactions", "icon": "forum", "kind": "records", "recordType": "interaction" },
    { "key": "follow_ups", "label": "Follow-ups", "icon": "event_upcoming", "kind": "tasks" },
    { "key": "reports", "label": "Reports", "icon": "bar_chart", "kind": "reports" }
  ],
  "preview": {
    "highlights": [
      { "icon": "table_view", "title": "Table view", "text": "Customers and interactions in searchable, filterable tables." },
      { "icon": "forum", "title": "Interaction log", "text": "Every call, email and meeting on the customer's timeline." },
      { "icon": "event_upcoming", "title": "Follow-ups", "text": "Follow-ups are tasks: on the board, in My Space and the Calendar." },
      { "icon": "history", "title": "History", "text": "Who changed what and when, on every record." }
    ],
    "howTo": [
      "Use the template and pick the department and the people who work with customers.",
      "Add customers, or log an interaction against one.",
      "Create follow-ups with a due date and an owner; they appear on the Follow-ups board.",
      "Move customers through the statuses as the relationship develops."
    ],
    "sample": {
      "recordType": "customer",
      "rows": [
        { "full_name": "Ada Example", "company": "Example Ltd", "customer_type": "lead", "status": "new", "priority": "high" },
        { "full_name": "Ben Sample", "company": "Sample & Co", "customer_type": "prospect", "status": "engaged", "priority": "medium" },
        { "full_name": "Cara Demo", "company": "Demo Media", "customer_type": "existing_customer", "status": "converted", "priority": "low" }
      ]
    }
  }
}
$definition$::jsonb
from public.templates where key = 'marketing.customer_log'
on conflict (template_id, version) do nothing;

alter table public.templates drop constraint if exists templates_current_version_fkey;
alter table public.templates
  add constraint templates_current_version_fkey
  foreign key (id, current_version) references public.template_versions(template_id, version);

-- ─── 3. A workspace remembers its template ──────────────────────────────────
alter table public.project_spaces add column if not exists template_id uuid references public.templates(id);
alter table public.project_spaces add column if not exists template_version integer;
alter table public.project_spaces drop constraint if exists project_spaces_template_version_fkey;
alter table public.project_spaces
  add constraint project_spaces_template_version_fkey
  foreign key (template_id, template_version) references public.template_versions(template_id, version);
alter table public.project_spaces drop constraint if exists project_spaces_template_pair;
alter table public.project_spaces
  add constraint project_spaces_template_pair check ((template_id is null) = (template_version is null));

-- Set only while create_project_from_template() runs (it names the template in
-- a setting local to the transaction); never changed afterwards
create or replace function public.project_spaces_template_guard()
returns trigger language plpgsql set search_path to public, pg_temp
as $$
declare
  v_key text := nullif(current_setting('spacer.template_key', true), '');
  v_template templates;
begin
  if tg_op = 'INSERT' then
    new.template_id := null;
    new.template_version := null;
    if v_key is not null then
      select * into v_template from templates where key = v_key and state = 'available';
      if not found then
        raise exception 'That template isn''t available.' using errcode = '22023';
      end if;
      new.template_id := v_template.id;
      new.template_version := v_template.current_version;
    end if;
  elsif new.template_id is distinct from old.template_id or new.template_version is distinct from old.template_version then
    raise exception 'A workspace''s template can''t be changed.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists project_spaces_template_guard on public.project_spaces;
create trigger project_spaces_template_guard
  before insert or update of template_id, template_version on public.project_spaces
  for each row execute function public.project_spaces_template_guard();

-- ─── 4. Records ─────────────────────────────────────────────────────────────
create table if not exists public.template_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid not null references public.project_spaces(id) on delete cascade,
  record_type text not null check (record_type ~ '^[a-z_]{1,40}$'),
  record_key text not null,
  title text not null check (char_length(btrim(title)) between 1 and 500),
  status text,
  owner_id uuid references public.users(id) on delete set null,
  parent_record_id uuid references public.template_records(id) on delete cascade,
  occurred_at timestamptz,
  fields jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  archived_at timestamptz,
  archived_by uuid references public.users(id) on delete set null,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_by uuid references public.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (project_id, record_key)
);

create index if not exists template_records_project_type_idx
  on public.template_records (project_id, record_type, created_at desc);
create index if not exists template_records_parent_idx
  on public.template_records (parent_record_id) where parent_record_id is not null;

-- Numbers each workspace's records per type: CUS-1, CUS-2, INT-1...
create table if not exists public.template_record_counters (
  project_id uuid not null references public.project_spaces(id) on delete cascade,
  record_type text not null,
  last_number integer not null,
  primary key (project_id, record_type)
);
alter table public.template_record_counters enable row level security;
revoke all on public.template_record_counters from anon, authenticated;

-- Refuses a record its workspace's definition doesn't allow. The same rules
-- give the app's messages beside each field (src/templates/templateEngine.js).
-- detail carries the field's key so the app can show the message beside it.
create or replace function public.template_record_check(p_definition jsonb, p_record public.template_records)
returns void
language plpgsql
stable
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

    elsif v_kind = 'boolean' then
      if jsonb_typeof(v_value) <> 'boolean' then
        raise exception '% must be yes or no.', v_label using errcode = '22023', detail = v_key;
      end if;

    else
      raise exception 'The template has a field of unknown type "%".', v_kind using errcode = '22023';
    end if;
  end loop;
end;
$$;

revoke execute on function public.template_record_check(jsonb, public.template_records) from public, anon, authenticated;

-- The definition a workspace was made from
create or replace function public.workspace_definition(p_project_id uuid)
returns jsonb
language sql
stable
security definer
set search_path to public, pg_temp
as $$
  select v.definition
  from project_spaces ps
  join template_versions v on v.template_id = ps.template_id and v.version = ps.template_version
  where ps.id = p_project_id;
$$;

revoke execute on function public.workspace_definition(uuid) from public, anon, authenticated;

-- New record: the workspace sets its organization; numbering, authorship and
-- timestamps are the database's, whatever the app sent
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

  select coalesce(t ->> 'keyPrefix', upper(left(new.record_type, 3))) into v_prefix
  from jsonb_array_elements(v_definition -> 'recordTypes') t where t ->> 'key' = new.record_type;
  insert into template_record_counters (project_id, record_type, last_number)
  values (new.project_id, new.record_type, 1)
  on conflict (project_id, record_type) do update set last_number = template_record_counters.last_number + 1
  returning last_number into v_number;
  new.record_key := v_prefix || '-' || v_number;
  return new;
end;
$$;

-- A change must be based on the version the person loaded (the app saves
-- "where version = what I loaded" and sends version + 1), so two people
-- editing at once can't overwrite each other without knowing. Archiving and
-- restoring are the workspace managers', and change nothing else; an archived
-- record is read-only until restored.
create or replace function public.template_records_before_update()
returns trigger
language plpgsql
security definer
set search_path to public, pg_temp
as $$
declare
  v_bookkeeping text[] := array['archived_at', 'archived_by', 'version', 'updated_at', 'updated_by'];
begin
  if new.id <> old.id or new.project_id <> old.project_id or new.organization_id <> old.organization_id
     or new.record_type <> old.record_type or new.record_key <> old.record_key
     or new.created_by is distinct from old.created_by or new.created_at <> old.created_at then
    raise exception 'A record''s workspace, type, key and author can''t be changed.' using errcode = '42501';
  end if;
  if new.version is distinct from old.version + 1 then
    raise exception 'Someone else changed this record since you opened it. Reload to see their changes.'
      using errcode = '40001', hint = 'stale_record';
  end if;

  if (new.archived_at is null) <> (old.archived_at is null) then
    if not (can_manage_project(new.project_id) or extra_department_has_permission(new.project_id, 'project.manage')) then
      raise exception 'Only the workspace''s managers can archive or restore records.' using errcode = '42501';
    end if;
    if (to_jsonb(new) - v_bookkeeping) is distinct from (to_jsonb(old) - v_bookkeeping) then
      raise exception 'Archive or restore a record on its own, without other changes.' using errcode = '22023';
    end if;
    new.archived_at := case when new.archived_at is null then null else now() end;
    new.archived_by := case when new.archived_at is null then null else auth.uid() end;
  elsif old.archived_at is not null then
    raise exception 'This record is archived. Restore it to change it.' using errcode = '42501';
  else
    new.archived_by := old.archived_by;
    perform template_record_check(workspace_definition(new.project_id), new);
  end if;

  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;

-- Each change, with the row before and after, for the record's History
-- (activity_log rows naming a project are shown only to people who can open it)
create or replace function public.template_records_log_activity()
returns trigger
language plpgsql
security definer
set search_path to public, pg_temp
as $$
declare
  v_action text := case
    when tg_op = 'INSERT' then 'created'
    when old.archived_at is null and new.archived_at is not null then 'archived'
    when old.archived_at is not null and new.archived_at is null then 'restored'
    else 'updated' end;
begin
  insert into activity_log (entity_type, entity_id, actor_id, action, prior_state, new_state)
  values ('template_record', new.id, auth.uid(), v_action,
          case when tg_op = 'UPDATE' then to_jsonb(old) end, to_jsonb(new));
  return new;
end;
$$;

revoke execute on function public.template_records_before_insert() from public, anon, authenticated;
revoke execute on function public.template_records_before_update() from public, anon, authenticated;
revoke execute on function public.template_records_log_activity() from public, anon, authenticated;

drop trigger if exists template_records_before_insert on public.template_records;
create trigger template_records_before_insert
  before insert on public.template_records
  for each row execute function public.template_records_before_insert();

drop trigger if exists template_records_before_update on public.template_records;
create trigger template_records_before_update
  before update on public.template_records
  for each row execute function public.template_records_before_update();

drop trigger if exists template_records_log_activity on public.template_records;
create trigger template_records_log_activity
  after insert or update on public.template_records
  for each row execute function public.template_records_log_activity();

-- Who can see and change records is who can see and change the project.
-- No deleting from the app: records are archived.
alter table public.template_records enable row level security;
revoke all on public.template_records from anon, authenticated;
grant select, insert, update on public.template_records to authenticated;

drop policy if exists template_records_select on public.template_records;
create policy template_records_select on public.template_records
  for select to authenticated using (has_project_access(project_id));
drop policy if exists template_records_insert on public.template_records;
create policy template_records_insert on public.template_records
  for insert to authenticated with check (can_edit_project(project_id));
drop policy if exists template_records_update on public.template_records;
create policy template_records_update on public.template_records
  for update to authenticated using (can_edit_project(project_id)) with check (can_edit_project(project_id));

-- ─── 5. Tasks linked to a record (a customer's follow-ups) ──────────────────
alter table public.tasks add column if not exists record_id uuid references public.template_records(id) on delete set null;
create index if not exists tasks_record_id_idx on public.tasks (record_id) where record_id is not null;

create or replace function public.tasks_guard_record()
returns trigger
language plpgsql
security definer
set search_path to public, pg_temp
as $$
begin
  if new.record_id is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.record_id is not distinct from old.record_id and new.project_id is not distinct from old.project_id then
    return new;
  end if;
  if not exists (
    select 1 from template_records r
    where r.id = new.record_id and r.project_id = new.project_id and r.archived_at is null
  ) then
    raise exception 'A task can only be linked to an open record in its own workspace.' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke execute on function public.tasks_guard_record() from public, anon, authenticated;

drop trigger if exists tasks_guard_record on public.tasks;
create trigger tasks_guard_record
  before insert or update of record_id, project_id on public.tasks
  for each row execute function public.tasks_guard_record();

-- ─── 6. Use a template ──────────────────────────────────────────────────────
-- create_project() with the same arguments and rules, plus the template: the
-- project records it (project_spaces_template_guard) and gets the template's
-- board columns. One transaction: any error undoes everything.
create or replace function public.create_project_from_template(
  p_template_key text, p_name text, p_due_date date, p_project_lead uuid, p_departments jsonb, p_description text default null
)
returns jsonb
language plpgsql
set search_path to public, pg_temp
as $$
declare
  v_template templates;
  v_definition jsonb;
  v_result jsonb;
  v_project_id uuid;
  v_column jsonb;
  v_position integer := 0;
begin
  select * into v_template from templates where key = p_template_key and state = 'available';
  if not found then
    raise exception 'That template isn''t available.' using errcode = '22023';
  end if;
  select definition into v_definition from template_versions
  where template_id = v_template.id and version = v_template.current_version;

  perform set_config('spacer.template_key', p_template_key, true);
  v_result := create_project(p_name, p_due_date, p_project_lead, p_departments, p_description);
  perform set_config('spacer.template_key', '', true);

  v_project_id := (v_result -> 'project' ->> 'id')::uuid;
  for v_column in select value from jsonb_array_elements(coalesce(v_definition -> 'taskColumns', '[]'::jsonb)) loop
    insert into project_columns (project_id, name, base_status, position)
    values (v_project_id, v_column ->> 'name', v_column ->> 'baseStatus', v_position);
    v_position := v_position + 1;
  end loop;

  return v_result || jsonb_build_object('template_key', p_template_key);
end;
$$;

revoke execute on function public.create_project_from_template(text, text, date, uuid, jsonb, text) from public, anon;
grant execute on function public.create_project_from_template(text, text, date, uuid, jsonb, text) to authenticated;
