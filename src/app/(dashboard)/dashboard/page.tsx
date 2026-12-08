import {
  CalendarClock,
  CheckCheck,
  Mail,
  TriangleAlert,
  Users,
  Workflow,
} from "lucide-react";
import { describeEvent } from "@/lib/activity";
import { cn } from "@/lib/utils";
import { SiWhatsapp } from "react-icons/si";
import { requireAdmin } from "@/lib/auth";
import { AgentHero } from "@/components/dashboard/agent-hero";
import { StatCard } from "@/components/dashboard/stat-card";
import {
  PageTitle,
  Panel,
  Empty,
  StatusBadge,
  PanelNote,
  ProviderIcon,
  date,
  assertData,
} from "@/components/ui";
import { buttonStyles } from "@/components/ui/button";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export default async function Dashboard() {
  const { db, workspace } = await requireAdmin();
  const results = await Promise.all([
    db
      .from("contacts")
      .select("*", { count: "exact", head: true })
      .eq("workspace_id", workspace)
      .eq("active", true)
      .eq("ai_access", true),
    db
      .from("agent_jobs")
      .select("*", { count: "exact", head: true })
      .eq("workspace_id", workspace),
    db
      .from("agent_jobs")
      .select("*", { count: "exact", head: true })
      .eq("workspace_id", workspace)
      .eq("status", "completed"),
    db
      .from("agent_jobs")
      .select("*", { count: "exact", head: true })
      .eq("workspace_id", workspace)
      .in("status", ["dead", "manual_review"]),
    db
      .from("audit_logs")
      .select("*")
      .eq("workspace_id", workspace)
      .order("created_at", { ascending: false })
      .limit(6),
    db.from("integrations").select("*").eq("workspace_id", workspace),
    db.from("agent_settings").select("*").eq("workspace_id", workspace).single(),
  ]);
  results.forEach((x) => assertData(x.error));
  const [contacts, jobs, success, failed, activity, integrations, settings] = results;
  // Newer features: tolerate a database without their migrations.
  const [mailboxes, schedules] = await Promise.all([
    db.from("mailboxes").select("label,status").eq("workspace_id", workspace),
    db.from("scheduled_tasks").select("enabled").eq("workspace_id", workspace),
  ]);
  const boxes = mailboxes.data ?? [];
  const activeSchedules = (schedules.data ?? []).filter((t) => t.enabled).length;
  const s = settings.data;
  return (
    <>
      <PageTitle
        eyebrow="YOUR AGENT, AT A GLANCE"
        title="A little less busywork."
        description="Your personal assistant. Connected to your work, right inside WhatsApp."
      >
        <Link href="/settings" className={buttonStyles({ variant: "secondary" })}>
          Agent settings <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </PageTitle>
      <AgentHero enabled={s?.ai_enabled ?? false} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Authorized contacts"
          value={contacts.count ?? 0}
          description="Only people you choose"
          icon={Users}
          href="/contacts"
        />
        <StatCard
          label="Requests received"
          value={jobs.count ?? 0}
          description="Explicitly activated messages"
          icon={SiWhatsapp}
          iconClassName="text-[#25D366]"
          href="/conversations"
        />
        <StatCard
          label="Replies sent"
          value={success.count ?? 0}
          description="Completed deliveries"
          icon={CheckCheck}
          href="/activity"
        />
        <StatCard
          label="Needs attention"
          value={failed.count ?? 0}
          description="Failed or uncertain delivery"
          icon={TriangleAlert}
          href="/activity"
          tone="danger"
        />
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[1.2fr_1fr]">
        <Panel title="Recent activity" href="/activity">
          {!activity.data?.length ? (
            <Empty
              title="A quiet start"
              description="Your agent activity will appear here after your first authorized request."
            />
          ) : (
            <ul className="divide-y divide-border px-5 sm:px-6">
              {activity.data.map((item) => {
                const event = describeEvent(item.event);
                return (
                  <li key={item.id} className="flex items-center gap-3 py-4">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-xl",
                        event.tone === "danger"
                          ? "bg-danger-soft text-danger"
                          : event.tone === "positive"
                            ? "bg-accent-soft text-accent"
                            : "bg-canvas text-muted",
                      )}
                    >
                      {event.tone === "danger" ? (
                        <TriangleAlert size={16} />
                      ) : event.tone === "positive" ? (
                        <CheckCheck size={16} />
                      ) : (
                        <Workflow size={16} />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold break-words text-ink">
                        {event.text}
                      </p>
                      <time
                        dateTime={item.created_at}
                        className="mt-1 block text-xs text-muted"
                      >
                        {date(item.created_at)}
                      </time>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
        <Panel title="Connected tools" href="/integrations">
          <ul className="divide-y divide-border px-5 sm:px-6">
            {integrations.data?.map((connection) => (
              <li key={connection.id} className="flex flex-wrap items-center gap-3 py-5">
                <ProviderIcon provider={connection.provider} />
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-ink">
                    {connection.provider === "github" ? "GitHub" : "GitLab"}
                  </h3>
                  <p className="mt-1 text-xs text-muted">
                    {connection.allowed_repositories.includes("*")
                      ? connection.provider === "github"
                        ? "All installation repositories"
                        : "All member projects"
                      : `${connection.allowed_repositories.length} authorized repositories`}
                  </p>
                </div>
                <StatusBadge status={connection.status} />
              </li>
            ))}
            <li className="flex flex-wrap items-center gap-3 py-5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-canvas text-accent">
                <Mail size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-ink">Email</h3>
                <p className="mt-1 text-xs text-muted">
                  {boxes.length
                    ? boxes.map((b) => b.label).join(", ")
                    : "No mailboxes connected"}
                </p>
              </div>
              <StatusBadge
                status={
                  !boxes.length
                    ? "disconnected"
                    : boxes.some((b) => b.status === "error")
                      ? "error"
                      : "connected"
                }
              />
            </li>
            <li className="flex flex-wrap items-center gap-3 py-5">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-canvas text-accent">
                <CalendarClock size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-ink">
                  <Link
                    href="/schedules"
                    className="rounded hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    Schedules
                  </Link>
                </h3>
                <p className="mt-1 text-xs text-muted">
                  {activeSchedules
                    ? `${activeSchedules} active`
                    : "Nothing scheduled yet"}
                </p>
              </div>
            </li>
          </ul>
          <PanelNote>
            Everything is read-only: the agent only reads what you explicitly authorize.
          </PanelNote>
        </Panel>
      </div>
      <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 py-2 text-center text-xs leading-6 text-muted">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
        <strong className="font-semibold text-ink">Private by default.</strong> Ordinary
        WhatsApp messages never enter your AI history.
      </p>
    </>
  );
}
