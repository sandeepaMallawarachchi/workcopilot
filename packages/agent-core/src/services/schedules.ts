/**
 * Scheduled tasks: requests the owner schedules for a contact (e.g. a daily
 * "@email PixelPaperKit growth report" at 09:00). Runs use the normal queue,
 * so the contact's access rules apply.
 *
 * Free mode: WhatsApp allows free-form (free) messages only within 24 hours of
 * the contact's last message. Outside that window a paid template would be
 * needed, so scheduled replies wait instead and go out when the contact next
 * writes. They are always readable in the dashboard.
 */

/** Owner's timezone; schedules run in it. */
export const SCHEDULE_TIMEZONE = "Asia/Colombo";

/** Weekdays as stored (0 = Sunday, like Postgres extract(dow)). */
export const WEEKDAYS = [
  { value: 1, short: "Mon", long: "Monday" },
  { value: 2, short: "Tue", long: "Tuesday" },
  { value: 3, short: "Wed", long: "Wednesday" },
  { value: 4, short: "Thu", long: "Thursday" },
  { value: 5, short: "Fri", long: "Friday" },
  { value: 6, short: "Sat", long: "Saturday" },
  { value: 0, short: "Sun", long: "Sunday" },
] as const;

/** Margin under WhatsApp's 24 hours so a reply never lands just after it closes. */
const WINDOW_MS = 23.5 * 3600000;

/** True when a free-form WhatsApp message can be sent to the contact now. */
export function windowOpen(lastInboundAt: string | null | undefined, now = Date.now()) {
  if (!lastInboundAt) return false;
  const at = Date.parse(lastInboundAt);
  return Number.isFinite(at) && now - at < WINDOW_MS;
}

/** When the contact's free window closes (null = closed). */
export function windowClosesAt(
  lastInboundAt: string | null | undefined,
  now = Date.now(),
) {
  return windowOpen(lastInboundAt, now)
    ? new Date(Date.parse(lastInboundAt!) + WINDOW_MS)
    : null;
}

/** First line of a scheduled reply on WhatsApp. */
export function scheduledHeader(name: string | null | undefined) {
  return `⏰ *${(name ?? "").trim() || "Scheduled update"}*`;
}

/** "Every day", "Weekdays", "Mon, Wed, Fri" … plus the time. */
export function describeSchedule(days: number[], time: string) {
  const set = new Set(days);
  const when =
    set.size === 7
      ? "Every day"
      : set.size === 5 && [1, 2, 3, 4, 5].every((d) => set.has(d))
        ? "Weekdays"
        : set.size === 2 && set.has(0) && set.has(6)
          ? "Weekends"
          : WEEKDAYS.filter((d) => set.has(d.value))
              .map((d) => d.short)
              .join(", ");
  return `${when} at ${time.slice(0, 5)}`;
}

export type ScheduleInput = {
  name: string;
  contact_id: string;
  prompt: string;
  run_time: string;
  days: number[];
  enabled: boolean;
};

/** A validation error about one form field (shown under that field). */
export class FieldError extends Error {
  constructor(
    readonly field: string,
    message: string,
  ) {
    super(message);
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Validates the dashboard form. Throws with a readable message. */
export function parseSchedule(form: {
  get(name: string): unknown;
  getAll(name: string): unknown[];
}): ScheduleInput {
  const text = (k: string) => String(form.get(k) ?? "").trim();
  const name = text("name");
  if (!name || name.length > 80)
    throw new FieldError("name", "Give the schedule a name (up to 80 characters).");
  const contact_id = text("contact_id");
  if (!UUID.test(contact_id))
    throw new FieldError("contact_id", "Choose who receives it.");
  const prompt = text("prompt");
  if (!prompt) throw new FieldError("prompt", "Write what the assistant should do.");
  if (prompt.length > 2000)
    throw new FieldError("prompt", "Keep the request under 2,000 characters.");
  const run_time = text("run_time");
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(run_time))
    throw new FieldError("run_time", "Choose a valid time.");
  const days = [
    ...new Set(
      form
        .getAll("days")
        .map(Number)
        .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6),
    ),
  ].sort();
  if (!days.length) throw new FieldError("days", "Pick at least one day.");
  return {
    name,
    contact_id,
    prompt,
    run_time,
    days,
    enabled: form.get("enabled") === "on",
  };
}

export type RunState = "queued" | "delivered" | "waiting" | "failed";

/** One run's outcome from its job and outbox rows. */
export function runState(
  jobStatus: string | null | undefined,
  outbox: { status: string }[],
): RunState {
  if (outbox.some((o) => o.status === "failed" || o.status === "manual_review"))
    return "failed";
  if (jobStatus === "dead" || jobStatus === "manual_review") return "failed";
  if (outbox.some((o) => o.status === "waiting")) return "waiting";
  if (outbox.length && outbox.every((o) => o.status === "sent")) return "delivered";
  return "queued";
}

/** "in 45 min", "in 3 h 20 min", "in 2 days" (null when in the past). */
export function untilText(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return null;
  const minutes = Math.round((Date.parse(iso) - now) / 60000);
  if (!Number.isFinite(minutes) || minutes < 0) return null;
  if (minutes < 1) return "any moment";
  if (minutes < 60) return `in ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `in ${hours} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
  const days = Math.round(hours / 24);
  return `in ${days} day${days === 1 ? "" : "s"}`;
}
