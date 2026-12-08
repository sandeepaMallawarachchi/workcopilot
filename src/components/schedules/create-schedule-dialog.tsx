"use client";

import Link from "next/link";
import { CalendarPlus, Info, X } from "lucide-react";
import { useRef } from "react";
import { Button, buttonStyles } from "@/components/ui/button";
import { ScheduleForm } from "@/components/schedules/schedule-form";

type Contact = { id: string; display_name: string; phone: string; ai_access?: boolean };

/**
 * "New schedule" button + modal. Uses the native <dialog> (focus trap, Esc to
 * close, focus returns to the button) and closes itself after a successful save.
 */
export function CreateScheduleDialog({
  contacts,
  prefixes,
  disabled = false,
}: {
  contacts: Contact[];
  prefixes: string[];
  /** e.g. while the scheduled tasks migration hasn't been run. */
  disabled?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  return (
    <>
      <Button onClick={() => dialog.current?.showModal()} disabled={disabled}>
        <CalendarPlus size={16} aria-hidden="true" /> New schedule
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby="new-schedule-title"
        aria-describedby="new-schedule-description"
        onClick={(e) => {
          // Clicking the backdrop (the dialog element itself) closes it.
          if (e.target === e.currentTarget) close();
        }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[min(42rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-surface p-0 text-ink shadow-2xl backdrop:bg-slate-950/60 backdrop:backdrop-blur-sm open:flex open:motion-safe:animate-fade-up"
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
          <div>
            <h2 id="new-schedule-title" className="text-sm font-semibold">
              New schedule
            </h2>
            <p
              id="new-schedule-description"
              className="mt-1 text-xs leading-5 text-muted"
            >
              The assistant runs this request on its own and sends the answer on WhatsApp.
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {contacts.length ? (
            <>
              <p className="mx-5 mt-5 flex items-start gap-2 rounded-xl border border-border bg-canvas px-4 py-3 text-xs leading-6 text-muted sm:mx-6 sm:mt-6">
                <Info
                  size={16}
                  aria-hidden="true"
                  className="mt-1 shrink-0 text-accent"
                />
                Always free: replies are sent only within 24 hours of the contact’s last
                WhatsApp message (no paid template messages). Otherwise they wait and go
                out when the contact next messages the assistant.
              </p>
              <ScheduleForm
                contacts={contacts}
                prefixes={prefixes}
                onSaved={close}
                onCancel={close}
              />
            </>
          ) : (
            <div className="flex flex-col items-center px-6 py-12 text-center">
              <h3 className="text-sm font-semibold">Add a contact first</h3>
              <p className="mt-2 max-w-sm text-xs leading-6 text-muted">
                Schedules send to one of your contacts. Add yourself under Contacts.
              </p>
              <Link href="/contacts" className={buttonStyles({ className: "mt-5" })}>
                Go to Contacts
              </Link>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
