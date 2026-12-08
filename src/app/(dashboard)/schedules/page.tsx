import { requireAdmin } from "@/lib/auth";
import { Empty, Panel, PanelNote } from "@/components/ui";
import { RefreshButton } from "@/components/conversations/refresh-button";
import { ScheduleForm } from "@/components/schedules/schedule-form";
import { ScheduleCard, type ScheduleRow } from "@/components/schedules/schedule-card";
import { RunList } from "@/components/schedules/run-list";
import { loadRuns } from "@/lib/schedules/runs";
import { storedShortcuts } from "../../../../packages/agent-core/src/services/shortcuts";

export default async function Schedules() {
  const { db, workspace } = await requireAdmin();
  const [tasks, contacts, settings, runs] = await Promise.all([
    db
      .from("scheduled_tasks")
      .select(
        "id,name,prompt,run_time,days,enabled,next_run_at,contacts(display_name,phone,active,ai_access,last_inbound_at)",
      )
      .eq("workspace_id", workspace)
      .order("created_at"),
    db
      .from("contacts")
      .select("id,display_name,phone")
      .eq("workspace_id", workspace)
      .eq("active", true)
      .order("display_name"),
    db
      .from("agent_settings")
      .select("activation_prefix,shortcuts")
      .eq("workspace_id", workspace)
      .single(),
    loadRuns(db, workspace),
  ]);
  const migrated = !tasks.error;
  const rows = (tasks.data ?? []) as unknown as ScheduleRow[];
  const names = new Map(rows.map((t) => [t.id, t.name]));
  const prefixes = [
    settings.data?.activation_prefix ?? "@ai",
    ...storedShortcuts(settings.data?.shortcuts).map((s) => s.prefix),
  ];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-ink">
            Schedules{rows.length ? ` · ${rows.length}` : ""}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Requests the assistant runs on its own and sends on WhatsApp, such as a daily
            report at 9:00.
          </p>
        </div>
        <RefreshButton label="Refresh schedules" />
      </div>

      {!migrated && (
        <p
          role="alert"
          className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-xs leading-6 text-danger"
        >
          Run the scheduled tasks migration (202612080001_scheduled_tasks.sql) in Supabase
          before creating schedules.
        </p>
      )}

      {rows.length > 0 && (
        <div className="grid items-start gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {rows.map((task) => (
            <ScheduleCard
              key={task.id}
              task={task}
              lastRun={runs.find((r) => r.taskId === task.id)}
            />
          ))}
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Panel title={rows.length ? "New schedule" : "Create your first schedule"}>
          {contacts.data?.length ? (
            <ScheduleForm contacts={contacts.data} prefixes={prefixes} />
          ) : (
            <Empty
              title="Add a contact first"
              description="Schedules send to one of your contacts. Add yourself under Contacts."
            />
          )}
          <PanelNote>
            Always free: replies are sent only within 24 hours of the contact’s last
            WhatsApp message (no paid template messages). Otherwise they wait here and go
            out when the contact next messages the assistant.
          </PanelNote>
        </Panel>

        <Panel title="Recent runs">
          <RunList runs={runs} names={names} />
        </Panel>
      </div>
    </>
  );
}
