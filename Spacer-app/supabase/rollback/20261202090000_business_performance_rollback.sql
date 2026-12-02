-- Rollback for 20261202090000_business_performance.sql.
-- The Business Performance Dashboard goes back to "planned" (its version 1
-- stays: versions can't be deleted; workspaces made from it keep working only
-- while this migration is in). The record check goes back to its
-- 20261201110000 version: re-run that function from that migration after
-- this file.

update public.templates set state = 'planned', current_version = null where key = 'bi.business_performance';

drop trigger if exists template_records_type_rules on public.template_records;
drop function if exists public.template_records_type_rules();
