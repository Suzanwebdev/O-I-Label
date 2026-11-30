import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { verifyStoreAccessToken } from "@/lib/auth/signed-token";
import { STORE_ACCESS_COOKIE, STORE_ACCESS_COOKIE_MAX_AGE } from "@/lib/store-control/constants";
import { ipAllowed } from "@/lib/store-control/access";
import { getStoreControlEdgeCached } from "@/lib/store-control/edge";
import {
  isAlwaysAllowedPath,
  isCheckoutApiPath,
  isCheckoutSuccessPath,
  isPaymentStatusPoll,
  isStorefrontPath,
} from "@/lib/store-control/paths";
import {
  readStoreStatusPreviewToken,
  settingsWithStatusPreview,
  STORE_PREVIEW_COOKIE,
} from "@/lib/store-control/preview";
import { resolveEffectiveStoreControl } from "@/lib/store-control/resolve";

function hasPrivateAccessCookie(request: NextRequest): boolean {
  const v = request.cookies.get(STORE_ACCESS_COOKIE)?.value;
  if (!v) return false;
  try {
    return verifyStoreAccessToken(v, STORE_ACCESS_COOKIE_MAX_AGE);
  } catch {
    return false;
  }
}

function trustedClientIp(request: NextRequest): string | null {
  const vercel = request.headers.get("x-vercel-forwarded-for");
  if (vercel) return vercel.split(",")[0]?.trim() ?? null;
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() ?? null;
  return request.headers.get("x-real-ip");
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isAlwaysAllowedPath(pathname)) {
    return updateSession(request);
  }

  // Every store-control decision below applies only to storefront pages or the checkout API.
  if (!isStorefrontPath(pathname) && !isCheckoutApiPath(pathname)) {
    return updateSession(request);
  }

  const edge = await getStoreControlEdgeCached();
  const previewStatus = readStoreStatusPreviewToken(
    request.cookies.get(STORE_PREVIEW_COOKIE)?.value
  );
  // Checkout APIs always use the published store — preview is display/routing only.
  const publishedControl = edge.control;
  const settings = previewStatus
    ? settingsWithStatusPreview(edge.settings, previewStatus)
    : edge.settings;
  const control = previewStatus
    ? resolveEffectiveStoreControl(settings, [])
    : edge.control;

  if (
    isCheckoutApiPath(pathname) &&
    !publishedControl.checkoutAllowed &&
    !isPaymentStatusPoll(pathname, request.method)
  ) {
    return NextResponse.json(
      { error: publishedControl.maintenanceMessage, code: "store_checkout_disabled" },
      { status: 503, headers: { "Retry-After": "3600" } }
    );
  }

  const clientIp = trustedClientIp(request);
  const ipWhitelisted = ipAllowed(clientIp, edge.settings.private_access_ips);
  // Admin status preview of private access bypasses the gate (cookie is admin-issued).
  const privateOk =
    !control.requiresPrivateAccess ||
    hasPrivateAccessCookie(request) ||
    ipWhitelisted ||
    previewStatus === "private_access";

  if (control.requiresPrivateAccess && isStorefrontPath(pathname) && !privateOk) {
    const url = request.nextUrl.clone();
    url.pathname = "/closed/private-access";
    const res = NextResponse.rewrite(url);
    res.headers.set("Retry-After", "3600");
    return res;
  }

  // Customers with an existing payment can still reach their order confirmation.
  if (!control.browsingAllowed && isStorefrontPath(pathname) && !isCheckoutSuccessPath(pathname)) {
    const slug = control.closedPageSlug ?? "maintenance";
    const url = request.nextUrl.clone();
    url.pathname = `/closed/${slug}`;
    const res = NextResponse.rewrite(url);
    const use503 =
      control.storeStatus === "maintenance" && Boolean(settings.maintenance_use_503);
    if (use503) {
      return new NextResponse(res.body, {
        status: 503,
        headers: {
          ...Object.fromEntries(res.headers.entries()),
          "Retry-After": "3600",
        },
      });
    }
    res.headers.set("Retry-After", "3600");
    return res;
  }

  if (
    !control.checkoutAllowed &&
    (pathname === "/checkout" || pathname.startsWith("/checkout/")) &&
    !isCheckoutSuccessPath(pathname)
  ) {
    const url = request.nextUrl.clone();
    if (control.storeStatus === "soft_close") {
      url.pathname = "/";
      const res = NextResponse.redirect(url);
      return res;
    }
    url.pathname =
      control.storeStatus === "presale"
        ? "/closed/presale"
        : `/closed/${control.closedPageSlug ?? "maintenance"}`;
    return NextResponse.rewrite(url);
  }

  if (
    control.softCloseMode &&
    (pathname === "/cart" || pathname.startsWith("/cart/"))
  ) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
