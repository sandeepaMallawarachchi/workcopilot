import { requireAdmin } from "@/lib/auth";
import { clearHistory } from "@/app/actions";
import { ActionForm, SubmitButton } from "@/components/forms/action-form";
import { ConversationMessage } from "@/components/conversations/message";
import { RefreshButton } from "@/components/conversations/refresh-button";
import { ChatScroll } from "@/components/conversations/chat-scroll";
import { ConversationDisclosure } from "@/components/conversations/conversation-disclosure";
import { ChevronDown, TriangleAlert } from "lucide-react";
import {
  Panel,
  PageHeader,
  Empty,
  WhatsAppIcon,
  assertData,
  date,
} from "@/components/ui";
import type { ConversationMessageData } from "@/lib/types/conversation";

/** Messages loaded per conversation (newest); the count shows the full total. */
const MESSAGES_SHOWN = 40;

export default async function Conversations() {
  const { db, workspace } = await requireAdmin();
  const result = await db
    .from("conversations")
    // Each conversation gets its own latest messages and its true total. The
    // list needs its own alias ("recent"): PostgREST applies `messages.order`
    // and `messages.limit` to every embed of that table, including the count,
    // which then fails with a GROUP BY error.
    .select(
      "*,contacts(display_name,phone),total:messages(count),recent:messages(*,agent_jobs(id,status,attempts,error,tool_executions(tool,outcome,duration_ms),delivery_outbox(status,error)))",
    )
    .eq("workspace_id", workspace)
    .order("created_at", { referencedTable: "recent", ascending: false })
    .limit(MESSAGES_SHOWN, { referencedTable: "recent" })
    .order("created_at", { ascending: false })
    .limit(50);
  assertData(result.error);
  return (
    <>
      <PageHeader
        title="Conversations"
        description="Activated WhatsApp requests and replies, newest activity first."
      >
        <RefreshButton />
      </PageHeader>
      {!result.data?.length ? (
        <Panel title="Conversation history">
          <Empty
            title="Your first conversation starts on WhatsApp"
            description="Send your test number an activated message from an authorized recipient to start a conversation."
          />
        </Panel>
      ) : (
        <div className="space-y-3">
          {byLatestActivity(result.data).map((conversation) => {
            const messages: ConversationMessageData[] = conversation.recent ?? [];
            const total: number = conversation.total?.[0]?.count ?? messages.length;
            const latest = messages[0]; // newest first
            const name = conversation.contacts?.display_name ?? "Contact";
            const latestJob = messages.find((m) => m.role === "user")?.agent_jobs;
            const job = Array.isArray(latestJob) ? latestJob[0] : latestJob;
            const attention =
              job && ["dead", "manual_review", "retry"].includes(job.status);
            const preview = (latest?.content ?? "No messages yet")
              .replace(/[*_`#>|]/g, "")
              .replace(/\s+/g, " ")
              .trim();
            return (
              <ConversationDisclosure
                key={conversation.id}
                className="group scroll-mt-20 rounded-2xl border border-border bg-surface shadow-xs open:shadow-sm"
              >
                <summary className="z-10 flex cursor-pointer list-none items-center gap-3 rounded-2xl bg-surface px-4 py-3.5 group-open:rounded-b-none group-open:border-b group-open:border-border hover:bg-canvas focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:px-5 [&::-webkit-details-marker]:hidden">
                  <span
                    aria-hidden="true"
                    className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-bold text-accent"
                  >
                    {initials(name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-sm font-semibold text-ink">{name}</span>
                      <span className="inline-flex items-center gap-1 text-xs text-muted">
                        <WhatsAppIcon size={11} />
                        {conversation.contacts?.phone}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-muted">
                      {latest?.role === "assistant" && (
                        <span className="font-medium text-ink/70">WorkCopilot: </span>
                      )}
                      {preview}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-xs text-muted">
                      {latest ? date(latest.created_at) : ""}
                    </span>
                    <span className="flex items-center gap-1.5">
                      {attention && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-danger/20 bg-danger-soft px-1.5 py-0.5 text-xs font-semibold text-danger">
                          <TriangleAlert size={12} aria-hidden="true" />
                          {job.status === "retry" ? "Retrying" : "Failed"}
                        </span>
                      )}
                      <span className="rounded-full bg-canvas px-2 py-0.5 text-xs font-semibold text-muted tabular-nums">
                        {total}
                        <span className="sr-only">
                          {total === 1 ? " message" : " messages"}
                        </span>
                      </span>
                    </span>
                  </span>
                  <ChevronDown
                    size={18}
                    aria-hidden="true"
                    className="shrink-0 text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none"
                  />
                </summary>
                <div>
                  <ChatScroll label={`Messages with ${name}`}>
                    {total > messages.length && (
                      <p className="py-1 text-center text-xs text-muted">
                        Showing the latest {messages.length} of {total} messages.
                      </p>
                    )}
                    {[...messages].reverse().map((message) => (
                      <ConversationMessage key={message.id} message={message} />
                    ))}
                  </ChatScroll>
                  <div className="rounded-b-2xl border-t border-border bg-canvas/40 px-4 py-3 sm:px-6">
                    <ActionForm
                      action={clearHistory}
                      successMessage="Conversation history deleted and memory reset."
                      feedback="toast"
                    >
                      <input type="hidden" name="id" value={conversation.id} />
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-xs leading-6 text-muted">
                          Delete stored messages and start fresh.
                        </p>
                        <SubmitButton
                          variant="danger"
                          size="small"
                          pendingLabel="Deleting history…"
                          confirmMessage="Delete this contact’s conversation history and reset memory? This cannot be undone."
                          confirmLabel="Delete history"
                        >
                          Delete history & reset
                        </SubmitButton>
                      </div>
                    </ActionForm>
                  </div>
                </div>
              </ConversationDisclosure>
            );
          })}
        </div>
      )}
    </>
  );
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "")).toUpperCase();
}

/** Most recently active conversation first (latest message, else creation time). */
function byLatestActivity<
  C extends { created_at: string; recent?: { created_at: string }[] | null },
>(conversations: C[]) {
  // Messages arrive newest first, so the first one is the latest.
  const at = (c: C) => Date.parse(c.recent?.[0]?.created_at ?? c.created_at);
  return [...conversations].sort((a, b) => at(b) - at(a));
}
