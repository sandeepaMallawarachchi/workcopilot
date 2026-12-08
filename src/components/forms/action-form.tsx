"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type ComponentProps,
} from "react";
import { createPortal, useFormStatus } from "react-dom";
import { AlertCircle, CheckCircle2, LoaderCircle, TriangleAlert, X } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { FieldErrorsContext } from "@/components/forms/field-errors";
import { cn } from "@/lib/utils";
import type { FormAction } from "@/lib/types/form";

const PendingContext = createContext<{
  pending: boolean;
  submitter: string | null;
} | null>(null);

type Feedback = { ok: boolean; message: string };

type ActionFormProps = Omit<ComponentProps<"form">, "action" | "onSubmit"> & {
  action: FormAction;
  successMessage?: string;
  resetOnSuccess?: boolean;
  /** Called after a successful submit (e.g. to close a dialog). */
  onSuccess?: () => void;
  /**
   * "inline" (default) shows the result under the form. "toast" shows it in a
   * short-lived notice instead, for small forms in button rows and cards where
   * an inline message would squeeze the layout. "dialog" is for forms in a
   * modal that closes on success: errors stay inline in the modal, and the
   * success notice is a toast on the page, so it outlives the closed modal.
   */
  feedback?: "inline" | "toast" | "dialog";
};

const FAILURE =
  "We couldn’t save that change. Check your entries and connection, then try again. Your entries have been kept.";

/** Preserves values on failure and announces the result without navigating away. */
export function ActionForm({
  action,
  successMessage = "Changes saved.",
  resetOnSuccess = false,
  onSuccess,
  feedback: mode = "inline",
  children,
  className,
  ...props
}: ActionFormProps) {
  const [pending, startTransition] = useTransition();
  const [submitter, setSubmitter] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const formRef = useRef<HTMLFormElement>(null);
  const dismiss = useCallback(() => setFeedback(null), []);

  // A field error moves focus to that field (where its message is shown).
  useEffect(() => {
    const [name] = Object.keys(fieldErrors);
    if (!name) return;
    const control = formRef.current?.elements.namedItem(name);
    const target = control instanceof RadioNodeList ? control[0] : control;
    if (target instanceof HTMLElement) target.focus();
  }, [fieldErrors]);

  return (
    <PendingContext.Provider value={{ pending, submitter }}>
      <FieldErrorsContext.Provider value={fieldErrors}>
        <form
          {...props}
          ref={formRef}
          action={async (data) => {
            await action(data);
          }}
          className={className}
          aria-busy={pending}
          onInput={(event) => {
            // Editing a field clears its error.
            const name = (event.target as HTMLInputElement).name;
            if (name && fieldErrors[name])
              setFieldErrors((now) => {
                const next = { ...now };
                delete next[name];
                return next;
              });
          }}
          onSubmit={(event) => {
            event.preventDefault();
            if (pending) return;
            const form = event.currentTarget;
            const button = (event.nativeEvent as SubmitEvent).submitter;
            const data = new FormData(form, button);
            setSubmitter(button instanceof HTMLButtonElement ? button.value : null);
            setFeedback(null);
            setFieldErrors({});
            startTransition(async () => {
              try {
                const result = await action(data);
                if (result && !result.ok) {
                  if (result.field && form.elements.namedItem(result.field))
                    setFieldErrors({ [result.field]: result.message });
                  else setFeedback(result);
                  return;
                }
                if (resetOnSuccess) form.reset();
                setFeedback({ ok: true, message: result?.message ?? successMessage });
                onSuccess?.();
              } catch {
                setFeedback({ ok: false, message: FAILURE });
              }
            });
          }}
        >
          <fieldset disabled={pending} className="contents">
            {children}
          </fieldset>
          {mode === "toast" ? (
            <Toast feedback={feedback} onDismiss={dismiss} />
          ) : mode === "dialog" && feedback?.ok ? (
            createPortal(<Toast feedback={feedback} onDismiss={dismiss} />, document.body)
          ) : (
            /* col-span-full: span every column when the form uses a grid layout */
            <div aria-live="polite" aria-atomic="true" className="col-span-full w-full">
              {feedback && (
                <p
                  role={feedback.ok ? "status" : "alert"}
                  className={cn(
                    "mt-4 flex items-start gap-2 rounded-xl border px-4 py-3 text-xs leading-6",
                    feedback.ok
                      ? "border-accent/15 bg-accent-soft text-accent"
                      : "border-danger/20 bg-danger-soft text-danger",
                  )}
                >
                  {feedback.ok ? (
                    <CheckCircle2
                      size={16}
                      aria-hidden="true"
                      className="mt-1 shrink-0"
                    />
                  ) : (
                    <AlertCircle size={16} aria-hidden="true" className="mt-1 shrink-0" />
                  )}
                  {feedback.message}
                </p>
              )}
            </div>
          )}
        </form>
      </FieldErrorsContext.Provider>
    </PendingContext.Provider>
  );
}

/** Bottom-corner notice: success fades after 4 s, errors after 10 s or on close. */
function Toast({
  feedback,
  onDismiss,
}: {
  feedback: Feedback | null;
  onDismiss: () => void;
}) {
  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(onDismiss, feedback.ok ? 4000 : 10000);
    return () => clearTimeout(timer);
  }, [feedback, onDismiss]);
  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 flex justify-center sm:inset-x-auto sm:right-6 sm:bottom-6"
    >
      {feedback && (
        <p
          role={feedback.ok ? "status" : "alert"}
          className={cn(
            "pointer-events-auto flex max-w-sm items-start gap-2 rounded-xl border py-3 pr-2 pl-4 text-xs leading-6 shadow-lg motion-safe:animate-fade-up",
            feedback.ok
              ? "border-accent/20 bg-surface text-ink"
              : "border-danger/30 bg-danger-soft text-danger",
          )}
        >
          {feedback.ok ? (
            <CheckCircle2
              size={16}
              aria-hidden="true"
              className="mt-1 shrink-0 text-accent"
            />
          ) : (
            <AlertCircle size={16} aria-hidden="true" className="mt-1 shrink-0" />
          )}
          <span className="flex-1">{feedback.message}</span>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss"
            className="grid size-7 shrink-0 place-items-center rounded-lg text-muted hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </p>
      )}
    </div>
  );
}

export function SubmitButton({
  children,
  pendingLabel = "Saving…",
  confirmMessage,
  confirmLabel = "Confirm",
  ...props
}: ButtonProps & {
  pendingLabel?: string;
  /** Asks first, in a dialog, before submitting (for destructive actions). */
  confirmMessage?: string;
  /** Label of the dialog's confirm button, e.g. "Delete". */
  confirmLabel?: string;
}) {
  const formStatus = useFormStatus();
  const local = useContext(PendingContext);
  const button = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pending = local?.pending ?? formStatus.pending;
  const active =
    pending &&
    (!props.name ||
      local?.submitter === String(props.value) ||
      (!local && formStatus.data?.get(props.name) === props.value));
  const danger = props.variant === "danger";
  return (
    <>
      <Button
        {...props}
        ref={button}
        type="submit"
        disabled={pending || props.disabled}
        aria-busy={active}
        onClick={(event) => {
          props.onClick?.(event);
          if (event.defaultPrevented || !confirmMessage) return;
          event.preventDefault();
          dialog.current?.showModal();
        }}
      >
        {active && (
          <LoaderCircle
            aria-hidden="true"
            size={16}
            className="animate-spin motion-reduce:animate-none"
          />
        )}
        {active ? pendingLabel : children}
      </Button>
      {confirmMessage && (
        <dialog
          ref={dialog}
          aria-labelledby={titleId}
          onClick={(e) => {
            if (e.target === e.currentTarget) dialog.current?.close();
          }}
          className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl border border-border bg-surface p-0 text-ink shadow-2xl backdrop:bg-slate-950/60 backdrop:backdrop-blur-sm open:motion-safe:animate-fade-up"
        >
          <div className="flex gap-3 p-5 sm:p-6">
            {danger && (
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-danger-soft text-danger">
                <TriangleAlert size={18} aria-hidden="true" />
              </span>
            )}
            <div>
              <h2 id={titleId} className="text-sm font-semibold">
                {danger ? "Are you sure?" : "Please confirm"}
              </h2>
              <p className="mt-1.5 text-sm leading-6 text-muted">{confirmMessage}</p>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-border px-5 py-4 sm:px-6">
            <Button
              variant="secondary"
              size="small"
              autoFocus
              onClick={() => dialog.current?.close()}
            >
              Cancel
            </Button>
            <Button
              variant={danger ? "danger" : "primary"}
              size="small"
              onClick={() => {
                dialog.current?.close();
                // Submits with this button as the submitter (keeps name/value).
                button.current?.form?.requestSubmit(button.current);
              }}
            >
              {confirmLabel}
            </Button>
          </div>
        </dialog>
      )}
    </>
  );
}
