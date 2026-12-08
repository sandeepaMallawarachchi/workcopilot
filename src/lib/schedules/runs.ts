import {
  runState,
  type RunState,
} from "../../../packages/agent-core/src/services/schedules";

// The dashboard's Supabase client (typed loosely, as in access-options.ts).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;

export type ScheduleRun = {
  id: string;
  taskId: string | null;
  createdAt: string;
  state: RunState;
  error: string | null;
  /** The reply as sent (or to be sent) on WhatsApp, without the header line. */
  reply: string;
};

type Row = {
  id: string;
  created_at: string;
  scheduled_task_id: string | null;
  agent_jobs: unknown;
};
type Job = {
  status: string;
  error: string | null;
  delivery_outbox: { status: string; body: string; part: number; error: string | null }[];
};

/** Latest scheduled runs (optionally of one schedule), newest first. */
export async function loadRuns(
  db: Db,
  workspace: string,
  taskId?: string,
  limit = 20,
): Promise<ScheduleRun[]> {
  let query = db
    .from("messages")
    .select(
      "id,created_at,scheduled_task_id,agent_jobs(status,error,delivery_outbox(status,body,part,error))",
    )
    .eq("workspace_id", workspace)
    .not("scheduled_task_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (taskId) query = query.eq("scheduled_task_id", taskId);
  const { data, error } = await query;
  if (error) return [];
  return (data as Row[]).map((row) => {
    // One-to-one relation: PostgREST may return an object instead of an array.
    const job = (Array.isArray(row.agent_jobs) ? row.agent_jobs[0] : row.agent_jobs) as
      | Job
      | undefined;
    const outbox = [...(job?.delivery_outbox ?? [])].sort((a, b) => a.part - b.part);
    return {
      id: row.id,
      taskId: row.scheduled_task_id,
      createdAt: row.created_at,
      state: runState(job?.status, outbox),
      error: outbox.find((o) => o.error)?.error ?? job?.error ?? null,
      reply: outbox
        .map((o) => o.body)
        .join("\n")
        .replace(/^⏰ \*[^\n]*\*\n+/, ""),
    };
  });
}
