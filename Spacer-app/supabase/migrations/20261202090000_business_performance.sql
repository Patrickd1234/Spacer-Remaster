-- Department templates, milestone T4: Business Performance Dashboard (docs/TEMPLATES.md).
-- Rollback: supabase/rollback/20261202090000_business_performance_rollback.sql
--
--   1. The Business Performance Dashboard definition (version 1), now
--      available: KPIs, business units, reporting periods, targets, actuals
--      and saved reports, all template records.
--   2. template_record_value(): a record's value for a field key, whether it
--      is kept in a column (title, status, owner) or in fields.
--   3. template_record_check() learns two field types and five rules:
--        record        another record of the workspace (a target's period)
--        businessUnit  one of the organization's team spaces, or a unit
--                      record of the workspace
--        numberOrder   At Risk below On Track (empty = the default)
--        countLimit    at most 4 pinned KPIs
--        noOverlap     periods of one type don't overlap ("other" may)
--        uniquePerParent  one target per KPI and period
--        linkedMatches    a target's or actual's period is of the KPI's
--                         reporting frequency
--      It becomes volatile: the rules that count other records take a lock
--      first and must then see what others committed.
--   4. template_records_type_rules(): a type marked appendOnly (actuals) can't
--      be changed or archived once added, and can't be added under an
--      archived parent; a type with addedBy = parentOwnerOrManager (actuals)
--      is added only by the parent's owner (the KPI owner) or a workspace
--      manager; a restored record is checked against the others again
--      (template_record_check_others).
-- Formulas and thresholds were agreed with the user on 2 Dec 2026; they're
-- worked out in the app, nothing is stored.

-- ─── 1. The definition ──────────────────────────────────────────────────────
-- The definition below is src/templates/definitions/bi.business_performance.v1.json,
-- copied verbatim (src/templates/businessPerformance.test.js fails if they differ).
insert into public.template_versions (template_id, version, definition)
select id, 1, $definition$
{
  "key": "bi.business_performance",
  "version": 1,
  "name": "Business Performance Dashboard",
  "team": "bi",
  "icon": "monitoring",
  "summary": "Track KPIs against targets across departments and reporting periods.",
  "metrics": {
    "agreed": "2026-12-02",
    "variance": "actual − target",
    "achievement": "actual ÷ target × 100 when higher is better; target ÷ actual × 100 when lower is better; a negative target: 100 + (actual − target) ÷ |target| × 100 (minus when lower is better); N/A when dividing by zero or a value is missing",
    "status": "On Track at or above on_track_at (95 by default), At Risk at or above at_risk_at (85 by default), Below Target under that; No data without a target and an actual",
    "actuals": "add-only: the newest actual for a KPI and period counts; earlier ones stay as history",
    "units": "values in different units or currencies are never added up"
  },
  "recordTypes": [
    {
      "key": "kpi",
      "label": "KPI",
      "plural": "KPIs",
      "keyPrefix": "KPI",
      "icon": "monitoring",
      "page": true,
      "titleField": "name",
      "statusField": "status",
      "ownerField": "owner",
      "badgeField": "status",
      "summaryFields": [
        "business_unit",
        "category",
        "frequency",
        "direction",
        "owner"
      ],
      "searchFields": [
        "name",
        "description"
      ],
      "listFields": [
        "name",
        "business_unit",
        "category",
        "frequency",
        "owner",
        "status"
      ],
      "filterFields": [
        "category",
        "frequency",
        "status",
        "owner"
      ],
      "rules": [
        {
          "type": "requiredWhen",
          "field": "currency",
          "whenField": "measure",
          "in": [
            "currency"
          ],
          "message": "Pick the currency this KPI is measured in."
        },
        {
          "type": "numberOrder",
          "low": "at_risk_at",
          "high": "on_track_at",
          "lowDefault": 85,
          "highDefault": 95,
          "message": "At Risk must start below On Track."
        },
        {
          "type": "countLimit",
          "field": "pinned",
          "equals": true,
          "max": 4,
          "message": "Up to 4 KPIs can be pinned to the Overview. Unpin one first."
        }
      ],
      "sections": [
        {
          "key": "info",
          "label": "KPI Information",
          "description": "What is measured, for which business unit, and who owns it.",
          "icon": "monitoring",
          "column": "main"
        },
        {
          "key": "measure",
          "label": "Measurement",
          "description": "How the KPI is measured and reported.",
          "icon": "straighten",
          "column": "main"
        },
        {
          "key": "thresholds",
          "label": "Status thresholds",
          "description": "Achievement at which this KPI is On Track or At Risk. Leave empty for 95% and 85%.",
          "icon": "tune",
          "column": "side"
        },
        {
          "key": "overview",
          "label": "Overview",
          "description": "Pinned KPIs get their own card on the Overview (up to 4).",
          "icon": "push_pin",
          "column": "side"
        }
      ],
      "profileTabs": [
        {
          "kind": "overview"
        },
        {
          "kind": "kpiTrend",
          "label": "Trend Analysis",
          "icon": "show_chart"
        },
        {
          "kind": "kpiReports",
          "label": "Related Reports",
          "icon": "summarize"
        },
        {
          "kind": "history",
          "label": "Activity Log"
        }
      ],
      "fields": [
        {
          "key": "name",
          "label": "KPI name",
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
          "key": "business_unit",
          "label": "Business unit",
          "type": "businessUnit",
          "unitType": "unit",
          "required": true,
          "section": "info"
        },
        {
          "key": "category",
          "label": "Category",
          "type": "choice",
          "required": true,
          "section": "info",
          "options": [
            {
              "value": "financial",
              "label": "Financial",
              "tone": "green"
            },
            {
              "value": "customer",
              "label": "Customer",
              "tone": "blue"
            },
            {
              "value": "operational",
              "label": "Operational",
              "tone": "amber"
            },
            {
              "value": "growth",
              "label": "Growth",
              "tone": "purple"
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
          "label": "Owner",
          "type": "user",
          "required": true,
          "section": "info"
        },
        {
          "key": "status",
          "label": "Status",
          "type": "choice",
          "required": true,
          "default": "active",
          "section": "info",
          "options": [
            {
              "value": "active",
              "label": "Active",
              "tone": "green"
            },
            {
              "value": "inactive",
              "label": "Inactive",
              "tone": "muted"
            }
          ]
        },
        {
          "key": "measure",
          "label": "Unit of measurement",
          "type": "choice",
          "required": true,
          "default": "number",
          "section": "measure",
          "options": [
            {
              "value": "number",
              "label": "Number"
            },
            {
              "value": "currency",
              "label": "Money"
            },
            {
              "value": "percent",
              "label": "Percentage"
            }
          ]
        },
        {
          "key": "currency",
          "label": "Currency",
          "type": "choice",
          "section": "measure",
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
        },
        {
          "key": "unit_label",
          "label": "Unit name",
          "type": "text",
          "maxLength": 30,
          "section": "measure"
        },
        {
          "key": "direction",
          "label": "Which way is good",
          "type": "choice",
          "required": true,
          "default": "higher",
          "section": "measure",
          "options": [
            {
              "value": "higher",
              "label": "Higher is better"
            },
            {
              "value": "lower",
              "label": "Lower is better"
            }
          ]
        },
        {
          "key": "frequency",
          "label": "Reporting frequency",
          "type": "choice",
          "required": true,
          "default": "month",
          "section": "measure",
          "options": [
            {
              "value": "month",
              "label": "Month"
            },
            {
              "value": "quarter",
              "label": "Quarter"
            },
            {
              "value": "year",
              "label": "Year"
            },
            {
              "value": "other",
              "label": "Other"
            }
          ]
        },
        {
          "key": "on_track_at",
          "label": "On Track from (%)",
          "type": "number",
          "min": 0,
          "max": 1000,
          "section": "thresholds"
        },
        {
          "key": "at_risk_at",
          "label": "At Risk from (%)",
          "type": "number",
          "min": 0,
          "max": 1000,
          "section": "thresholds"
        },
        {
          "key": "pinned",
          "label": "Pin to the Overview",
          "type": "boolean",
          "section": "overview"
        }
      ]
    },
    {
      "key": "unit",
      "label": "Business unit",
      "plural": "Business units",
      "keyPrefix": "BU",
      "icon": "corporate_fare",
      "titleField": "name",
      "ownerField": "owner",
      "searchFields": [
        "name",
        "description"
      ],
      "listFields": [
        "name",
        "description",
        "owner"
      ],
      "filterFields": [],
      "fields": [
        {
          "key": "name",
          "label": "Name",
          "type": "text",
          "required": true,
          "maxLength": 80,
          "section": "details"
        },
        {
          "key": "description",
          "label": "Description",
          "type": "longtext",
          "maxLength": 300,
          "section": "details"
        },
        {
          "key": "owner",
          "label": "Owner",
          "type": "user",
          "section": "details"
        }
      ]
    },
    {
      "key": "period",
      "label": "Reporting period",
      "plural": "Reporting periods",
      "keyPrefix": "PER",
      "icon": "date_range",
      "titleField": "name",
      "searchFields": [
        "name"
      ],
      "listFields": [
        "name",
        "period_type",
        "start_date",
        "end_date"
      ],
      "filterFields": [
        "period_type"
      ],
      "rules": [
        {
          "type": "dateOrder",
          "start": "start_date",
          "end": "end_date",
          "message": "The end date can't be before the start date."
        },
        {
          "type": "noOverlap",
          "start": "start_date",
          "end": "end_date",
          "groupBy": "period_type",
          "exceptValues": [
            "other"
          ],
          "message": "This overlaps another period of the same type."
        }
      ],
      "fields": [
        {
          "key": "name",
          "label": "Name",
          "type": "text",
          "required": true,
          "maxLength": 60,
          "section": "details"
        },
        {
          "key": "period_type",
          "label": "Type",
          "type": "choice",
          "required": true,
          "default": "month",
          "section": "details",
          "options": [
            {
              "value": "month",
              "label": "Month"
            },
            {
              "value": "quarter",
              "label": "Quarter"
            },
            {
              "value": "year",
              "label": "Year"
            },
            {
              "value": "other",
              "label": "Other"
            }
          ]
        },
        {
          "key": "start_date",
          "label": "Start date",
          "type": "date",
          "required": true,
          "section": "details"
        },
        {
          "key": "end_date",
          "label": "End date",
          "type": "date",
          "required": true,
          "section": "details"
        }
      ]
    },
    {
      "key": "target",
      "label": "Target",
      "plural": "Targets",
      "keyPrefix": "TGT",
      "icon": "flag",
      "parentType": "kpi",
      "addInPanel": true,
      "titleField": "period",
      "searchFields": [],
      "listFields": [
        "period",
        "target_value",
        "note"
      ],
      "filterFields": [],
      "rules": [
        {
          "type": "linkedMatches",
          "field": "period",
          "linkedField": "period_type",
          "parentField": "frequency",
          "message": "Pick a period that matches the KPI's reporting frequency."
        },
        {
          "type": "uniquePerParent",
          "field": "period",
          "message": "This KPI already has a target for that period. Change that one instead."
        }
      ],
      "fields": [
        {
          "key": "period",
          "label": "Reporting period",
          "type": "record",
          "recordType": "period",
          "required": true,
          "section": "details"
        },
        {
          "key": "target_value",
          "label": "Target",
          "type": "number",
          "required": true,
          "min": -1000000000000,
          "max": 1000000000000,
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
      "key": "actual",
      "label": "Actual",
      "plural": "Actuals",
      "keyPrefix": "ACT",
      "icon": "edit_note",
      "parentType": "kpi",
      "addInPanel": true,
      "appendOnly": true,
      "addedBy": "parentOwnerOrManager",
      "titleField": "period",
      "searchFields": [],
      "listFields": [
        "period",
        "actual_value",
        "update_date",
        "note"
      ],
      "filterFields": [],
      "rules": [
        {
          "type": "linkedMatches",
          "field": "period",
          "linkedField": "period_type",
          "parentField": "frequency",
          "message": "Pick a period that matches the KPI's reporting frequency."
        }
      ],
      "fields": [
        {
          "key": "period",
          "label": "Reporting period",
          "type": "record",
          "recordType": "period",
          "required": true,
          "section": "details"
        },
        {
          "key": "actual_value",
          "label": "Actual value",
          "type": "number",
          "required": true,
          "min": -1000000000000,
          "max": 1000000000000,
          "section": "details"
        },
        {
          "key": "update_date",
          "label": "Update date",
          "type": "date",
          "required": true,
          "default": "today",
          "section": "details"
        },
        {
          "key": "note",
          "label": "Note",
          "type": "longtext",
          "maxLength": 1000,
          "section": "details"
        }
      ]
    },
    {
      "key": "report",
      "label": "Report",
      "plural": "Reports",
      "keyPrefix": "RPT",
      "icon": "summarize",
      "page": true,
      "titleField": "name",
      "statusField": "status",
      "badgeField": "status",
      "searchFields": [
        "name",
        "notes"
      ],
      "listFields": [
        "name",
        "report_type",
        "period",
        "business_unit",
        "status"
      ],
      "filterFields": [
        "report_type",
        "status"
      ],
      "fields": [
        {
          "key": "name",
          "label": "Report title",
          "type": "text",
          "required": true,
          "maxLength": 120,
          "section": "details"
        },
        {
          "key": "report_type",
          "label": "Report type",
          "type": "choice",
          "required": true,
          "default": "summary",
          "section": "details",
          "options": [
            {
              "value": "summary",
              "label": "Performance summary"
            },
            {
              "value": "analysis",
              "label": "Performance analysis"
            },
            {
              "value": "department",
              "label": "Department performance"
            },
            {
              "value": "period",
              "label": "Performance by period"
            }
          ]
        },
        {
          "key": "period",
          "label": "Reporting period",
          "type": "record",
          "recordType": "period",
          "required": true,
          "section": "details"
        },
        {
          "key": "compare_period",
          "label": "Compare with",
          "type": "record",
          "recordType": "period",
          "section": "details"
        },
        {
          "key": "business_unit",
          "label": "Business unit",
          "type": "businessUnit",
          "unitType": "unit",
          "section": "filters"
        },
        {
          "key": "categories",
          "label": "KPI categories",
          "type": "multichoice",
          "section": "filters",
          "options": [
            {
              "value": "financial",
              "label": "Financial",
              "tone": "green"
            },
            {
              "value": "customer",
              "label": "Customer",
              "tone": "blue"
            },
            {
              "value": "operational",
              "label": "Operational",
              "tone": "amber"
            },
            {
              "value": "growth",
              "label": "Growth",
              "tone": "purple"
            },
            {
              "value": "other",
              "label": "Other",
              "tone": "muted"
            }
          ]
        },
        {
          "key": "kpi_statuses",
          "label": "KPI statuses",
          "type": "multichoice",
          "section": "filters",
          "options": [
            {
              "value": "on_track",
              "label": "On Track",
              "tone": "green"
            },
            {
              "value": "at_risk",
              "label": "At Risk",
              "tone": "amber"
            },
            {
              "value": "below_target",
              "label": "Below Target",
              "tone": "red"
            },
            {
              "value": "no_data",
              "label": "No data",
              "tone": "muted"
            }
          ]
        },
        {
          "key": "notes",
          "label": "Notes",
          "type": "longtext",
          "maxLength": 2000,
          "section": "details"
        },
        {
          "key": "status",
          "label": "Status",
          "type": "choice",
          "required": true,
          "default": "draft",
          "section": "details",
          "options": [
            {
              "value": "draft",
              "label": "Draft",
              "tone": "muted"
            },
            {
              "value": "final",
              "label": "Final",
              "tone": "green"
            }
          ]
        }
      ]
    }
  ],
  "tabs": [
    {
      "key": "overview",
      "label": "Overview",
      "icon": "dashboard",
      "kind": "biOverview"
    },
    {
      "key": "kpis",
      "label": "KPI Management",
      "icon": "table_view",
      "kind": "biKpis",
      "recordType": "kpi"
    },
    {
      "key": "analysis",
      "label": "Performance Analysis",
      "icon": "analytics",
      "kind": "biAnalysis"
    },
    {
      "key": "departments",
      "label": "Department Performance",
      "icon": "corporate_fare",
      "kind": "biDepartments"
    },
    {
      "key": "periods",
      "label": "Performance by Period",
      "icon": "date_range",
      "kind": "biPeriods"
    },
    {
      "key": "reports",
      "label": "Reports",
      "icon": "summarize",
      "kind": "biReports",
      "recordType": "report"
    }
  ],
  "preview": {
    "highlights": [
      {
        "icon": "table_view",
        "title": "KPI register",
        "text": "Every KPI with its business unit, category, owner, unit and reporting frequency."
      },
      {
        "icon": "flag",
        "title": "Targets and actuals",
        "text": "A target per reporting period; actuals typed in or uploaded as CSV, never overwritten."
      },
      {
        "icon": "analytics",
        "title": "Analysis",
        "text": "Variance, achievement and status by KPI, business unit and period."
      },
      {
        "icon": "summarize",
        "title": "Reports",
        "text": "Saved reports keep their period and filters; print them or export CSV."
      }
    ],
    "howTo": [
      "Use the template and pick the BI department and the people who track performance.",
      "Add your reporting periods (or make a year of months or quarters at once) and any extra business units.",
      "Add KPIs with their owner, unit, which way is good and reporting frequency, then set targets per period.",
      "Owners record actuals, one at a time or by CSV upload; the dashboards and reports follow."
    ],
    "sample": {
      "recordType": "kpi",
      "rows": [
        {
          "name": "Monthly revenue",
          "category": "financial",
          "frequency": "month",
          "status": "active"
        },
        {
          "name": "Operating cost",
          "category": "financial",
          "frequency": "month",
          "status": "active"
        },
        {
          "name": "Customer satisfaction",
          "category": "customer",
          "frequency": "quarter",
          "status": "active"
        }
      ]
    }
  }
}
$definition$::jsonb
from public.templates where key = 'bi.business_performance'
on conflict (template_id, version) do nothing;

update public.templates set state = 'available', current_version = 1 where key = 'bi.business_performance';

-- ─── 2. A record's value for a field key ────────────────────────────────────
create or replace function public.template_record_value(p_type jsonb, p_row public.template_records, p_key text)
returns jsonb
language sql
immutable
set search_path to public, pg_temp
as $$
  select case p_key
    when p_type ->> 'titleField' then to_jsonb(p_row.title)
    when p_type ->> 'statusField' then to_jsonb(p_row.status)
    when p_type ->> 'ownerField' then to_jsonb(p_row.owner_id)
    when p_type ->> 'occurredAtField' then to_jsonb(p_row.occurred_at)
    else p_row.fields -> p_key
  end;
$$;

revoke execute on function public.template_record_value(jsonb, public.template_records, text) from public, anon, authenticated;

-- ─── 3. Field types and rules ───────────────────────────────────────────────
-- The rules that look at the workspace's other open records of the type. Run
-- by template_record_check() on every save, and by template_records_type_rules()
-- when a record is restored (restoring a pinned KPI when 4 are pinned is refused).
-- Each takes a lock for its group first, so two saves at once can't both pass.
create or replace function public.template_record_check_others(p_type jsonb, p_record public.template_records)
returns void
language plpgsql
volatile
security definer
set search_path to public, pg_temp
as $$
declare
  v_rule jsonb;
  v_value text;
  v_group text;
  v_start text;
  v_end text;
  v_count integer;
begin
  if p_record.archived_at is not null then
    return;
  end if;
  for v_rule in select r from jsonb_array_elements(coalesce(p_type -> 'rules', '[]'::jsonb)) r loop
    if v_rule ->> 'type' = 'countLimit' then
      -- At most max open records of the type with field = equals (pinned KPIs)
      if template_record_value(p_type, p_record, v_rule ->> 'field') = (v_rule -> 'equals') then
        perform pg_advisory_xact_lock(hashtextextended(p_record.project_id::text || ':' || p_record.record_type || ':' || (v_rule ->> 'field'), 0));
        select count(*) into v_count from template_records r
        where r.project_id = p_record.project_id and r.record_type = p_record.record_type and r.id <> p_record.id
          and r.archived_at is null and template_record_value(p_type, r, v_rule ->> 'field') = (v_rule -> 'equals');
        if v_count >= (v_rule ->> 'max')::integer then
          raise exception '%', v_rule ->> 'message' using errcode = '23514', detail = v_rule ->> 'field';
        end if;
      end if;

    elsif v_rule ->> 'type' = 'noOverlap' then
      -- No two open records with the same groupBy value whose dates overlap,
      -- except for the exceptValues (two monthly periods can't overlap)
      v_group := template_record_value(p_type, p_record, v_rule ->> 'groupBy') #>> '{}';
      v_start := template_record_value(p_type, p_record, v_rule ->> 'start') #>> '{}';
      v_end := template_record_value(p_type, p_record, v_rule ->> 'end') #>> '{}';
      if v_group is not null and not coalesce((v_rule -> 'exceptValues') ? v_group, false)
         and v_start is not null and v_end is not null then
        perform pg_advisory_xact_lock(hashtextextended(p_record.project_id::text || ':' || p_record.record_type || ':overlap', 0));
        if exists (
          select 1 from template_records r
          where r.project_id = p_record.project_id and r.record_type = p_record.record_type and r.id <> p_record.id
            and r.archived_at is null
            and template_record_value(p_type, r, v_rule ->> 'groupBy') #>> '{}' = v_group
            and (template_record_value(p_type, r, v_rule ->> 'start') #>> '{}')::date <= v_end::date
            and (template_record_value(p_type, r, v_rule ->> 'end') #>> '{}')::date >= v_start::date
        ) then
          raise exception '%', v_rule ->> 'message' using errcode = '23514', detail = v_rule ->> 'start';
        end if;
      end if;

    elsif v_rule ->> 'type' = 'uniquePerParent' then
      -- One open record per parent and field value (one target per KPI and period)
      v_value := template_record_value(p_type, p_record, v_rule ->> 'field') #>> '{}';
      if v_value is not null then
        perform pg_advisory_xact_lock(hashtextextended(p_record.parent_record_id::text || ':' || p_record.record_type || ':unique', 0));
        if exists (
          select 1 from template_records r
          where r.parent_record_id = p_record.parent_record_id and r.record_type = p_record.record_type
            and r.id <> p_record.id and r.archived_at is null
            and template_record_value(p_type, r, v_rule ->> 'field') #>> '{}' = v_value
        ) then
          raise exception '%', v_rule ->> 'message' using errcode = '23514', detail = v_rule ->> 'field';
        end if;
      end if;
    end if;
  end loop;
end;
$$;

revoke execute on function public.template_record_check_others(jsonb, public.template_records) from public, anon, authenticated;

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
        raise exception 'Pick a business unit from the list.' using errcode = '23514', detail = v_key;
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
    elsif v_rule ->> 'type' = 'numberOrder' then
      -- low below high, an empty one counting as its default (At Risk below On Track)
      v_low := coalesce((v_values ->> (v_rule ->> 'low'))::numeric, (v_rule ->> 'lowDefault')::numeric);
      v_high := coalesce((v_values ->> (v_rule ->> 'high'))::numeric, (v_rule ->> 'highDefault')::numeric);
      if v_low is not null and v_high is not null and v_low >= v_high then
        raise exception '%', v_rule ->> 'message' using errcode = '23514', detail = v_rule ->> 'low';
      end if;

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

-- ─── 4. Add-only types and who may add them ─────────────────────────────────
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
begin
  select t into v_type from jsonb_array_elements(v_definition -> 'recordTypes') t where t ->> 'key' = new.record_type;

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

-- Runs after template_records_before_insert / _before_update (triggers fire
-- in name order), so the record has already passed template_record_check().
drop trigger if exists template_records_type_rules on public.template_records;
create trigger template_records_type_rules
  before insert or update on public.template_records
  for each row execute function public.template_records_type_rules();
