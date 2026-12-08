import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarClock } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { Badge, Panel, date } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms/action-form";
import { ScheduleForm } from "@/components/schedules/schedule-form";
import { RunList } from "@/components/schedules/run-list";
import { deleteSchedule, runScheduleNow } from "../actions";
import { loadRuns } from "@/lib/schedules/runs";
import { storedShortcuts } from "../../../../../packages/agent-core/src/services/shortcuts";
import { describeSchedule } from "../../../../../packages/agent-core/src/services/schedules";

export default async function EditSchedule({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { db, workspace } = await requireAdmin();
  const { data: task } = await db
    .from("scheduled_tasks")
    .select("*")
    .eq("id", id)
    .eq("workspace_id", workspace)
    .maybeSingle();
  if (!task) notFound();
  const [contacts, settings, runs] = await Promise.all([
    db
      .from("contacts")
      .select("id,display_name,phone,active,ai_access")
      .eq("workspace_id", workspace)
      .order("display_name"),
    db
      .from("agent_settings")
      .select("activation_prefix,shortcuts")
      .eq("workspace_id", workspace)
      .single(),
    loadRuns(db, workspace, id, 30),
  ]);
  // Inactive contacts are listed only if this schedule already uses one.
  const options = (contacts.data ?? []).filter(
    (c) => c.active || c.id === task.contact_id,
  );
  const prefixes = [
    settings.data?.activation_prefix ?? "@ai",
    ...storedShortcuts(settings.data?.shortcuts).map((s) => s.prefix),
  ];

  return (
    <>
      <div>
        <Link
          href="/schedules"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg text-xs font-semibold text-muted hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          <ArrowLeft size={14} aria-hidden="true" /> Schedules
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <span className="grid size-13 shrink-0 place-items-center rounded-xl border border-border bg-canvas text-accent">
            <CalendarClock size={26} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-ink">{task.name}</h1>
              <Badge good={task.enabled}>{task.enabled ? "Active" : "Paused"}</Badge>
            </div>
            <p className="mt-0.5 text-xs text-muted">
              {describeSchedule(task.days, task.run_time)} · next run{" "}
              {task.enabled ? date(task.next_run_at) : "— (paused)"}
            </p>
          </div>
          <div className="flex gap-2">
            <ActionForm
              action={runScheduleNow}
              successMessage="Running now."
              feedback="toast"
            >
              <input type="hidden" name="id" value={task.id} />
              <SubmitButton size="small" pendingLabel="Starting…">
                Run now
              </SubmitButton>
            </ActionForm>
            <ActionForm action={deleteSchedule} feedback="toast">
              <input type="hidden" name="id" value={task.id} />
              <input type="hidden" name="redirect" value="list" />
              <SubmitButton
                variant="danger"
                size="small"
                pendingLabel="Deleting…"
                confirmMessage={`Delete “${task.name}”? Past runs stay in Conversations.`}
                confirmLabel="Delete schedule"
              >
                Delete
              </SubmitButton>
            </ActionForm>
          </div>
        </div>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Panel title="Settings">
          <ScheduleForm
            contacts={options}
            prefixes={prefixes}
            defaults={{
              id: task.id,
              name: task.name,
              contact_id: task.contact_id,
              prompt: task.prompt,
              run_time: task.run_time,
              days: task.days,
              enabled: task.enabled,
            }}
          />
        </Panel>
        <Panel title="Run history">
          <RunList runs={runs} />
        </Panel>
      </div>
    </>
  );
}
