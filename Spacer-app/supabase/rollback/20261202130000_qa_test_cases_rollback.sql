-- Rollback for 20261202130000_qa_test_cases.sql.
-- Test Case Management goes back to "planned" (its version 1 stays: versions
-- can't be deleted; workspaces made from it keep working only while this
-- migration is in). The three functions go back to their earlier versions,
-- copied below from 20261202090000_business_performance and
-- 20261201090000_templates_foundation.

update public.templates
set name = 'Test Case Template',
    summary = 'Repeatable test scenarios with steps, data and expected results.',
    icon = 'rule',
    state = 'planned',
    current_version = null
where key = 'qa.test_cases';

-- Files are no longer logged to a record's history (the entries already
-- logged stay)
drop trigger if exists project_files_log_record_activity on public.project_files;
drop function if exists public.project_files_log_record_activity();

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
