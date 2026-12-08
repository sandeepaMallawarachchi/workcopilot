import { ChevronDown } from "lucide-react";
import { Badge, Empty, date } from "@/components/ui";
import { describeFailure } from "../../../packages/agent-core/src/services/errors";
import type { ScheduleRun } from "@/lib/schedules/runs";
import type { RunState } from "../../../packages/agent-core/src/services/schedules";

const STATES: Record<
  RunState,
  { label: string; tone: "positive" | "info" | "danger" | "neutral" }
> = {
  delivered: { label: "Delivered", tone: "positive" },
  waiting: { label: "Waiting for window", tone: "neutral" },
  queued: { label: "Running", tone: "info" },
  failed: { label: "Failed", tone: "danger" },
};

export function RunStateBadge({ state }: { state: RunState }) {
  const s = STATES[state];
  return (
    <Badge tone={s.tone}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {s.label}
    </Badge>
  );
}

/** Recent runs with their full reply, readable here even when not delivered. */
export function RunList({
  runs,
  names,
}: {
  runs: ScheduleRun[];
  /** Schedule names by id; omit on a single schedule's page. */
  names?: Map<string, string>;
}) {
  if (!runs.length)
    return (
      <Empty
        title="No runs yet"
        description="Runs appear here at their scheduled time, or right away with “Run now”."
      />
    );
  return (
    <ul className="divide-y divide-border">
      {runs.map((run) => (
        <li key={run.id}>
          <details className="group">
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1.5 px-5 py-3.5 hover:bg-canvas/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:px-6 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 flex-1">
                {names && (
                  <span className="block truncate text-sm font-semibold text-ink">
                    {(run.taskId && names.get(run.taskId)) || "Deleted schedule"}
                  </span>
                )}
                <span className="block text-xs text-muted">{date(run.createdAt)}</span>
              </span>
              <RunStateBadge state={run.state} />
              <ChevronDown
                size={16}
                aria-hidden="true"
                className="text-muted transition group-open:rotate-180 motion-reduce:transition-none"
              />
            </summary>
            <div className="space-y-3 px-5 pb-5 sm:px-6">
              {run.state === "waiting" && (
                <p className="rounded-lg border border-border bg-canvas px-3 py-2.5 text-xs leading-5 text-muted">
                  Held to stay free: WhatsApp only allows free messages within 24 hours of
                  the contact’s last message. It’s sent automatically when they next
                  message the assistant.
                </p>
              )}
              {run.state === "failed" && run.error && (
                <p className="rounded-lg border border-danger/20 bg-danger-soft px-3 py-2.5 text-xs leading-5 text-danger">
                  {describeFailure(run.error)}
                </p>
              )}
              {run.reply ? (
                <p className="rounded-xl bg-canvas px-4 py-3 text-sm leading-6 break-words whitespace-pre-wrap text-ink">
                  {run.reply}
                </p>
              ) : (
                run.state === "queued" && (
                  <p className="text-xs text-muted">
                    Working on it… refresh in a moment.
                  </p>
                )
              )}
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}
