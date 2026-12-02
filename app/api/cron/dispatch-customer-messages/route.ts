import { NextResponse } from "next/server";
import { dispatchDueCustomerMessageSchedules } from "@/lib/admin/customer-message-schedules";

export const runtime = "nodejs";
export const maxDuration = 60;

function cronAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return process.env.VERCEL_ENV !== "production" && process.env.NODE_ENV !== "production";
  }
  const auth = request.headers.get("authorization");
  if (auth === `Bearer ${secret}`) return true;
  const header = request.headers.get("x-cron-secret");
  return header === secret;
}

/** Vercel Cron: deliver due scheduled customer email/SMS messages. */
export async function GET(request: Request) {
  if (!cronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const summary = await dispatchDueCustomerMessageSchedules({ limit: 10 });
  return NextResponse.json({ ok: true, ...summary });
}
