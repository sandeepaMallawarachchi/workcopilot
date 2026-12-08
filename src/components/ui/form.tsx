"use client";

import {
  Children,
  cloneElement,
  isValidElement,
  useId,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from "react";
import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFieldError } from "@/components/forms/field-errors";

// Control edges use --control (≥3:1 against the card, WCAG 1.4.11); focus is a
// solid 2px outline so it stays visible on any background.
const controlStyles =
  "min-h-11 w-full rounded-xl border border-control bg-surface px-3.5 py-2.5 text-sm font-normal leading-6 text-ink shadow-xs transition placeholder:text-muted/75 hover:border-accent/60 focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-danger aria-invalid:outline-danger";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(controlStyles, className)} {...props} />;
}
export function Select({ className, ...props }: ComponentProps<"select">) {
  return (
    <select className={cn(controlStyles, "cursor-pointer pr-9", className)} {...props} />
  );
}
export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(controlStyles, "min-h-32 resize-y font-mono text-xs", className)}
      {...props}
    />
  );
}

/** Inline error for a field, announced when it appears. */
export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <span
      id={id}
      role="alert"
      className="flex items-start gap-1.5 text-xs leading-5 font-medium text-danger"
    >
      <AlertCircle size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
      {message}
    </span>
  );
}

/** Visual marker for required fields (the control's `required` is announced). */
export function RequiredMark() {
  return (
    <span aria-hidden="true" className="ml-0.5 text-danger">
      *
    </span>
  );
}

/**
 * Label + control + hint. Marks required controls and shows the server's error
 * for this field (from the surrounding ActionForm) under it, linked with
 * aria-describedby / aria-invalid.
 */
export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  const control = Children.toArray(children).find(isValidElement) as
    | ReactElement<{
        name?: string;
        required?: boolean;
        "aria-describedby"?: string;
        "aria-invalid"?: boolean;
      }>
    | undefined;
  const name = control?.props.name;
  const error = useFieldError(name);
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const described = [hint && hintId, error && errorId].filter(Boolean).join(" ");
  return (
    <label
      className={cn("flex flex-col gap-2 text-sm font-semibold text-ink", className)}
    >
      <span>
        {label}
        {control?.props.required && <RequiredMark />}
      </span>
      {Children.map(children, (child) =>
        child === control && control
          ? cloneElement(control, {
              "aria-describedby":
                [control.props["aria-describedby"], described]
                  .filter(Boolean)
                  .join(" ") || undefined,
              "aria-invalid": error ? true : control.props["aria-invalid"],
            })
          : child,
      )}
      <FieldError id={errorId} message={error} />
      {hint && (
        <span id={hintId} className="text-xs font-normal leading-6 text-muted">
          {hint}
        </span>
      )}
    </label>
  );
}
export function Checkbox({
  label,
  ...props
}: ComponentProps<"input"> & { label: string }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-ink">
      <input
        {...props}
        type="checkbox"
        className="size-4.5 shrink-0 cursor-pointer rounded border-control accent-accent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
      />
      <span>{label}</span>
    </label>
  );
}

/** Switch track/knob styles, shared by every on/off control. */
export const switchStyles =
  "peer h-7 w-12 shrink-0 cursor-pointer appearance-none rounded-full border border-control bg-canvas transition checked:border-accent checked:bg-accent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent motion-reduce:transition-none";
export const switchKnobStyles =
  "pointer-events-none absolute top-1 left-1 size-5 rounded-full bg-control shadow-sm transition peer-checked:translate-x-5 peer-checked:bg-on-accent motion-reduce:transition-none";

export function Switch({
  label,
  description,
  ...props
}: ComponentProps<"input"> & { label: string; description: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-6 rounded-xl border border-border bg-canvas p-4">
      <span>
        <span className="block text-sm font-semibold text-ink">{label}</span>
        <span className="mt-1 block text-xs leading-6 text-muted">{description}</span>
      </span>
      <span className="relative inline-flex shrink-0">
        <input {...props} type="checkbox" role="switch" className={switchStyles} />
        <span aria-hidden="true" className={switchKnobStyles} />
      </span>
    </label>
  );
}
