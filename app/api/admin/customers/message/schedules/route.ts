import { NextResponse } from "next/server";
import { getRequestAuthz, hasMinAdminRole } from "@/lib/authz";
import {
  createCustomerMessageSchedule,
  listCustomerMessageSchedules,
} from "@/lib/admin/customer-message-schedules";
import {
  customerMessageLimits,
  loadCustomersForMessaging,
  normalizeMessagingRecipients,
  type CustomerMessageChannel,
} from "@/lib/admin/customer-messaging";

/**
 * GET /api/admin/customers/message/schedules
 * Query: includePast=1, limit=50
 */
export async function GET(request: Request) {
  const authz = await getRequestAuthz();
  if (!hasMinAdminRole(authz, "admin") || !authz.user) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(request.url);
  const includePast = url.searchParams.get("includePast") === "1";
  const limitRaw = Number(url.searchParams.get("limit") ?? "50");
  const limit = Number.isFinite(limitRaw) ? limitRaw : 50;

  try {
    const schedules = await listCustomerMessageSchedules({ includePast, limit });
    return NextResponse.json({ schedules });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Could not list schedules";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

/**
 * POST /api/admin/customers/message/schedules
 * Body mirrors send message + scheduledFor ISO timestamp.
 */
export async function POST(request: Request) {
  const authz = await getRequestAuthz();
  if (!hasMinAdminRole(authz, "admin") || !authz.user) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const b = body as {
    recipients?: unknown;
    customerIds?: unknown;
    channel?: unknown;
    subject?: unknown;
    message?: unknown;
    scheduledFor?: unknown;
    respectPromoOptOut?: unknown;
    confirm?: unknown;
  };

  const { maxRecipients } = customerMessageLimits();
  const channelRaw = typeof b.channel === "string" ? b.channel.trim() : "";
  if (channelRaw !== "email" && channelRaw !== "sms" && channelRaw !== "both") {
    return NextResponse.json({ error: "channel must be email, sms, or both" }, { status: 400 });
  }
  const channel = channelRaw as CustomerMessageChannel;
  const message = typeof b.message === "string" ? b.message : "";
  const subject = typeof b.subject === "string" ? b.subject : "";
  const scheduledFor = typeof b.scheduledFor === "string" ? b.scheduledFor : "";
  const respectPromoOptOut = b.respectPromoOptOut !== false;
  const confirm = b.confirm === true;

  try {
    let recipients = Array.isArray(b.recipients)
      ? normalizeMessagingRecipients(
          b.recipients as Array<{
            id?: string | null;
            email?: string | null;
            phone?: string | null;
            fullName?: string | null;
            full_name?: string | null;
          }>
        )
      : [];

    if (!recipients.length) {
      const customerIds = Array.isArray(b.customerIds)
        ? b.customerIds.filter((id): id is string => typeof id === "string" && id.trim().length > 0)
        : [];
      if (!customerIds.length) {
        return NextResponse.json({ error: "recipients or customerIds is required" }, { status: 400 });
      }
      if (customerIds.length > maxRecipients) {
        return NextResponse.json(
          { error: `Select at most ${maxRecipients} customers per send.` },
          { status: 400 }
        );
      }
      recipients = await loadCustomersForMessaging(customerIds);
    }

    if (!recipients.length) {
      return NextResponse.json({ error: "No matching contacts found." }, { status: 404 });
    }
    if (recipients.length > maxRecipients) {
      return NextResponse.json(
        { error: `Select at most ${maxRecipients} contacts per schedule.` },
        { status: 400 }
      );
    }
    if (recipients.length > 1 && !confirm) {
      return NextResponse.json(
        { error: "Set confirm: true to schedule for multiple contacts." },
        { status: 400 }
      );
    }

    const schedule = await createCustomerMessageSchedule({
      recipients,
      channel,
      subject,
      message,
      scheduledFor,
      respectPromoOptOut,
      actorId: authz.user.id,
    });

    return NextResponse.json({ ok: true, schedule });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Could not schedule message";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
