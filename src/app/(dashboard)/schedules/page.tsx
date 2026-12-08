import { requireAdmin } from "@/lib/auth";
import { Empty, PageHeader, Panel, PanelNote } from "@/components/ui";
import { RefreshButton } from "@/components/conversations/refresh-button";
import { CreateScheduleDialog } from "@/components/schedules/create-schedule-dialog";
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
      .select("id,display_name,phone,ai_access")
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
  const create = (
    <CreateScheduleDialog
      contacts={contacts.data ?? []}
      prefixes={prefixes}
      disabled={!migrated}
    />
  );

  return (
    <>
      <PageHeader
        title={`Schedules${rows.length ? ` · ${rows.length}` : ""}`}
        description="Requests the assistant runs on its own and sends on WhatsApp, such as a daily report at 9:00."
      >
        <RefreshButton label="Refresh schedules" />
        {rows.length > 0 && create}
      </PageHeader>

      {!migrated && (
        <p
          role="alert"
          className="rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-xs leading-6 text-danger"
        >
          Run the scheduled tasks migration (202612080001_scheduled_tasks.sql) in Supabase
          before creating schedules.
        </p>
      )}

      {rows.length > 0 ? (
        <div className="grid items-start gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {rows.map((task) => (
            <ScheduleCard
              key={task.id}
              task={task}
              lastRun={runs.find((r) => r.taskId === task.id)}
            />
          ))}
        </div>
      ) : (
        <Panel title="Your schedules">
          <Empty
            title="No schedules yet"
            description="Create one to get a report or reminder on WhatsApp at a set time, such as a daily growth report at 9:00."
          >
            {create}
          </Empty>
        </Panel>
      )}

      <Panel title="Recent runs">
        <RunList runs={runs} names={names} />
        <PanelNote>
          Always free: replies are sent only within 24 hours of the contact’s last
          WhatsApp message (no paid template messages). Otherwise they wait here and go
          out when the contact next messages the assistant.
        </PanelNote>
      </Panel>
    </>
  );
}
