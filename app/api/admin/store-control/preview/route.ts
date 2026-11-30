import { NextResponse } from "next/server";
import { getRequestAuthz, hasMinAdminRole } from "@/lib/authz";
import { isStoreStatus } from "@/lib/store-control/resolve";
import {
  createStoreStatusPreviewToken,
  previewHrefForStatus,
  STORE_PREVIEW_COOKIE,
  STORE_PREVIEW_MAX_AGE_SEC,
} from "@/lib/store-control/preview";

export async function POST(request: Request) {
  const authz = await getRequestAuthz();
  if (!hasMinAdminRole(authz, "admin")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const status =
    body && typeof body === "object" && "status" in body
      ? (body as { status: unknown }).status
      : null;
  if (!isStoreStatus(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const token = createStoreStatusPreviewToken(status);
  const href = previewHrefForStatus(status);
  const res = NextResponse.json({ ok: true, href, status });
  res.cookies.set(STORE_PREVIEW_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: STORE_PREVIEW_MAX_AGE_SEC,
  });
  return res;
}

export async function DELETE() {
  const authz = await getRequestAuthz();
  if (!authz.isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(STORE_PREVIEW_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}
