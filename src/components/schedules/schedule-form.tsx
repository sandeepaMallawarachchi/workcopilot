"use client";

import { useId, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  Input,
  RequiredMark,
  Select,
  Switch,
  Textarea,
} from "@/components/ui/form";
import { useFieldError } from "@/components/forms/field-errors";
import { saveSchedule } from "@/app/(dashboard)/schedules/actions";
import { cn } from "@/lib/utils";
import {
  WEEKDAYS,
  describeSchedule,
} from "../../../packages/agent-core/src/services/schedules";

export type ScheduleDefaults = {
  id?: string;
  name: string;
  contact_id: string;
  prompt: string;
  run_time: string;
  days: number[];
  enabled: boolean;
};

const PRESETS = [
  { label: "Every day", days: [0, 1, 2, 3, 4, 5, 6] },
  { label: "Weekdays", days: [1, 2, 3, 4, 5] },
  { label: "Weekends", days: [0, 6] },
];

/** Create / edit form for a scheduled task. */
export function ScheduleForm({
  contacts,
  prefixes,
  defaults,
  onSaved,
  onCancel,
}: {
  contacts: { id: string; display_name: string; phone: string; ai_access?: boolean }[];
  /** Main prefix and shortcuts, offered as quick inserts. */
  prefixes: string[];
  defaults?: ScheduleDefaults;
  /** Called after a successful save (e.g. to close a modal). */
  onSaved?: () => void;
  /** When given, a Cancel button is shown next to submit. */
  onCancel?: () => void;
}) {
  const editing = Boolean(defaults?.id);
  const [days, setDays] = useState<number[]>(defaults?.days ?? [0, 1, 2, 3, 4, 5, 6]);
  const [time, setTime] = useState(defaults?.run_time?.slice(0, 5) ?? "09:00");
  const [prompt, setPrompt] = useState(defaults?.prompt ?? "");
  const [contactId, setContactId] = useState(defaults?.contact_id ?? "");
  const chosen = contacts.find((c) => c.id === contactId);
  const toggle = (d: number) =>
    setDays((now) => (now.includes(d) ? now.filter((x) => x !== d) : [...now, d]));
  const same = (a: number[], b: number[]) =>
    a.length === b.length && a.every((d) => b.includes(d));
  const insertPrefix = (p: string) =>
    setPrompt((now) => `${p} ${now.replace(/^@[a-zA-Z]{1,12}\s*/, "")}`);

  return (
    <ActionForm
      action={saveSchedule}
      successMessage={editing ? "Schedule saved." : "Schedule created."}
      resetOnSuccess={!editing}
      feedback={onSaved ? "dialog" : "inline"}
      onSuccess={() => {
        if (!editing) {
          setDays([0, 1, 2, 3, 4, 5, 6]);
          setTime("09:00");
          setPrompt("");
          setContactId("");
        }
        onSaved?.();
      }}
      className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6"
    >
      {defaults?.id && <input type="hidden" name="id" value={defaults.id} />}
      <Field label="Name" hint="Shown as the first line of the WhatsApp message.">
        <Input
          name="name"
          required
          maxLength={80}
          defaultValue={defaults?.name}
          placeholder="PixelPaperKit daily report"
        />
      </Field>
      <Field label="Send to" hint="The contact's access rules apply to every run.">
        <Select
          name="contact_id"
          required
          value={contactId}
          onChange={(e) => setContactId(e.target.value)}
        >
          <option value="" disabled>
            Choose a contact…
          </option>
          {contacts.map((c) => (
            <option key={c.id} value={c.id}>
              {c.display_name} · {c.phone}
            </option>
          ))}
        </Select>
        {chosen && chosen.ai_access === false && (
          <span className="flex items-start gap-1.5 text-xs leading-5 font-medium text-danger">
            <TriangleAlert size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
            {chosen.display_name} isn’t allowed to use the AI, so runs won’t start. Turn
            on “Allow AI” under Contacts.
          </span>
        )}
      </Field>

      <div className="flex flex-col gap-2 sm:col-span-2">
        <Field
          label="What should the assistant do?"
          hint="Written like a WhatsApp message. Start with a shortcut to limit the tools it uses."
        >
          <Textarea
            name="prompt"
            required
            maxLength={2000}
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className="min-h-24 font-sans text-sm"
            placeholder="@email Summarize today's PixelPaperKit Daily Growth Report from my personal mailbox: key numbers and anything unusual."
          />
        </Field>
        {prefixes.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted">Start with:</span>
            {prefixes.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => insertPrefix(p)}
                className={cn(
                  "rounded-md border px-2 py-0.5 font-mono text-xs transition focus-visible:outline-2 focus-visible:outline-accent",
                  prompt.toLowerCase().startsWith(p.toLowerCase() + " ")
                    ? "border-accent/40 bg-accent-soft text-accent"
                    : "border-border bg-canvas text-muted hover:text-ink",
                )}
              >
                {p}
              </button>
            ))}
          </div>
        )}
      </div>

      <Field label="Time" hint="Sri Lanka time (Asia/Colombo).">
        <Input
          type="time"
          name="run_time"
          required
          value={time}
          onChange={(e) => setTime(e.target.value)}
        />
      </Field>

      <DaysFieldset>
        <div className="flex flex-wrap gap-1.5">
          {WEEKDAYS.map((d) => (
            <label
              key={d.value}
              className="min-h-10 min-w-11 cursor-pointer rounded-lg border border-control bg-surface px-2.5 py-2.5 text-center text-xs font-semibold text-muted transition select-none has-[:checked]:border-accent/40 has-[:checked]:bg-accent-soft has-[:checked]:text-accent has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent motion-reduce:transition-none"
            >
              <input
                type="checkbox"
                name="days"
                value={d.value}
                checked={days.includes(d.value)}
                onChange={() => toggle(d.value)}
                aria-label={d.long}
                className="sr-only"
              />
              {d.short}
            </label>
          ))}
        </div>
        <div className="flex flex-wrap gap-3 text-xs">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setDays(p.days)}
              aria-pressed={same(days, p.days)}
              className="min-h-8 rounded px-1 font-semibold text-muted hover:text-accent focus-visible:outline-2 focus-visible:outline-accent aria-pressed:text-accent aria-pressed:underline aria-pressed:underline-offset-4"
            >
              {p.label}
            </button>
          ))}
        </div>
      </DaysFieldset>

      <div className="sm:col-span-2">
        <Switch
          name="enabled"
          label="Active"
          description={
            days.length
              ? `${describeSchedule(days, time || "09:00")}. Paused schedules keep their settings and history.`
              : "Pick at least one day."
          }
          defaultChecked={defaults?.enabled ?? true}
        />
      </div>

      <div
        className={
          onCancel
            ? "flex justify-end gap-2 border-t border-border pt-4 sm:col-span-2"
            : "sm:col-span-2"
        }
      >
        {onCancel && (
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <SubmitButton pendingLabel="Saving…" disabled={!days.length}>
          {editing ? "Save schedule" : "Create schedule"}
        </SubmitButton>
      </div>
    </ActionForm>
  );
}

/** The weekday group, with the server's "days" error under it. */
function DaysFieldset({ children }: { children: React.ReactNode }) {
  const error = useFieldError("days");
  const id = useId();
  return (
    <fieldset
      className="flex flex-col gap-2"
      aria-describedby={error ? id : undefined}
      aria-invalid={error ? true : undefined}
    >
      <legend className="mb-2 text-sm font-semibold text-ink">
        Days
        <RequiredMark />
      </legend>
      {children}
      <FieldError id={id} message={error} />
    </fieldset>
  );
}
