import { describe, it, expect } from "vitest";
import {
  describeSchedule,
  parseSchedule,
  runState,
  scheduledHeader,
  windowClosesAt,
  windowOpen,
} from "../packages/agent-core/src/services/schedules";

const form = (values: Record<string, string | string[]>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(values))
    for (const item of Array.isArray(v) ? v : [v]) data.append(k, item);
  return data;
};
const valid = {
  name: "PixelPaperKit daily report",
  contact_id: "11111111-2222-3333-4444-555555555555",
  prompt: "@email summarize today's PixelPaperKit Daily Growth Report",
  run_time: "09:00",
  days: ["1", "2", "3", "4", "5", "0", "6"],
  enabled: "on",
};

describe("scheduled tasks", () => {
  it("validates the dashboard form", () => {
    expect(parseSchedule(form(valid))).toEqual({
      name: "PixelPaperKit daily report",
      contact_id: valid.contact_id,
      prompt: valid.prompt,
      run_time: "09:00",
      days: [0, 1, 2, 3, 4, 5, 6],
      enabled: true,
    });
    expect(parseSchedule(form({ ...valid, enabled: "" })).enabled).toBe(false);
    expect(() => parseSchedule(form({ ...valid, days: [] }))).toThrow("at least one day");
    expect(() => parseSchedule(form({ ...valid, days: ["9"] }))).toThrow("day");
    expect(() => parseSchedule(form({ ...valid, run_time: "25:00" }))).toThrow("time");
    expect(() => parseSchedule(form({ ...valid, contact_id: "x" }))).toThrow(
      "who receives",
    );
    expect(() => parseSchedule(form({ ...valid, prompt: " " }))).toThrow("assistant");
  });
  it("describes schedules in plain words", () => {
    expect(describeSchedule([0, 1, 2, 3, 4, 5, 6], "09:00:00")).toBe(
      "Every day at 09:00",
    );
    expect(describeSchedule([1, 2, 3, 4, 5], "08:30")).toBe("Weekdays at 08:30");
    expect(describeSchedule([0, 6], "10:00")).toBe("Weekends at 10:00");
    expect(describeSchedule([5, 1, 3], "18:00")).toBe("Mon, Wed, Fri at 18:00");
    expect(scheduledHeader("Daily report")).toBe("⏰ *Daily report*");
    expect(scheduledHeader(null)).toBe("⏰ *Scheduled update*");
  });
  it("sends for free only inside WhatsApp's 24-hour window", () => {
    const now = Date.parse("2026-12-08T09:00:00Z");
    const hoursAgo = (h: number) => new Date(now - h * 3600000).toISOString();
    expect(windowOpen(hoursAgo(2), now)).toBe(true);
    expect(windowOpen(hoursAgo(23), now)).toBe(true);
    // A margin before Meta's 24 hours so a send never lands just after it closes.
    expect(windowOpen(hoursAgo(23.6), now)).toBe(false);
    expect(windowOpen(null, now)).toBe(false);
    expect(windowOpen("not a date", now)).toBe(false);
    expect(windowClosesAt(hoursAgo(1), now)?.toISOString()).toBe(
      new Date(now + 22.5 * 3600000).toISOString(),
    );
    expect(windowClosesAt(hoursAgo(30), now)).toBeNull();
  });
  it("summarizes a run from its job and deliveries", () => {
    expect(runState("queued", [])).toBe("queued");
    expect(runState("completed", [{ status: "sent" }, { status: "sent" }])).toBe(
      "delivered",
    );
    expect(runState("completed", [{ status: "waiting" }])).toBe("waiting");
    expect(runState("retry", [{ status: "pending" }])).toBe("queued");
    expect(runState("completed", [{ status: "failed" }])).toBe("failed");
    expect(runState("dead", [])).toBe("failed");
  });
});

describe("schedule wording", () => {
  it("says how long until the next run", async () => {
    const { untilText } = await import("../packages/agent-core/src/services/schedules");
    const now = Date.parse("2026-12-08T06:30:00Z");
    const at = (min: number) => new Date(now + min * 60000).toISOString();
    expect(untilText(at(45), now)).toBe("in 45 min");
    expect(untilText(at(200), now)).toBe("in 3 h 20 min");
    expect(untilText(at(120), now)).toBe("in 2 h");
    expect(untilText(at(60 * 50), now)).toBe("in 2 days");
    expect(untilText(at(-5), now)).toBeNull();
    expect(untilText(null, now)).toBeNull();
  });
});
