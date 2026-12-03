-- Remove time tracking (added by 20261127090001_phase1_quick_wins.sql, section 5).
-- No Spacer team needs to log hours, so the feature was taken out of the app.
-- This deletes every logged time entry. The rest of phase 1 (types, labels,
-- backlog order, can_edit_task) stays.
-- Rollback: supabase/rollback/20261127100001_drop_time_entries_rollback.sql
drop table if exists public.time_entries;
