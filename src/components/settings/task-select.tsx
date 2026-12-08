"use client";

import { ChevronDown, KeyRound, Lock, Mail, Mic } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { SiGithub, SiGitlab } from "react-icons/si";
import { cn } from "@/lib/utils";
import {
  PROVIDER_NAMES,
  type Task,
  type TaskProvider,
} from "../../../packages/agent-core/src/services/shortcuts";

/** Brand marks for task groups. */
export const PROVIDER_ICONS: Record<TaskProvider, React.ReactNode> = {
  github: <SiGithub size={14} aria-hidden="true" />,
  gitlab: <SiGitlab size={14} color="#FC6D26" aria-hidden="true" />,
  email: <Mail size={14} aria-hidden="true" className="text-accent" />,
};

/** Groups beyond integrations (e.g. the per-contact "Secrets" permission). */
const GROUP_ICONS: Record<string, React.ReactNode> = {
  ...PROVIDER_ICONS,
  secrets: <KeyRound size={14} aria-hidden="true" className="text-danger" />,
  voice: <Mic size={14} aria-hidden="true" className="text-accent" />,
};
const GROUP_NAMES: Record<string, string> = {
  ...PROVIDER_NAMES,
  voice: "Voice",
  secrets: "Secrets",
};

/** A selectable task; `provider` is the group it is listed under. */
export type SelectTask = Omit<Task, "provider"> & {
  provider: TaskProvider | "voice" | "secrets";
};

/** Multi-select of agent tasks, grouped by provider. Lists only `available` tasks. */
export function TaskSelect({
  value,
  onChange,
  available,
  disabled = false,
  allowEmpty = false,
  emptyLabel = "Choose tasks…",
  locked = [],
}: {
  value: string[];
  onChange: (tasks: string[]) => void;
  available: SelectTask[];
  disabled?: boolean;
  /** Shown ticked but not changeable (e.g. covered by "All integrations"). */
  locked?: string[];
  /** An empty selection is valid (e.g. a contact with no integration access). */
  allowEmpty?: boolean;
  emptyLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const listId = useId();
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    // Escape closes and returns focus to the trigger.
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const groups = useMemo(() => {
    const map = new Map<string, SelectTask[]>();
    for (const t of available) map.set(t.provider, [...(map.get(t.provider) ?? []), t]);
    return [...map];
  }, [available]);
  const unavailable = value.filter((id) => !available.some((t) => t.id === id));
  const toggle = (id: string) => {
    if (locked.includes(id)) return;
    onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
  };

  const summary = groups
    .map(([provider, tasks]) => {
      const picked = tasks.filter((t) => value.includes(t.id));
      if (!picked.length) return null;
      return {
        provider,
        text:
          picked.length === tasks.length && tasks.length > 1
            ? `All ${GROUP_NAMES[provider]}`
            : picked.map((t) => t.label).join(", "),
      };
    })
    .filter(Boolean) as { provider: string; text: string }[];

  return (
    <div ref={root} className="relative min-w-0 flex-1">
      <button
        type="button"
        ref={trigger}
        aria-expanded={open}
        aria-controls={listId}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex min-h-11 w-full items-center gap-2 rounded-xl border bg-surface px-3 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          value.length || allowEmpty ? "border-control" : "border-danger",
          "disabled:cursor-not-allowed disabled:opacity-50",
        )}
      >
        <span className="flex min-w-0 flex-1 flex-wrap gap-1.5 py-1.5">
          {summary.length ? (
            summary.map((s) => (
              <span
                key={s.provider}
                className="inline-flex max-w-full items-center gap-1.5 rounded-md bg-accent-soft px-2 py-0.5 text-xs text-ink"
              >
                {GROUP_ICONS[s.provider]}
                <span className="truncate">{s.text}</span>
              </span>
            ))
          ) : (
            <span className="text-muted">{emptyLabel}</span>
          )}
          {unavailable.length > 0 && (
            <span className="rounded-md bg-danger-soft px-2 py-0.5 text-xs text-danger">
              {unavailable.length} unavailable
            </span>
          )}
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={cn("shrink-0 text-muted transition-transform", open && "rotate-180")}
        />
      </button>

      {open && (
        <div
          id={listId}
          className="absolute z-30 mt-1.5 max-h-80 w-full min-w-64 overflow-y-auto overscroll-contain rounded-xl border border-border bg-surface p-1.5 shadow-lg"
        >
          {groups.length === 0 && (
            <p className="px-3 py-2.5 text-xs text-muted">
              Connect GitHub, GitLab or a mailbox in Integrations to choose tasks.
            </p>
          )}
          {groups.map(([provider, tasks]) => {
            const all = tasks.every((t) => value.includes(t.id));
            return (
              <fieldset key={provider} className="py-1 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between px-2.5 py-1.5">
                  <legend className="float-left flex items-center gap-2 text-xs font-semibold text-ink">
                    {GROUP_ICONS[provider]} {GROUP_NAMES[provider]}
                  </legend>
                  {tasks.length > 1 && !tasks.every((t) => locked.includes(t.id)) && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange(
                          all
                            ? value.filter((v) => !tasks.some((t) => t.id === v))
                            : [...new Set([...value, ...tasks.map((t) => t.id)])],
                        )
                      }
                      className="min-h-8 rounded px-1 text-xs font-semibold text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      {all ? "Clear" : "Select all"}
                      <span className="sr-only"> {GROUP_NAMES[provider]}</span>
                    </button>
                  )}
                </div>
                {tasks.map((t) => {
                  const isLocked = locked.includes(t.id);
                  const on = value.includes(t.id) || isLocked;
                  return (
                    <label
                      key={t.id}
                      title={isLocked ? "Included by All integrations" : undefined}
                      className={cn(
                        "flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink has-[:focus-visible]:bg-accent-soft has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-accent",
                        isLocked
                          ? "cursor-default opacity-70"
                          : "cursor-pointer hover:bg-accent-soft",
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={on}
                        disabled={isLocked}
                        onChange={() => toggle(t.id)}
                        className="size-4 shrink-0 cursor-pointer rounded border-control accent-accent disabled:cursor-default"
                      />
                      {t.label}
                      {isLocked && (
                        <span className="ml-auto inline-flex items-center gap-1 text-xs text-muted">
                          <Lock size={12} aria-hidden="true" />
                          <span className="sr-only">Included by All integrations</span>
                        </span>
                      )}
                    </label>
                  );
                })}
              </fieldset>
            );
          })}
        </div>
      )}
    </div>
  );
}
