import {
  normalizeMessagingRecipients,
  sendCustomerMessages,
  type CustomerMessageChannel,
  type CustomerMessageRecipient,
} from "@/lib/admin/customer-messaging";
import { createServiceRoleClient } from "@/lib/supabase/server";

export type CustomerMessageScheduleStatus =
  | "scheduled"
  | "sending"
  | "sent"
  | "failed"
  | "cancelled";

export type CustomerMessageScheduleRow = {
  id: string;
  channel: CustomerMessageChannel;
  subject: string;
  message: string;
  recipients: CustomerMessageRecipient[];
  respect_promo_opt_out: boolean;
  scheduled_for: string;
  status: CustomerMessageScheduleStatus;
  result_summary: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  sent_at: string | null;
};

const MIN_LEAD_MS = 60_000;

function asRecipients(raw: unknown): CustomerMessageRecipient[] {
  if (!Array.isArray(raw)) return [];
  return normalizeMessagingRecipients(
    raw as Array<{
      id?: string | null;
      email?: string | null;
      phone?: string | null;
      fullName?: string | null;
      full_name?: string | null;
    }>
  );
}

function mapRow(row: Record<string, unknown>): CustomerMessageScheduleRow {
  return {
    id: String(row.id),
    channel: row.channel as CustomerMessageChannel,
    subject: typeof row.subject === "string" ? row.subject : "",
    message: typeof row.message === "string" ? row.message : "",
    recipients: asRecipients(row.recipients),
    respect_promo_opt_out: row.respect_promo_opt_out !== false,
    scheduled_for: String(row.scheduled_for),
    status: row.status as CustomerMessageScheduleStatus,
    result_summary:
      typeof row.result_summary === "string" ? row.result_summary : null,
    created_by: typeof row.created_by === "string" ? row.created_by : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    sent_at: typeof row.sent_at === "string" ? row.sent_at : null,
  };
}

export function parseScheduleFor(raw: unknown, nowMs = Date.now()): Date {
  if (typeof raw !== "string" || !raw.trim()) {
    throw new Error("scheduledFor is required.");
  }
  const when = new Date(raw.trim());
  if (Number.isNaN(when.getTime())) {
    throw new Error("scheduledFor must be a valid date/time.");
  }
  if (when.getTime() < nowMs + MIN_LEAD_MS) {
    throw new Error("Schedule time must be at least 1 minute in the future.");
  }
  return when;
}

export function assertScheduleEditable(
  row: Pick<CustomerMessageScheduleRow, "status" | "scheduled_for">,
  nowMs = Date.now()
): void {
  if (row.status !== "scheduled") {
    throw new Error("Only upcoming scheduled messages can be changed.");
  }
  if (new Date(row.scheduled_for).getTime() <= nowMs) {
    throw new Error("This message is due or overdue and can no longer be edited.");
  }
}

export function validateScheduleContent(opts: {
  channel: CustomerMessageChannel;
  subject?: string;
  message: string;
  recipients: CustomerMessageRecipient[];
}): { subject: string; message: string } {
  const message = opts.message.trim();
  if (!message) throw new Error("Message is required.");
  if (message.length > 4000) throw new Error("Message is too long (max 4000 characters).");
  const subject = (opts.subject ?? "").trim();
  if ((opts.channel === "email" || opts.channel === "both") && !subject) {
    throw new Error("Subject is required for email.");
  }
  if (!opts.recipients.length) throw new Error("At least one recipient is required.");
  return { subject, message };
}

export async function listCustomerMessageSchedules(opts?: {
  includePast?: boolean;
  limit?: number;
}): Promise<CustomerMessageScheduleRow[]> {
  const limit = Math.min(Math.max(opts?.limit ?? 50, 1), 100);
  const service = createServiceRoleClient();
  let query = service
    .from("customer_message_schedules")
    .select(
      "id, channel, subject, message, recipients, respect_promo_opt_out, scheduled_for, status, result_summary, created_by, created_at, updated_at, sent_at"
    )
    .order("scheduled_for", { ascending: true })
    .limit(limit);

  if (!opts?.includePast) {
    query = query.eq("status", "scheduled");
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => mapRow(row as Record<string, unknown>));
}

export async function getCustomerMessageSchedule(
  id: string
): Promise<CustomerMessageScheduleRow | null> {
  const service = createServiceRoleClient();
  const { data, error } = await service
    .from("customer_message_schedules")
    .select(
      "id, channel, subject, message, recipients, respect_promo_opt_out, scheduled_for, status, result_summary, created_by, created_at, updated_at, sent_at"
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return mapRow(data as Record<string, unknown>);
}

export async function createCustomerMessageSchedule(opts: {
  recipients: CustomerMessageRecipient[];
  channel: CustomerMessageChannel;
  subject?: string;
  message: string;
  scheduledFor: string;
  respectPromoOptOut?: boolean;
  actorId: string;
}): Promise<CustomerMessageScheduleRow> {
  const { subject, message } = validateScheduleContent(opts);
  const when = parseScheduleFor(opts.scheduledFor);
  const service = createServiceRoleClient();
  const nowIso = new Date().toISOString();
  const { data, error } = await service
    .from("customer_message_schedules")
    .insert({
      channel: opts.channel,
      subject,
      message,
      recipients: opts.recipients,
      respect_promo_opt_out: opts.respectPromoOptOut !== false,
      scheduled_for: when.toISOString(),
      status: "scheduled",
      created_by: opts.actorId,
      created_at: nowIso,
      updated_at: nowIso,
    })
    .select(
      "id, channel, subject, message, recipients, respect_promo_opt_out, scheduled_for, status, result_summary, created_by, created_at, updated_at, sent_at"
    )
    .single();
  if (error) throw new Error(error.message);
  return mapRow(data as Record<string, unknown>);
}

export async function updateCustomerMessageSchedule(opts: {
  id: string;
  recipients?: CustomerMessageRecipient[];
  channel?: CustomerMessageChannel;
  subject?: string;
  message?: string;
  scheduledFor?: string;
  respectPromoOptOut?: boolean;
}): Promise<CustomerMessageScheduleRow> {
  const existing = await getCustomerMessageSchedule(opts.id);
  if (!existing) throw new Error("Scheduled message not found.");
  assertScheduleEditable(existing);

  const channel = opts.channel ?? existing.channel;
  const recipients = opts.recipients ?? existing.recipients;
  const { subject, message } = validateScheduleContent({
    channel,
    subject: opts.subject ?? existing.subject,
    message: opts.message ?? existing.message,
    recipients,
  });
  const scheduledFor = opts.scheduledFor
    ? parseScheduleFor(opts.scheduledFor).toISOString()
    : existing.scheduled_for;

  const service = createServiceRoleClient();
  const { data, error } = await service
    .from("customer_message_schedules")
    .update({
      channel,
      subject,
      message,
      recipients,
      respect_promo_opt_out:
        opts.respectPromoOptOut !== undefined
          ? opts.respectPromoOptOut
          : existing.respect_promo_opt_out,
      scheduled_for: scheduledFor,
      updated_at: new Date().toISOString(),
    })
    .eq("id", opts.id)
    .eq("status", "scheduled")
    .select(
      "id, channel, subject, message, recipients, respect_promo_opt_out, scheduled_for, status, result_summary, created_by, created_at, updated_at, sent_at"
    )
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) throw new Error("Scheduled message could not be updated.");
  return mapRow(data as Record<string, unknown>);
}

export async function cancelCustomerMessageSchedule(
  id: string
): Promise<CustomerMessageScheduleRow> {
  const existing = await getCustomerMessageSchedule(id);
  if (!existing) throw new Error("Scheduled message not found.");
  assertScheduleEditable(existing);

  const service = createServiceRoleClient();
  const { data, error } = await service
    .from("customer_message_schedules")
    .update({
      status: "cancelled",
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("status", "scheduled")
    .select(
      "id, channel, subject, message, recipients, respect_promo_opt_out, scheduled_for, status, result_summary, created_by, created_at, updated_at, sent_at"
    )
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) throw new Error("Scheduled message could not be cancelled.");
  return mapRow(data as Record<string, unknown>);
}

export async function deleteCustomerMessageSchedule(id: string): Promise<void> {
  const existing = await getCustomerMessageSchedule(id);
  if (!existing) throw new Error("Scheduled message not found.");
  assertScheduleEditable(existing);

  const service = createServiceRoleClient();
  const { error } = await service
    .from("customer_message_schedules")
    .delete()
    .eq("id", id)
    .eq("status", "scheduled");
  if (error) throw new Error(error.message);
}

/**
 * Claim and send due schedules. Safe for concurrent cron ticks via status transition.
 */
export async function dispatchDueCustomerMessageSchedules(opts?: {
  limit?: number;
  nowIso?: string;
}): Promise<{
  claimed: number;
  sent: number;
  failed: number;
  results: Array<{ id: string; status: "sent" | "failed"; summary: string }>;
}> {
  const limit = Math.min(Math.max(opts?.limit ?? 10, 1), 25);
  const nowIso = opts?.nowIso ?? new Date().toISOString();
  const service = createServiceRoleClient();

  const { data: due, error: dueError } = await service
    .from("customer_message_schedules")
    .select("id")
    .eq("status", "scheduled")
    .lte("scheduled_for", nowIso)
    .order("scheduled_for", { ascending: true })
    .limit(limit);

  if (dueError) throw new Error(dueError.message);

  const results: Array<{ id: string; status: "sent" | "failed"; summary: string }> = [];
  let sent = 0;
  let failed = 0;
  let claimed = 0;

  for (const row of due ?? []) {
    const id = String((row as { id: string }).id);
    const { data: claimedRow, error: claimError } = await service
      .from("customer_message_schedules")
      .update({ status: "sending", updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("status", "scheduled")
      .select(
        "id, channel, subject, message, recipients, respect_promo_opt_out, scheduled_for, status, created_by"
      )
      .maybeSingle();

    if (claimError) throw new Error(claimError.message);
    if (!claimedRow) continue;
    claimed += 1;

    const schedule = mapRow(claimedRow as Record<string, unknown>);
    try {
      const sendResult = await sendCustomerMessages({
        recipients: schedule.recipients,
        channel: schedule.channel,
        subject: schedule.subject,
        message: schedule.message,
        actorId: schedule.created_by ?? "cron",
        respectPromoOptOut: schedule.respect_promo_opt_out,
      });
      const status: "sent" | "failed" =
        sendResult.sent > 0 || sendResult.failed === 0 ? "sent" : "failed";
      const summary = sendResult.summary;
      await service
        .from("customer_message_schedules")
        .update({
          status,
          result_summary: summary,
          result_payload: {
            sent: sendResult.sent,
            failed: sendResult.failed,
            skipped: sendResult.skipped,
            email: sendResult.email,
            sms: sendResult.sms,
            campaignId: sendResult.campaignId,
          },
          sent_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", id);
      if (status === "sent") sent += 1;
      else failed += 1;
      results.push({ id, status, summary });
    } catch (e) {
      const summary = e instanceof Error ? e.message : "Dispatch failed";
      await service
        .from("customer_message_schedules")
        .update({
          status: "failed",
          result_summary: summary,
          sent_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", id);
      failed += 1;
      results.push({ id, status: "failed", summary });
    }
  }

  return { claimed, sent, failed, results };
}
