-- Audit only admin changes to contacts. Routine bookkeeping on every message
-- (last_activity, last_inbound_at, welcomed_at, updated_at) no longer floods
-- the activity log.
drop trigger if exists contacts_audit on public.contacts;
create trigger contacts_audit
  after insert or delete or update of display_name, phone, active, ai_access,
    preferred_language, allowed_tasks, can_view_secrets, can_send_voice, resources
  on public.contacts for each row execute function public.audit_admin_change();
