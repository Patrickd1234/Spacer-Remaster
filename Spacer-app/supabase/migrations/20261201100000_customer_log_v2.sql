-- Department templates, milestone T2: Marketing Customer Log as designed
-- (docs/TEMPLATES.md). Rollback: supabase/rollback/20261201100000_customer_log_v2_rollback.sql
--
--   1. Version 2 of the Customer Log definition: phone, lead source and first
--      contact date are required as the design marks them (the user's decision
--      of 1 Dec 2026), plus the page layout and follow-up settings. Workspaces
--      still on version 1 with no records yet move to version 2; any with
--      records keep version 1.
--   2. tasks.remind_at (an in-app reminder for the assignee; no email, the
--      user's decision of 1 Dec 2026) and tasks.completion_note.
--   3. create_record_with_follow_up(): a record and, optionally, its follow-up
--      task in one transaction (Add Customer with a next follow-up date, Log
--      Interaction with "Follow-up required").

-- ─── 1. Version 2 ───────────────────────────────────────────────────────────
-- The definition below is src/templates/definitions/marketing.customer_log.v2.json,
-- copied verbatim (src/templates/templateEngine.test.js fails if they differ).
insert into public.template_versions (template_id, version, definition)
select id, 2, $definition$
{
  "key": "marketing.customer_log",
  "version": 2,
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
      "duplicateCheck": {
        "field": "email",
        "mode": "warn"
      },
      "searchFields": [
        "full_name",
        "email",
        "company"
      ],
      "listFields": [
        "full_name",
        "company",
        "customer_type",
        "status",
        "assigned_to"
      ],
      "filterFields": [
        "customer_type",
        "status",
        "assigned_to",
        "priority"
      ],
      "fields": [
        {
          "key": "full_name",
          "label": "Full name",
          "type": "text",
          "required": true,
          "maxLength": 120,
          "section": "info"
        },
        {
          "key": "company",
          "label": "Company / organisation",
          "type": "text",
          "maxLength": 120,
          "section": "info"
        },
        {
          "key": "job_title",
          "label": "Job title",
          "type": "text",
          "maxLength": 120,
          "section": "info"
        },
        {
          "key": "email",
          "label": "Email address",
          "type": "email",
          "required": true,
          "section": "info"
        },
        {
          "key": "phone",
          "label": "Phone number",
          "type": "phone",
          "section": "info",
          "required": true
        },
        {
          "key": "customer_type",
          "label": "Customer type",
          "type": "choice",
          "required": true,
          "section": "info",
          "options": [
            {
              "value": "lead",
              "label": "Lead",
              "tone": "green"
            },
            {
              "value": "prospect",
              "label": "Prospect",
              "tone": "blue"
            },
            {
              "value": "existing_customer",
              "label": "Existing customer",
              "tone": "purple"
            },
            {
              "value": "potential_partner",
              "label": "Potential partner",
              "tone": "amber"
            },
            {
              "value": "other",
              "label": "Other",
              "tone": "muted"
            }
          ]
        },
        {
          "key": "lead_source",
          "label": "Lead source",
          "type": "choice",
          "section": "info",
          "options": [
            {
              "value": "website",
              "label": "Website"
            },
            {
              "value": "referral",
              "label": "Referral"
            },
            {
              "value": "social_media",
              "label": "Social media"
            },
            {
              "value": "event",
              "label": "Event"
            },
            {
              "value": "email_campaign",
              "label": "Email campaign"
            },
            {
              "value": "outreach",
              "label": "Outreach"
            },
            {
              "value": "partner",
              "label": "Partner"
            },
            {
              "value": "other",
              "label": "Other"
            }
          ],
          "required": true
        },
        {
          "key": "location",
          "label": "Location",
          "type": "text",
          "maxLength": 120,
          "section": "info"
        },
        {
          "key": "first_contact_date",
          "label": "First contact date",
          "type": "date",
          "section": "details",
          "required": true
        },
        {
          "key": "notes",
          "label": "Notes",
          "type": "longtext",
          "maxLength": 5000,
          "section": "details"
        },
        {
          "key": "tags",
          "label": "Tags",
          "type": "tags",
          "maxItems": 10,
          "section": "tags"
        },
        {
          "key": "interest",
          "label": "Interest / need",
          "type": "longtext",
          "maxLength": 1000,
          "section": "engagement"
        },
        {
          "key": "status",
          "label": "Status",
          "type": "choice",
          "required": true,
          "default": "new",
          "section": "engagement",
          "options": [
            {
              "value": "new",
              "label": "New",
              "tone": "purple"
            },
            {
              "value": "contacted",
              "label": "Contacted",
              "tone": "blue"
            },
            {
              "value": "engaged",
              "label": "Engaged",
              "tone": "green"
            },
            {
              "value": "converted",
              "label": "Converted",
              "tone": "green"
            },
            {
              "value": "inactive",
              "label": "Inactive",
              "tone": "muted"
            },
            {
              "value": "lost",
              "label": "Lost",
              "tone": "red"
            }
          ]
        },
        {
          "key": "priority",
          "label": "Priority",
          "type": "choice",
          "section": "engagement",
          "options": [
            {
              "value": "high",
              "label": "High",
              "tone": "red"
            },
            {
              "value": "medium",
              "label": "Medium",
              "tone": "amber"
            },
            {
              "value": "low",
              "label": "Low",
              "tone": "muted"
            }
          ]
        },
        {
          "key": "assigned_to",
          "label": "Assigned to",
          "type": "user",
          "section": "engagement"
        }
      ],
      "page": true,
      "sections": [
        {
          "key": "info",
          "label": "Customer Information",
          "description": "Basic details about the customer.",
          "icon": "person",
          "column": "main"
        },
        {
          "key": "engagement",
          "label": "Marketing & Engagement",
          "description": "Their interest, status and who looks after them.",
          "icon": "campaign",
          "column": "main"
        },
        {
          "key": "details",
          "label": "Quick Details",
          "description": "First contact, the next follow-up and notes.",
          "icon": "info",
          "column": "side"
        },
        {
          "key": "tags",
          "label": "Tags",
          "description": "Tags help you organise and filter customers.",
          "icon": "sell",
          "column": "side"
        }
      ],
      "newFollowUp": {
        "label": "Next follow-up date",
        "section": "details",
        "taskTitle": "Follow up with {title}"
      },
      "derivedColumns": [
        "last_interaction",
        "next_follow_up"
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
      "searchFields": [
        "subject",
        "summary"
      ],
      "listFields": [
        "subject",
        "interaction_type",
        "channel",
        "occurred_at",
        "outcome",
        "assigned_staff"
      ],
      "filterFields": [
        "interaction_type",
        "channel",
        "outcome",
        "assigned_staff"
      ],
      "fields": [
        {
          "key": "subject",
          "label": "Subject",
          "type": "text",
          "required": true,
          "maxLength": 160,
          "section": "details"
        },
        {
          "key": "interaction_type",
          "label": "Interaction type",
          "type": "choice",
          "required": true,
          "section": "details",
          "options": [
            {
              "value": "initial_contact",
              "label": "Initial contact"
            },
            {
              "value": "follow_up",
              "label": "Follow-up"
            },
            {
              "value": "product_inquiry",
              "label": "Product inquiry"
            },
            {
              "value": "complaint",
              "label": "Complaint"
            },
            {
              "value": "feedback",
              "label": "Feedback"
            },
            {
              "value": "sales_discussion",
              "label": "Sales discussion"
            },
            {
              "value": "partnership_discussion",
              "label": "Partnership discussion"
            }
          ]
        },
        {
          "key": "occurred_at",
          "label": "Date & time",
          "type": "datetime",
          "required": true,
          "section": "details"
        },
        {
          "key": "channel",
          "label": "Channel",
          "type": "choice",
          "required": true,
          "section": "details",
          "options": [
            {
              "value": "email",
              "label": "Email"
            },
            {
              "value": "phone",
              "label": "Phone"
            },
            {
              "value": "social_media",
              "label": "Social media"
            },
            {
              "value": "website",
              "label": "Website"
            },
            {
              "value": "meeting",
              "label": "Meeting"
            },
            {
              "value": "other",
              "label": "Other"
            }
          ]
        },
        {
          "key": "outcome",
          "label": "Outcome",
          "type": "choice",
          "section": "details",
          "options": [
            {
              "value": "positive",
              "label": "Positive",
              "tone": "green"
            },
            {
              "value": "neutral",
              "label": "Neutral",
              "tone": "muted"
            },
            {
              "value": "negative",
              "label": "Negative",
              "tone": "red"
            },
            {
              "value": "no_response",
              "label": "No response",
              "tone": "amber"
            }
          ]
        },
        {
          "key": "summary",
          "label": "Notes",
          "type": "longtext",
          "required": true,
          "maxLength": 5000,
          "section": "details"
        },
        {
          "key": "customer_feedback",
          "label": "Customer feedback",
          "type": "longtext",
          "maxLength": 5000,
          "section": "details"
        },
        {
          "key": "assigned_staff",
          "label": "Assigned staff",
          "type": "user",
          "required": true,
          "section": "details"
        }
      ],
      "sections": [
        {
          "key": "details",
          "label": "Interaction Details",
          "description": "The key details of the conversation.",
          "icon": "forum",
          "column": "main"
        }
      ],
      "newFollowUp": {
        "label": "Follow-up required?",
        "section": "next_steps",
        "isOptional": true,
        "taskTitlePlaceholder": "e.g. Send proposal, share pricing, schedule demo"
      }
    }
  ],
  "taskColumns": [
    {
      "name": "Created",
      "baseStatus": "todo"
    },
    {
      "name": "In Progress",
      "baseStatus": "in_progress"
    },
    {
      "name": "Followed Up",
      "baseStatus": "in_review"
    },
    {
      "name": "Completed",
      "baseStatus": "done"
    }
  ],
  "tabs": [
    {
      "key": "overview",
      "label": "Overview",
      "icon": "dashboard",
      "kind": "overview"
    },
    {
      "key": "customers",
      "label": "Customers",
      "icon": "group",
      "kind": "records",
      "recordType": "customer"
    },
    {
      "key": "interactions",
      "label": "Interactions",
      "icon": "forum",
      "kind": "records",
      "recordType": "interaction"
    },
    {
      "key": "follow_ups",
      "label": "Follow-ups",
      "icon": "event_upcoming",
      "kind": "tasks"
    },
    {
      "key": "reports",
      "label": "Reports",
      "icon": "bar_chart",
      "kind": "reports"
    }
  ],
  "preview": {
    "highlights": [
      {
        "icon": "table_view",
        "title": "Table view",
        "text": "Customers and interactions in searchable, filterable tables."
      },
      {
        "icon": "forum",
        "title": "Interaction log",
        "text": "Every call, email and meeting on the customer's timeline."
      },
      {
        "icon": "event_upcoming",
        "title": "Follow-ups",
        "text": "Follow-ups are tasks: on the board, in My Space and the Calendar."
      },
      {
        "icon": "history",
        "title": "History",
        "text": "Who changed what and when, on every record."
      }
    ],
    "howTo": [
      "Use the template and pick the department and the people who work with customers.",
      "Add customers, then log each call, email or meeting on the customer's page.",
      "Create follow-ups with a due date and an owner; they appear on the Follow-ups board.",
      "Move customers through the statuses as the relationship develops."
    ],
    "sample": {
      "recordType": "customer",
      "rows": [
        {
          "full_name": "Ada Example",
          "company": "Example Ltd",
          "customer_type": "lead",
          "status": "new",
          "priority": "high"
        },
        {
          "full_name": "Ben Sample",
          "company": "Sample & Co",
          "customer_type": "prospect",
          "status": "engaged",
          "priority": "medium"
        },
        {
          "full_name": "Cara Demo",
          "company": "Demo Media",
          "customer_type": "existing_customer",
          "status": "converted",
          "priority": "low"
        }
      ]
    }
  },
  "followUps": {
    "recordType": "customer",
    "label": "Follow-up",
    "plural": "Follow-ups"
  }
}
$definition$::jsonb
from public.templates where key = 'marketing.customer_log'
on conflict (template_id, version) do nothing;

update public.templates set current_version = 2 where key = 'marketing.customer_log';

-- A workspace's template never changes once it has records; an empty one
-- made before this migration takes the new version (the guard trigger, which
-- refuses any change from the app, is switched off for this one update)
alter table public.project_spaces disable trigger project_spaces_template_guard;
update public.project_spaces ps set template_version = 2
from public.templates t
where t.key = 'marketing.customer_log' and ps.template_id = t.id and ps.template_version = 1
  and not exists (select 1 from public.template_records r where r.project_id = ps.id);
alter table public.project_spaces enable trigger project_spaces_template_guard;

-- ─── 2. Reminders and completion notes on tasks ─────────────────────────────
alter table public.tasks add column if not exists remind_at timestamptz;
alter table public.tasks add column if not exists completion_note text;
alter table public.tasks drop constraint if exists tasks_remind_at_sane;
alter table public.tasks
  add constraint tasks_remind_at_sane check (remind_at is null or (remind_at at time zone 'UTC')::date between date '2000-01-01' and date '2099-12-31');
alter table public.tasks drop constraint if exists tasks_completion_note_length;
alter table public.tasks
  add constraint tasks_completion_note_length check (completion_note is null or char_length(completion_note) <= 1000);

-- ─── 3. A record and its follow-up together ─────────────────────────────────
-- p_record: { title, status, owner_id, parent_record_id, occurred_at, fields }
-- p_follow_up: null, or { title, due_date, assignee_id, priority }. The task
-- links to the record of the definition's followUps.recordType: the new
-- record itself (a customer) or its parent (an interaction's customer).
-- Security invoker: the record and the task pass the same row rules and
-- checks as when the app writes them directly.
create or replace function public.create_record_with_follow_up(
  p_project_id uuid, p_record_type text, p_record jsonb, p_follow_up jsonb default null
)
returns jsonb
language plpgsql
set search_path to public, pg_temp
as $$
declare
  v_definition jsonb := workspace_definition(p_project_id);
  v_follow_type text;
  v_record template_records;
  v_task tasks;
  v_link uuid;
  v_title text;
  v_due date;
  v_column uuid;
  v_priority text := coalesce(nullif(p_follow_up ->> 'priority', ''), 'medium');
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if v_definition is null or not can_edit_project(p_project_id) then
    raise exception 'You can''t add records to this workspace.' using errcode = '42501';
  end if;

  insert into template_records (project_id, record_type, title, status, owner_id, parent_record_id, occurred_at, fields)
  values (
    p_project_id, p_record_type,
    coalesce(p_record ->> 'title', ''),
    nullif(p_record ->> 'status', ''),
    nullif(p_record ->> 'owner_id', '')::uuid,
    nullif(p_record ->> 'parent_record_id', '')::uuid,
    nullif(p_record ->> 'occurred_at', '')::timestamptz,
    coalesce(p_record -> 'fields', '{}'::jsonb)
  )
  returning * into v_record;

  if p_follow_up is null or jsonb_typeof(p_follow_up) = 'null' then
    return jsonb_build_object('record', to_jsonb(v_record), 'task', null);
  end if;

  v_follow_type := v_definition -> 'followUps' ->> 'recordType';
  if v_follow_type is null then
    raise exception 'This template has no follow-ups.' using errcode = '22023';
  end if;
  v_link := case
    when v_record.record_type = v_follow_type then v_record.id
    when v_record.parent_record_id is not null
         and (select r.record_type from template_records r where r.id = v_record.parent_record_id) = v_follow_type
      then v_record.parent_record_id
  end;
  if v_link is null then
    raise exception 'A follow-up can''t be linked to this record.' using errcode = '22023';
  end if;

  v_title := btrim(coalesce(p_follow_up ->> 'title', ''));
  if v_title = '' then
    raise exception 'Please name the follow-up.' using errcode = '23502', detail = 'follow_up_title';
  end if;
  if char_length(v_title) > 200 then
    raise exception 'The follow-up''s name can be at most 200 characters.' using errcode = '22023', detail = 'follow_up_title';
  end if;
  begin
    v_due := nullif(p_follow_up ->> 'due_date', '')::date;
  exception when others then
    v_due := null;
  end;
  if v_due is null or v_due not between date '2000-01-01' and date '2099-12-31' then
    raise exception 'Pick the follow-up date (between 2000 and 2099).' using errcode = '22023', detail = 'follow_up_date';
  end if;
  if v_priority not in ('low', 'medium', 'high', 'urgent') then
    raise exception 'Pick a priority for the follow-up.' using errcode = '22023';
  end if;

  -- The board's first "to do" column, when the workspace has its own columns
  select c.id into v_column from project_columns c
  where c.project_id = p_project_id and c.base_status = 'todo'
  order by c.position limit 1;

  insert into tasks (title, project_id, organization_id, created_by, status, column_id, priority, assignee_id, due_date, record_id)
  values (
    v_title, p_project_id, v_record.organization_id, auth.uid(), 'todo', v_column, v_priority,
    nullif(p_follow_up ->> 'assignee_id', '')::uuid, v_due, v_link
  )
  returning * into v_task;

  return jsonb_build_object('record', to_jsonb(v_record), 'task', to_jsonb(v_task));
end;
$$;

revoke execute on function public.create_record_with_follow_up(uuid, text, jsonb, jsonb) from public, anon;
grant execute on function public.create_record_with_follow_up(uuid, text, jsonb, jsonb) to authenticated;
