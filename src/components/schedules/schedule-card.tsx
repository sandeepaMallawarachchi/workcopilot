import Link from "next/link";
import { CalendarClock, Pencil } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/forms/action-form";
import { Badge, WhatsAppIcon, date } from "@/components/ui";
import { RunStateBadge } from "@/components/schedules/run-list";
import {
  deleteSchedule,
  runScheduleNow,
  setScheduleEnabled,
} from "@/app/(dashboard)/schedules/actions";
import type { ScheduleRun } from "@/lib/schedules/runs";
import {
  describeSchedule,
  untilText,
  windowClosesAt,
} from "../../../packages/agent-core/src/services/schedules";

export type ScheduleRow = {
  id: string;
  name: string;
  prompt: string;
  run_time: string;
  days: number[];
  enabled: boolean;
  next_run_at: string | null;
  contacts: {
    display_name: string;
    phone: string;
    active: boolean;
    ai_access: boolean;
    last_inbound_at: string | null;
  } | null;
};

function time(value: Date) {
  return value.toLocaleTimeString("en-GB", {
    timeZone: "Asia/Colombo",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** One schedule: what, when, to whom, its free-delivery status and controls. */
export function ScheduleCard({
  task,
  lastRun,
}: {
  task: ScheduleRow;
  lastRun?: ScheduleRun;
}) {
  const contact = task.contacts;
  const closes = windowClosesAt(contact?.last_inbound_at);
  const blocked = contact && (!contact.active || !contact.ai_access);
  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-border bg-canvas text-accent">
          <CalendarClock size={20} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold text-ink">{task.name}</h2>
          <p className="mt-0.5 text-xs text-muted">
            {describeSchedule(task.days, task.run_time)}
          </p>
        </div>
        <Badge good={task.enabled}>{task.enabled ? "Active" : "Paused"}</Badge>
      </div>

      <p className="line-clamp-3 rounded-xl bg-canvas/60 px-3 py-2.5 font-mono text-xs leading-5 break-words text-ink">
        {task.prompt}
      </p>

      <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
        <div className="min-w-0">
          <dt className="text-muted">Send to</dt>
          <dd className="mt-0.5 inline-flex max-w-full items-center gap-1.5 font-semibold text-ink">
            <WhatsAppIcon size={11} />
            <span className="truncate">{contact?.display_name ?? "—"}</span>
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-muted">Next run</dt>
          <dd className="mt-0.5 font-semibold text-ink">
            {task.enabled && task.next_run_at ? (
              <>
                {untilText(task.next_run_at) ?? "Due now"}
                <span className="block font-normal text-muted">
                  {date(task.next_run_at)}
                </span>
              </>
            ) : (
              "Paused"
            )}
          </dd>
        </div>
        <div className="col-span-2 min-w-0">
          <dt className="text-muted">Free delivery</dt>
          <dd className="mt-0.5 font-medium text-ink">
            {blocked ? (
              <span className="text-danger">
                Contact is inactive or not allowed to use the AI.
              </span>
            ) : closes ? (
              <>Window open until {time(closes)}: delivered right away.</>
            ) : (
              <span className="text-muted">
                Window closed: held until {contact?.display_name ?? "they"} messages the
                assistant.
              </span>
            )}
          </dd>
        </div>
      </dl>

      {lastRun && (
        <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
          Last run {date(lastRun.createdAt)} <RunStateBadge state={lastRun.state} />
        </p>
      )}

      <div className="mt-auto flex flex-wrap gap-2 border-t border-border pt-4">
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
        <ActionForm action={setScheduleEnabled} feedback="toast">
          <input type="hidden" name="id" value={task.id} />
          <input type="hidden" name="enabled" value={String(!task.enabled)} />
          <SubmitButton variant="secondary" size="small" pendingLabel="Saving…">
            {task.enabled ? "Pause" : "Resume"}
          </SubmitButton>
        </ActionForm>
        <Link
          href={`/schedules/${task.id}`}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-ink transition hover:border-accent/35 hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          <Pencil size={13} aria-hidden="true" /> Edit
        </Link>
        <ActionForm action={deleteSchedule} className="ml-auto" feedback="toast">
          <input type="hidden" name="id" value={task.id} />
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
    </article>
  );
}
