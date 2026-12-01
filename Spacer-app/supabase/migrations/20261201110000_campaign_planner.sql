-- Department templates, milestone T3a: Campaign Planner (docs/TEMPLATES.md).
-- Rollback: supabase/rollback/20261201110000_campaign_planner_rollback.sql
--
--   1. The Campaign Planner definition (version 1), now available.
--   2. template_record_check() also checks the definition's rules across
--      fields: an end date not before the start date, and a field required
--      while another has certain values (a campaign's owner once it leaves
--      Draft). Records of earlier definitions have no rules, so nothing
--      changes for them.
--      It also knows the "image" field type: a picture stored in the
--      workspace's own folder of the private project-files bucket (a
--      campaign's cover image).
--   3. tasks.template_fields: an activity's type and channel (the
--      definition's followUps.fields), checked against the definition.
-- Metric formulas (conversion rate, cost per lead, ROI, spend rate) were
-- agreed with the user on 1 Dec 2026; they're worked out in the app
-- (src/templates/campaignMetrics.js), nothing is stored.

-- ─── 1. The definition ──────────────────────────────────────────────────────
-- The definition below is src/templates/definitions/marketing.campaign_planner.v1.json,
-- copied verbatim (src/templates/campaignPlanner.test.js fails if they differ).
insert into public.template_versions (template_id, version, definition)
select id, 1, $definition$
{
  "key": "marketing.campaign_planner",
  "version": 1,
  "name": "Campaign Planner",
  "team": "marketing",
  "icon": "campaign",
  "summary": "Plan, run and measure campaigns: activities, budget, performance and files.",
  "metrics": {
    "agreed": "2026-12-01",
    "conversionRate": "conversions ÷ clicks × 100; N/A without clicks",
    "costPerLead": "spent ÷ leads; N/A without leads",
    "roi": "(revenue recorded − spent) ÷ spent × 100; N/A when nothing is spent",
    "spendRate": "spent ÷ budget × 100; N/A when the budget is 0",
    "currencies": "money is never added up across currencies"
  },
  "recordTypes": [
    {
      "key": "campaign",
      "label": "Campaign",
      "plural": "Campaigns",
      "keyPrefix": "CMP",
      "icon": "campaign",
      "page": true,
      "titleField": "name",
      "statusField": "status",
      "ownerField": "owner",
      "badgeField": "status",
      "imageField": "cover_image",
      "summaryFields": [
        "objective",
        "start_date",
        "end_date",
        "channels",
        "owner"
      ],
      "searchFields": [
        "name",
        "description"
      ],
      "listFields": [
        "name",
        "objective",
        "campaign_type",
        "channels",
        "status",
        "start_date",
        "end_date",
        "owner"
      ],
      "filterFields": [
        "campaign_type",
        "status",
        "owner"
      ],
      "rules": [
        {
          "type": "dateOrder",
          "start": "start_date",
          "end": "end_date",
          "message": "The end date can't be before the start date."
        },
        {
          "type": "requiredWhen",
          "field": "owner",
          "whenField": "status",
          "in": [
            "planned",
            "active",
            "paused",
            "completed"
          ],
          "message": "Pick an owner before the campaign moves past Draft."
        }
      ],
      "sections": [
        {
          "key": "info",
          "label": "Campaign Information",
          "description": "What the campaign is, who runs it and when.",
          "icon": "campaign",
          "column": "main"
        },
        {
          "key": "audience",
          "label": "Target Audience",
          "description": "Who the campaign is for.",
          "icon": "groups",
          "column": "main"
        },
        {
          "key": "cover",
          "label": "Campaign Cover Image",
          "description": "Optional. JPG, PNG or WebP, up to 5 MB.",
          "icon": "image",
          "column": "side"
        },
        {
          "key": "channels",
          "label": "Channels",
          "description": "Select at least one channel.",
          "icon": "hub",
          "column": "side"
        },
        {
          "key": "budget",
          "label": "Budget",
          "description": "The approved budget, in the campaign's own currency.",
          "icon": "payments",
          "column": "side"
        }
      ],
      "profileTabs": [
        {
          "kind": "overview"
        },
        {
          "kind": "workItems"
        },
        {
          "kind": "budget",
          "childType": "expense",
          "label": "Budget",
          "icon": "account_balance_wallet"
        },
        {
          "kind": "performance",
          "childType": "performance",
          "label": "Performance",
          "icon": "insights"
        },
        {
          "kind": "files",
          "label": "Files",
          "icon": "folder"
        },
        {
          "kind": "history"
        }
      ],
      "fields": [
        {
          "key": "name",
          "label": "Campaign name",
          "type": "text",
          "required": true,
          "maxLength": 120,
          "section": "info"
        },
        {
          "key": "description",
          "label": "Description",
          "type": "longtext",
          "maxLength": 500,
          "section": "info"
        },
        {
          "key": "objective",
          "label": "Campaign objective",
          "type": "choice",
          "required": true,
          "section": "info",
          "options": [
            {
              "value": "brand_awareness",
              "label": "Brand awareness"
            },
            {
              "value": "lead_generation",
              "label": "Lead generation"
            },
            {
              "value": "acquisition",
              "label": "Acquisition"
            },
            {
              "value": "retention",
              "label": "Retention"
            },
            {
              "value": "product_promotion",
              "label": "Product promotion"
            },
            {
              "value": "engagement",
              "label": "Engagement"
            },
            {
              "value": "revenue_growth",
              "label": "Revenue growth"
            },
            {
              "value": "other",
              "label": "Other"
            }
          ]
        },
        {
          "key": "campaign_type",
          "label": "Campaign type",
          "type": "choice",
          "required": true,
          "section": "info",
          "options": [
            {
              "value": "social_media",
              "label": "Social media",
              "tone": "purple"
            },
            {
              "value": "email",
              "label": "Email",
              "tone": "blue"
            },
            {
              "value": "content",
              "label": "Content",
              "tone": "blue"
            },
            {
              "value": "paid_ads",
              "label": "Paid ads",
              "tone": "amber"
            },
            {
              "value": "influencer",
              "label": "Influencer",
              "tone": "purple"
            },
            {
              "value": "event",
              "label": "Event",
              "tone": "green"
            },
            {
              "value": "other",
              "label": "Other",
              "tone": "muted"
            }
          ]
        },
        {
          "key": "owner",
          "label": "Campaign owner",
          "type": "user",
          "section": "info"
        },
        {
          "key": "start_date",
          "label": "Start date",
          "type": "date",
          "required": true,
          "section": "info"
        },
        {
          "key": "end_date",
          "label": "End date",
          "type": "date",
          "required": true,
          "section": "info"
        },
        {
          "key": "status",
          "label": "Status",
          "type": "choice",
          "required": true,
          "default": "draft",
          "section": "info",
          "options": [
            {
              "value": "draft",
              "label": "Draft",
              "tone": "muted"
            },
            {
              "value": "planned",
              "label": "Planned",
              "tone": "purple"
            },
            {
              "value": "active",
              "label": "Active",
              "tone": "green"
            },
            {
              "value": "paused",
              "label": "Paused",
              "tone": "amber"
            },
            {
              "value": "completed",
              "label": "Completed",
              "tone": "blue"
            },
            {
              "value": "cancelled",
              "label": "Cancelled",
              "tone": "red"
            }
          ]
        },
        {
          "key": "audience_name",
          "label": "Audience name",
          "type": "text",
          "maxLength": 120,
          "section": "audience"
        },
        {
          "key": "demographics",
          "label": "Demographics",
          "type": "choice",
          "section": "audience",
          "options": [
            {
              "value": "13_17",
              "label": "13–17 years"
            },
            {
              "value": "18_24",
              "label": "18–24 years"
            },
            {
              "value": "25_34",
              "label": "25–34 years"
            },
            {
              "value": "35_44",
              "label": "35–44 years"
            },
            {
              "value": "45_54",
              "label": "45–54 years"
            },
            {
              "value": "55_plus",
              "label": "55+ years"
            },
            {
              "value": "all",
              "label": "All ages"
            }
          ]
        },
        {
          "key": "audience_location",
          "label": "Location",
          "type": "text",
          "maxLength": 120,
          "section": "audience"
        },
        {
          "key": "interests",
          "label": "Interests",
          "type": "tags",
          "maxItems": 10,
          "section": "audience"
        },
        {
          "key": "audience_description",
          "label": "Audience description",
          "type": "longtext",
          "maxLength": 200,
          "section": "audience"
        },
        {
          "key": "cover_image",
          "label": "Cover image",
          "type": "image",
          "maxMegabytes": 5,
          "section": "cover"
        },
        {
          "key": "channels",
          "label": "Channels",
          "type": "multichoice",
          "required": true,
          "section": "channels",
          "options": [
            {
              "value": "instagram",
              "label": "Instagram"
            },
            {
              "value": "facebook",
              "label": "Facebook"
            },
            {
              "value": "linkedin",
              "label": "LinkedIn"
            },
            {
              "value": "x",
              "label": "X"
            },
            {
              "value": "tiktok",
              "label": "TikTok"
            },
            {
              "value": "youtube",
              "label": "YouTube"
            },
            {
              "value": "email",
              "label": "Email"
            },
            {
              "value": "website",
              "label": "Website"
            },
            {
              "value": "other",
              "label": "Other"
            }
          ]
        },
        {
          "key": "total_budget",
          "label": "Total budget",
          "type": "number",
          "required": true,
          "min": 0,
          "section": "budget"
        },
        {
          "key": "currency",
          "label": "Currency",
          "type": "choice",
          "required": true,
          "default": "NGN",
          "section": "budget",
          "options": [
            {
              "value": "NGN",
              "label": "NGN (₦)"
            },
            {
              "value": "USD",
              "label": "USD ($)"
            },
            {
              "value": "EUR",
              "label": "EUR (€)"
            },
            {
              "value": "GBP",
              "label": "GBP (£)"
            },
            {
              "value": "GHS",
              "label": "GHS (₵)"
            },
            {
              "value": "KES",
              "label": "KES (KSh)"
            },
            {
              "value": "ZAR",
              "label": "ZAR (R)"
            }
          ]
        }
      ]
    },
    {
      "key": "expense",
      "label": "Expense",
      "plural": "Expenses",
      "keyPrefix": "EXP",
      "icon": "receipt_long",
      "parentType": "campaign",
      "addInPanel": true,
      "titleField": "name",
      "searchFields": [
        "name"
      ],
      "listFields": [
        "name",
        "category",
        "amount",
        "expense_date"
      ],
      "filterFields": [
        "category"
      ],
      "fields": [
        {
          "key": "name",
          "label": "Expense",
          "type": "text",
          "required": true,
          "maxLength": 160,
          "section": "details"
        },
        {
          "key": "category",
          "label": "Category",
          "type": "choice",
          "required": true,
          "section": "details",
          "options": [
            {
              "value": "advertising",
              "label": "Advertising",
              "tone": "green"
            },
            {
              "value": "creative",
              "label": "Creative",
              "tone": "purple"
            },
            {
              "value": "influencer",
              "label": "Influencer",
              "tone": "amber"
            },
            {
              "value": "tools_others",
              "label": "Tools & others",
              "tone": "blue"
            }
          ]
        },
        {
          "key": "amount",
          "label": "Amount",
          "type": "number",
          "required": true,
          "min": 0,
          "section": "details"
        },
        {
          "key": "expense_date",
          "label": "Date",
          "type": "date",
          "required": true,
          "section": "details"
        },
        {
          "key": "note",
          "label": "Note",
          "type": "longtext",
          "maxLength": 500,
          "section": "details"
        }
      ]
    },
    {
      "key": "performance",
      "label": "Performance record",
      "plural": "Performance records",
      "keyPrefix": "PRF",
      "icon": "insights",
      "parentType": "campaign",
      "addInPanel": true,
      "titleField": "reporting_date",
      "searchFields": [],
      "listFields": [
        "reporting_date",
        "channel",
        "impressions",
        "reach",
        "clicks",
        "leads",
        "conversions",
        "revenue"
      ],
      "filterFields": [
        "channel"
      ],
      "fields": [
        {
          "key": "reporting_date",
          "label": "Reporting date",
          "type": "date",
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
              "value": "instagram",
              "label": "Instagram"
            },
            {
              "value": "facebook",
              "label": "Facebook"
            },
            {
              "value": "linkedin",
              "label": "LinkedIn"
            },
            {
              "value": "x",
              "label": "X"
            },
            {
              "value": "tiktok",
              "label": "TikTok"
            },
            {
              "value": "youtube",
              "label": "YouTube"
            },
            {
              "value": "email",
              "label": "Email"
            },
            {
              "value": "website",
              "label": "Website"
            },
            {
              "value": "other",
              "label": "Other"
            }
          ]
        },
        {
          "key": "impressions",
          "label": "Impressions",
          "type": "number",
          "min": 0,
          "section": "details"
        },
        {
          "key": "reach",
          "label": "Reach",
          "type": "number",
          "min": 0,
          "section": "details"
        },
        {
          "key": "clicks",
          "label": "Clicks",
          "type": "number",
          "min": 0,
          "section": "details"
        },
        {
          "key": "leads",
          "label": "Leads",
          "type": "number",
          "min": 0,
          "section": "details"
        },
        {
          "key": "conversions",
          "label": "Conversions",
          "type": "number",
          "min": 0,
          "section": "details"
        },
        {
          "key": "revenue",
          "label": "Revenue",
          "type": "number",
          "min": 0,
          "section": "details"
        }
      ]
    }
  ],
  "followUps": {
    "recordType": "campaign",
    "label": "Activity",
    "plural": "Activities",
    "fields": [
      {
        "key": "activity_type",
        "label": "Type",
        "type": "choice",
        "required": true,
        "options": [
          {
            "value": "creative",
            "label": "Creative",
            "tone": "purple"
          },
          {
            "value": "content",
            "label": "Content",
            "tone": "blue"
          },
          {
            "value": "advertising",
            "label": "Advertising",
            "tone": "amber"
          },
          {
            "value": "partnership",
            "label": "Partnership",
            "tone": "green"
          },
          {
            "value": "other",
            "label": "Other",
            "tone": "muted"
          }
        ]
      },
      {
        "key": "channel",
        "label": "Channel",
        "type": "choice",
        "options": [
          {
            "value": "instagram",
            "label": "Instagram"
          },
          {
            "value": "facebook",
            "label": "Facebook"
          },
          {
            "value": "linkedin",
            "label": "LinkedIn"
          },
          {
            "value": "x",
            "label": "X"
          },
          {
            "value": "tiktok",
            "label": "TikTok"
          },
          {
            "value": "youtube",
            "label": "YouTube"
          },
          {
            "value": "email",
            "label": "Email"
          },
          {
            "value": "website",
            "label": "Website"
          },
          {
            "value": "other",
            "label": "Other"
          }
        ]
      }
    ]
  },
  "taskColumns": [
    {
      "name": "Not Started",
      "baseStatus": "todo"
    },
    {
      "name": "In Progress",
      "baseStatus": "in_progress"
    },
    {
      "name": "In Review",
      "baseStatus": "in_review"
    },
    {
      "name": "Completed",
      "baseStatus": "done"
    }
  ],
  "tabs": [
    {
      "key": "campaigns",
      "label": "Campaigns",
      "icon": "campaign",
      "kind": "records",
      "recordType": "campaign",
      "stats": [
        {
          "label": "Total campaigns",
          "note": "Across all statuses",
          "icon": "campaign"
        },
        {
          "label": "Active",
          "note": "Currently running",
          "icon": "play_circle",
          "status": [
            "active"
          ]
        },
        {
          "label": "Upcoming",
          "note": "Starting in the next 30 days",
          "icon": "event_upcoming",
          "startsWithinDays": 30,
          "startField": "start_date",
          "status": [
            "draft",
            "planned"
          ]
        },
        {
          "label": "Completed",
          "note": "Finished campaigns",
          "icon": "task_alt",
          "status": [
            "completed"
          ]
        }
      ]
    },
    {
      "key": "activities",
      "label": "Activities",
      "icon": "view_kanban",
      "kind": "tasks"
    },
    {
      "key": "budget",
      "label": "Budget",
      "icon": "account_balance_wallet",
      "kind": "budget"
    },
    {
      "key": "performance",
      "label": "Performance",
      "icon": "insights",
      "kind": "performance"
    }
  ],
  "preview": {
    "highlights": [
      {
        "icon": "table_view",
        "title": "Campaign records",
        "text": "Every campaign with its objective, channels, dates and owner."
      },
      {
        "icon": "view_kanban",
        "title": "Activities",
        "text": "Deliverables are tasks: assign them, set due dates, move them on the board."
      },
      {
        "icon": "account_balance_wallet",
        "title": "Budget",
        "text": "Budget against spend by category, in the campaign's own currency."
      },
      {
        "icon": "insights",
        "title": "Performance",
        "text": "Impressions to revenue by channel and date, with cost per lead and ROI."
      }
    ],
    "howTo": [
      "Use the template and pick the department and the people who run campaigns.",
      "Create a campaign with its objective, dates, channels and budget.",
      "Add activities and assign them; record expenses as money is spent.",
      "Record performance by channel and date to see the results."
    ],
    "sample": {
      "recordType": "campaign",
      "rows": [
        {
          "name": "Product launch",
          "objective": "product_promotion",
          "campaign_type": "paid_ads",
          "channels": [
            "instagram",
            "linkedin"
          ],
          "status": "active",
          "start_date": "2026-10-10",
          "end_date": "2026-10-31"
        },
        {
          "name": "Q4 brand awareness",
          "objective": "brand_awareness",
          "campaign_type": "social_media",
          "channels": [
            "instagram",
            "tiktok"
          ],
          "status": "planned",
          "start_date": "2026-11-01",
          "end_date": "2026-11-28"
        },
        {
          "name": "Holiday promotion",
          "objective": "revenue_growth",
          "campaign_type": "email",
          "channels": [
            "email",
            "website"
          ],
          "status": "draft",
          "start_date": "2026-12-01",
          "end_date": "2026-12-24"
        }
      ]
    }
  }
}
$definition$::jsonb
from public.templates where key = 'marketing.campaign_planner'
on conflict (template_id, version) do nothing;

update public.templates set state = 'available', current_version = 1 where key = 'marketing.campaign_planner';

-- ─── 2. Rules across fields ─────────────────────────────────────────────────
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
  v_rule jsonb;
  v_when text;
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
    else
      raise exception 'The template has a rule of unknown type "%".', v_rule ->> 'type' using errcode = '22023';
    end if;
  end loop;
end;
$$;

revoke execute on function public.template_record_check(jsonb, public.template_records) from public, anon, authenticated;

-- ─── 3. Activities' own fields ──────────────────────────────────────────────
alter table public.tasks add column if not exists template_fields jsonb;
alter table public.tasks drop constraint if exists tasks_template_fields_object;
alter table public.tasks
  add constraint tasks_template_fields_object check (template_fields is null or (jsonb_typeof(template_fields) = 'object' and octet_length(template_fields::text) <= 2048));

-- A linked task stays in its record's workspace (as before), and its own
-- fields must be the definition's followUps.fields, with choices from the list
create or replace function public.tasks_guard_record()
returns trigger
language plpgsql
security definer
set search_path to public, pg_temp
as $$
declare
  v_fields jsonb;
  v_field jsonb;
  v_key text;
  v_value text;
begin
  if new.template_fields is not null and new.record_id is null then
    raise exception 'Only a task linked to a record has template fields.' using errcode = '23514';
  end if;
  if new.record_id is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.record_id is not distinct from old.record_id and new.project_id is not distinct from old.project_id
     and new.template_fields is not distinct from old.template_fields then
    return new;
  end if;
  if (tg_op = 'INSERT' or new.record_id is distinct from old.record_id or new.project_id is distinct from old.project_id)
     and not exists (
       select 1 from template_records r
       where r.id = new.record_id and r.project_id = new.project_id and r.archived_at is null
     ) then
    raise exception 'A task can only be linked to an open record in its own workspace.' using errcode = '23514';
  end if;

  v_fields := workspace_definition(new.project_id) -> 'followUps' -> 'fields';
  if new.template_fields is null then
    return new;
  end if;
  select k into v_key from jsonb_object_keys(new.template_fields) k
  where not exists (select 1 from jsonb_array_elements(coalesce(v_fields, '[]'::jsonb)) f where f ->> 'key' = k)
  limit 1;
  if v_key is not null then
    raise exception 'Unknown field "%".', v_key using errcode = '22023';
  end if;
  for v_field in select f from jsonb_array_elements(coalesce(v_fields, '[]'::jsonb)) f loop
    v_value := new.template_fields ->> (v_field ->> 'key');
    if nullif(btrim(coalesce(v_value, '')), '') is null then
      if coalesce((v_field ->> 'required')::boolean, false) then
        raise exception '% is required.', v_field ->> 'label' using errcode = '23502', detail = v_field ->> 'key';
      end if;
    elsif v_field ->> 'type' = 'choice' and not exists (
      select 1 from jsonb_array_elements(v_field -> 'options') o where o ->> 'value' = v_value
    ) then
      raise exception 'Pick one of the % options.', v_field ->> 'label' using errcode = '22023', detail = v_field ->> 'key';
    end if;
  end loop;
  return new;
end;
$$;

revoke execute on function public.tasks_guard_record() from public, anon, authenticated;

drop trigger if exists tasks_guard_record on public.tasks;
create trigger tasks_guard_record
  before insert or update of record_id, project_id, template_fields on public.tasks
  for each row execute function public.tasks_guard_record();
