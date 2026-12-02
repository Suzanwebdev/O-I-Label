import { NextResponse } from "next/server";
import { getRequestAuthz, hasMinAdminRole } from "@/lib/authz";
import {
  cancelCustomerMessageSchedule,
  deleteCustomerMessageSchedule,
  updateCustomerMessageSchedule,
} from "@/lib/admin/customer-message-schedules";
import {
  customerMessageLimits,
  normalizeMessagingRecipients,
  type CustomerMessageChannel,
} from "@/lib/admin/customer-messaging";

type Ctx = { params: Promise<{ id: string }> };

/**
 * PATCH /api/admin/customers/message/schedules/[id]
 * Update content/time/recipients while still scheduled and not due.
 */
export async function PATCH(request: Request, ctx: Ctx) {
  const authz = await getRequestAuthz();
  if (!hasMinAdminRole(authz, "admin") || !authz.user) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await ctx.params;
  if (!id?.trim()) {
    return NextResponse.json({ error: "Missing schedule id" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const b = body as {
    recipients?: unknown;
    channel?: unknown;
    subject?: unknown;
    message?: unknown;
    scheduledFor?: unknown;
    respectPromoOptOut?: unknown;
  };

  const { maxRecipients } = customerMessageLimits();

  try {
    let channel: CustomerMessageChannel | undefined;
    if (b.channel !== undefined) {
      const channelRaw = typeof b.channel === "string" ? b.channel.trim() : "";
      if (channelRaw !== "email" && channelRaw !== "sms" && channelRaw !== "both") {
        return NextResponse.json({ error: "channel must be email, sms, or both" }, { status: 400 });
      }
      channel = channelRaw;
    }

    let recipients;
    if (b.recipients !== undefined) {
      if (!Array.isArray(b.recipients)) {
        return NextResponse.json({ error: "recipients must be an array" }, { status: 400 });
      }
      recipients = normalizeMessagingRecipients(
        b.recipients as Array<{
          id?: string | null;
          email?: string | null;
          phone?: string | null;
          fullName?: string | null;
          full_name?: string | null;
        }>
      );
      if (!recipients.length) {
        return NextResponse.json({ error: "At least one recipient is required." }, { status: 400 });
      }
      if (recipients.length > maxRecipients) {
        return NextResponse.json(
          { error: `Select at most ${maxRecipients} contacts per schedule.` },
          { status: 400 }
        );
      }
    }

    const schedule = await updateCustomerMessageSchedule({
      id,
      recipients,
      channel,
      subject: typeof b.subject === "string" ? b.subject : undefined,
      message: typeof b.message === "string" ? b.message : undefined,
      scheduledFor: typeof b.scheduledFor === "string" ? b.scheduledFor : undefined,
      respectPromoOptOut:
        b.respectPromoOptOut === undefined ? undefined : b.respectPromoOptOut !== false,
    });

    return NextResponse.json({ ok: true, schedule });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Could not update schedule";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

/**
 * DELETE /api/admin/customers/message/schedules/[id]
 * Query cancel=1 to mark cancelled instead of hard-delete.
 */
export async function DELETE(request: Request, ctx: Ctx) {
  const authz = await getRequestAuthz();
  if (!hasMinAdminRole(authz, "admin") || !authz.user) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await ctx.params;
  if (!id?.trim()) {
    return NextResponse.json({ error: "Missing schedule id" }, { status: 400 });
  }

  const url = new URL(request.url);
  const softCancel = url.searchParams.get("cancel") === "1";

  try {
    if (softCancel) {
      const schedule = await cancelCustomerMessageSchedule(id);
      return NextResponse.json({ ok: true, schedule });
    }
    await deleteCustomerMessageSchedule(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Could not delete schedule";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
