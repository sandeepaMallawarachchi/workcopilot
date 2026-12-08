/** Plain-language audit events for the dashboard (instead of "contacts · update"). */
export type ActivityTone = "positive" | "info" | "danger" | "neutral";

const EVENTS: Record<string, { text: string; tone: ActivityTone }> = {
  "message.accepted": { text: "Request received on WhatsApp", tone: "info" },
  "message.discarded": {
    text: "Voice note ignored (not addressed to the assistant)",
    tone: "neutral",
  },
  "job.completed": { text: "Reply sent", tone: "positive" },
  "job.retry": { text: "Request will be retried", tone: "info" },
  "job.dead": { text: "Request failed", tone: "danger" },
  "job.manual_review": { text: "Delivery needs review", tone: "danger" },
  "contacts.insert": { text: "Contact added", tone: "neutral" },
  "contacts.update": { text: "Contact updated", tone: "neutral" },
  "contacts.delete": { text: "Contact removed", tone: "neutral" },
  "agent_settings.update": { text: "Settings changed", tone: "neutral" },
  "integrations.update": { text: "Integration updated", tone: "neutral" },
  "mailboxes.insert": { text: "Mailbox connected", tone: "neutral" },
  "mailboxes.update": { text: "Mailbox updated", tone: "neutral" },
  "mailboxes.delete": { text: "Mailbox removed", tone: "neutral" },
  "scheduled_tasks.insert": { text: "Schedule created", tone: "neutral" },
  "scheduled_tasks.update": { text: "Schedule changed", tone: "neutral" },
  "scheduled_tasks.delete": { text: "Schedule deleted", tone: "neutral" },
  "task.run": { text: "Scheduled run started", tone: "info" },
  "task.run_now": { text: "Schedule run manually", tone: "info" },
  "task.failed": { text: "Scheduled run failed to start", tone: "danger" },
  "task.delivery_released": { text: "Held scheduled reply sent", tone: "positive" },
  "conversation.history_deleted": {
    text: "Conversation history deleted",
    tone: "neutral",
  },
};

export function describeEvent(event: string): { text: string; tone: ActivityTone } {
  const known = EVENTS[event];
  if (known) return known;
  const text = event.replaceAll("_", " ").replaceAll(".", " · ");
  return { text: text.charAt(0).toUpperCase() + text.slice(1), tone: "neutral" };
}
