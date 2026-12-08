-- Scheduled tasks: the owner schedules a request (e.g. "@email PixelPaperKit
-- daily growth report") for a contact at a local time on chosen weekdays. Runs
-- go through the normal queue/worker, so the contact's access still applies.
--
-- Free by design: replies are sent as ordinary messages only while the
-- contact's 24-hour WhatsApp window is open (no paid template messages).
-- Otherwise the delivery waits, stays readable in the dashboard, and is sent
-- as soon as the contact messages the assistant again.

create table public.scheduled_tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces,
  contact_id uuid not null,
  name text not null check (length(name) between 1 and 80),
  prompt text not null check (length(prompt) between 1 and 2000),
  run_time time not null,
  -- 0 = Sunday … 6 = Saturday (extract(dow)), in `timezone`.
  days smallint[] not null default '{0,1,2,3,4,5,6}'
    check (cardinality(days) between 1 and 7 and days <@ '{0,1,2,3,4,5,6}'::smallint[]),
  timezone text not null default 'Asia/Colombo',
  enabled boolean not null default true,
  next_run_at timestamptz,
  last_run_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (contact_id, workspace_id)
    references public.contacts (id, workspace_id) on delete cascade
);
create index scheduled_tasks_due on public.scheduled_tasks (next_run_at) where enabled;

-- Which schedule created a request (null = sent by the contact).
alter table public.messages
  add column scheduled_task_id uuid references public.scheduled_tasks on delete set null;
create index messages_scheduled on public.messages (scheduled_task_id, created_at desc)
  where scheduled_task_id is not null;

-- Last message received from the contact on WhatsApp (any message, prefixed or
-- not): it opens WhatsApp's free 24-hour reply window.
alter table public.contacts add column last_inbound_at timestamptz;

-- Scheduled replies held until the contact's window opens.
alter table public.delivery_outbox drop constraint delivery_outbox_status_check;
alter table public.delivery_outbox add constraint delivery_outbox_status_check
  check (status in ('pending', 'sending', 'sent', 'failed', 'manual_review', 'waiting'));

alter table public.scheduled_tasks enable row level security;
create policy admin_read on public.scheduled_tasks for select to authenticated
  using (public.is_admin(workspace_id));
revoke all on public.scheduled_tasks from anon, authenticated;
grant select on public.scheduled_tasks to authenticated;
grant all on public.scheduled_tasks to service_role;
-- Admin changes only (not the scheduler's own next/last run bookkeeping).
create trigger scheduled_tasks_audit
  after insert or delete or update of name, prompt, contact_id, run_time, days, timezone, enabled
  on public.scheduled_tasks for each row execute function public.audit_admin_change();

-- First time after p_after matching the time and weekdays in the task's timezone.
create function public.next_task_run(p_time time, p_days smallint[], p_tz text, p_after timestamptz)
returns timestamptz language plpgsql stable set search_path = '' as $$
declare local_day date := (p_after at time zone p_tz)::date; candidate timestamptz;
begin
  for d in 0..7 loop
    candidate := ((local_day + d) + p_time) at time zone p_tz;
    if candidate > p_after and extract(dow from local_day + d)::smallint = any(p_days) then
      return candidate;
    end if;
  end loop;
  return null;
end $$;

create function public.schedule_next_run() returns trigger language plpgsql set search_path = '' as $$
begin
  new.next_run_at := case when new.enabled
    then public.next_task_run(new.run_time, new.days, new.timezone, now()) end;
  new.updated_at := now();
  return new;
end $$;
create trigger scheduled_tasks_next_run before insert or update of run_time, days, timezone, enabled
  on public.scheduled_tasks for each row execute function public.schedule_next_run();

-- Queues one run of a task as a request from its contact. p_actor = admin for
-- "Run now" (null = the scheduler). Returns a status like accept_message.
create function public.enqueue_task(p_task uuid, p_actor uuid default null) returns text
language plpgsql security definer set search_path = '' as $$
declare t public.scheduled_tasks; s public.agent_settings; c public.contacts;
  conv uuid; mid uuid; jid uuid; qid bigint; trimmed text; matched text; scope text; prompt text;
begin
  select * into t from public.scheduled_tasks where id = p_task;
  if not found then return 'not_found'; end if;
  if p_actor is not null and not exists (
    select 1 from public.profiles where id = p_actor and workspace_id = t.workspace_id)
  then raise exception 'Administrator required'; end if;
  select * into s from public.agent_settings where workspace_id = t.workspace_id;
  if not s.ai_enabled then return 'disabled'; end if;
  select * into c from public.contacts where id = t.contact_id;
  if not found or not c.active or not c.ai_access then return 'unauthorized'; end if;
  -- Same prefix rules as WhatsApp messages: "@email …" limits the tools.
  trimmed := btrim(t.prompt);
  select p into matched from (
    select s.activation_prefix p
    union all
    select x->>'prefix' from jsonb_array_elements(s.shortcuts) x where x->>'prefix' ~ '^@[a-zA-Z]{1,12}$'
  ) prefixes
  where lower(left(trimmed, length(p))) = lower(p) and substring(trimmed from length(p) + 1 for 1) ~ '^\s$'
  order by length(p) desc limit 1;
  if matched is not null then
    prompt := btrim(substring(trimmed from length(matched) + 1));
    scope := case when lower(matched) = lower(s.activation_prefix) then null else lower(matched) end;
  else
    prompt := trimmed;
  end if;
  if length(prompt) = 0 then return 'empty_or_too_long'; end if;
  insert into public.conversations (workspace_id, contact_id) values (t.workspace_id, c.id)
    on conflict (contact_id) do update set contact_id = excluded.contact_id returning id into conv;
  insert into public.messages (workspace_id, conversation_id, role, content, shortcut, scheduled_task_id)
    values (t.workspace_id, conv, 'user', prompt, scope, t.id) returning id into mid;
  insert into public.agent_jobs (workspace_id, message_id) values (t.workspace_id, mid) returning id into jid;
  select pgmq.send('ai_messages', jsonb_build_object('job_id', jid)) into qid;
  update public.agent_jobs set queue_id = qid where id = jid;
  update public.scheduled_tasks set last_run_at = now() where id = t.id;
  insert into public.audit_logs (workspace_id, actor_id, event, entity_id)
    values (t.workspace_id, p_actor, case when p_actor is null then 'task.run' else 'task.run_now' end, t.id::text);
  return 'queued';
end $$;

-- Called every minute by pg_cron. Runs missed by more than an hour (e.g. the
-- project was paused) are skipped instead of firing late.
create function public.run_due_tasks() returns void
language plpgsql security definer set search_path = '' as $$
declare t public.scheduled_tasks;
begin
  for t in select * from public.scheduled_tasks where enabled and next_run_at <= now()
    order by next_run_at for update skip locked loop
    if t.next_run_at > now() - interval '1 hour' then
      begin
        perform public.enqueue_task(t.id);
      exception when others then
        insert into public.audit_logs (workspace_id, event, entity_id, details)
          values (t.workspace_id, 'task.failed', t.id::text, jsonb_build_object('error', left(sqlerrm, 200)));
      end;
    end if;
    update public.scheduled_tasks
      set next_run_at = public.next_task_run(t.run_time, t.days, t.timezone, now())
      where id = t.id;
  end loop;
end $$;

-- Records an inbound WhatsApp message (it opens the free 24-hour window) and
-- releases scheduled replies that were waiting for it (up to 7 days old).
create function public.note_inbound(p_phone text, p_sent_at timestamptz) returns int
language plpgsql security definer set search_path = '' as $$
declare c public.contacts; released int := 0; j record; qid bigint;
begin
  update public.contacts set last_inbound_at = greatest(coalesce(last_inbound_at, p_sent_at), p_sent_at)
    where workspace_id = '00000000-0000-0000-0000-000000000001' and phone = p_phone
    returning * into c;
  if not found or not c.active or not c.ai_access then return 0; end if;
  for j in select aj.id, aj.workspace_id from public.agent_jobs aj
    where aj.status = 'completed' and aj.created_at > now() - interval '7 days'
      and exists (select 1 from public.delivery_outbox o
        where o.job_id = aj.id and o.recipient = p_phone and o.status = 'waiting')
    for update skip locked loop
    update public.delivery_outbox set status = 'pending', updated_at = now()
      where job_id = j.id and status = 'waiting';
    select pgmq.send('ai_messages', jsonb_build_object('job_id', j.id)) into qid;
    -- One more attempt: the worker sees the saved reply and only delivers it.
    update public.agent_jobs set status = 'retry', queue_id = qid, max_attempts = attempts + 1,
      finished_at = null where id = j.id;
    insert into public.audit_logs (workspace_id, event, entity_id)
      values (j.workspace_id, 'task.delivery_released', j.id::text);
    released := released + 1;
  end loop;
  if released > 0 then perform public.kick_worker(); end if;
  return released;
end $$;

-- Holds a scheduled reply until the window opens (called by the worker).
create function public.hold_delivery(p_job uuid, p_token uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare j public.agent_jobs;
begin
  select * into j from public.agent_jobs where id = p_job for update;
  if j.lease_token is distinct from p_token or j.lease_until < now() then
    raise exception 'Stale lease';
  end if;
  update public.delivery_outbox set status = 'waiting', updated_at = now()
    where job_id = p_job and status = 'pending';
end $$;

do $$ declare f text; begin
  foreach f in array array[
    'public.next_task_run(time,smallint[],text,timestamptz)',
    'public.enqueue_task(uuid,uuid)',
    'public.run_due_tasks()',
    'public.note_inbound(text,timestamptz)',
    'public.hold_delivery(uuid,uuid)'
  ] loop
    execute 'revoke all on function ' || f || ' from public, anon, authenticated';
    execute 'grant execute on function ' || f || ' to service_role';
  end loop;
end $$;

select cron.schedule('workcopilot-scheduled-tasks', '* * * * *', 'select public.run_due_tasks()');
