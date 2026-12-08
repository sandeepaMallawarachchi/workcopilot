"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { service } from "@/lib/supabase/server";
import type { FormActionResult } from "@/lib/types/form";
import {
  FieldError,
  parseSchedule,
} from "../../../../packages/agent-core/src/services/schedules";

const idSchema = z.uuid();
const failed = (message: string): FormActionResult => ({ ok: false, message });

/** The contact must belong to this workspace. */
async function ownsContact(workspace: string, contactId: string) {
  const { data } = await service()
    .from("contacts")
    .select("id")
    .eq("workspace_id", workspace)
    .eq("id", contactId)
    .maybeSingle();
  return Boolean(data);
}

/** Creates a schedule, or updates it when the form carries an id. */
export async function saveSchedule(form: FormData): Promise<FormActionResult> {
  const { workspace } = await requireAdmin();
  let input;
  try {
    input = parseSchedule(form);
  } catch (e) {
    return {
      ok: false,
      field: e instanceof FieldError ? e.field : undefined,
      message: e instanceof Error ? e.message : "Check the schedule.",
    };
  }
  if (!(await ownsContact(workspace, input.contact_id)))
    return {
      ok: false,
      field: "contact_id",
      message: "Choose a contact from your list.",
    };
  const rawId = form.get("id");
  const db = service();
  if (rawId) {
    const id = idSchema.safeParse(rawId);
    if (!id.success) return failed("Schedule not found.");
    const { error, count } = await db
      .from("scheduled_tasks")
      .update(input, { count: "exact" })
      .eq("id", id.data)
      .eq("workspace_id", workspace);
    if (error || !count) return failed("The schedule could not be saved.");
  } else {
    const { error } = await db
      .from("scheduled_tasks")
      .insert({ ...input, workspace_id: workspace });
    if (error)
      return failed(
        /scheduled_tasks/.test(error.message)
          ? "Run the scheduled tasks migration (202612080001_scheduled_tasks.sql) in Supabase first."
          : "The schedule could not be saved.",
      );
  }
  revalidatePath("/schedules", "layout");
  return { ok: true, message: rawId ? "Schedule saved." : "Schedule created." };
}

export async function setScheduleEnabled(form: FormData): Promise<FormActionResult> {
  const { workspace } = await requireAdmin();
  const id = idSchema.safeParse(form.get("id"));
  if (!id.success) return failed("Schedule not found.");
  const enabled = form.get("enabled") === "true";
  const { error } = await service()
    .from("scheduled_tasks")
    .update({ enabled })
    .eq("id", id.data)
    .eq("workspace_id", workspace);
  if (error) return failed("The schedule could not be updated.");
  revalidatePath("/schedules", "layout");
  return { ok: true, message: enabled ? "Schedule resumed." : "Schedule paused." };
}

export async function deleteSchedule(form: FormData): Promise<FormActionResult> {
  const { workspace } = await requireAdmin();
  const id = idSchema.safeParse(form.get("id"));
  if (!id.success) return failed("Schedule not found.");
  const { error } = await service()
    .from("scheduled_tasks")
    .delete()
    .eq("id", id.data)
    .eq("workspace_id", workspace);
  if (error) return failed("The schedule could not be deleted.");
  revalidatePath("/schedules", "layout");
  if (form.get("redirect") === "list") redirect("/schedules");
  return { ok: true, message: "Schedule deleted." };
}

const RUN_RESULTS: Record<string, FormActionResult> = {
  queued: {
    ok: true,
    message: "Running now. The result appears under Recent runs in a minute.",
  },
  disabled: {
    ok: false,
    message: "The assistant is paused. Turn it on in Settings first.",
  },
  unauthorized: {
    ok: false,
    message: "This contact is inactive or not allowed to use the AI. Check Contacts.",
  },
  not_found: { ok: false, message: "Schedule not found." },
  empty_or_too_long: { ok: false, message: "The request is empty after its prefix." },
};

/** "Run now": queues one run immediately, without changing the schedule. */
export async function runScheduleNow(form: FormData): Promise<FormActionResult> {
  const { workspace, user } = await requireAdmin();
  const id = idSchema.safeParse(form.get("id"));
  if (!id.success) return failed("Schedule not found.");
  const db = service();
  const { data: task } = await db
    .from("scheduled_tasks")
    .select("id")
    .eq("id", id.data)
    .eq("workspace_id", workspace)
    .maybeSingle();
  if (!task) return failed("Schedule not found.");
  const { data, error } = await db.rpc("enqueue_task", {
    p_task: id.data,
    p_actor: user.id,
  });
  if (error) return failed("The run could not be started.");
  revalidatePath("/schedules", "layout");
  return RUN_RESULTS[String(data)] ?? failed("The run could not be started.");
}
