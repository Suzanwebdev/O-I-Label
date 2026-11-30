import {
  closedPageSlugForStatus,
  defaultMessageForStatus,
  recommendedFlagsForStatus,
  STORE_STATUS_LABELS,
} from "@/lib/store-control/constants";
import { isStoreStatus, resolveEffectiveStoreControl } from "@/lib/store-control/resolve";
import type {
  EffectiveStoreControl,
  StoreBannerRow,
  StoreSettingsRow,
  StoreStatus,
} from "@/lib/store-control/types";
import {
  createStorePreviewToken,
  verifyStorePreviewToken,
} from "@/lib/auth/signed-token";

export const STORE_PREVIEW_COOKIE = "oi_store_status_preview";
export const STORE_PREVIEW_MAX_AGE_SEC = 60 * 15;

export function createStoreStatusPreviewToken(status: StoreStatus): string {
  return createStorePreviewToken(status, STORE_PREVIEW_MAX_AGE_SEC);
}

export function readStoreStatusPreviewToken(token: string | undefined | null): StoreStatus | null {
  if (!token) return null;
  const status = verifyStorePreviewToken(token, STORE_PREVIEW_MAX_AGE_SEC, isStoreStatus);
  return status && isStoreStatus(status) ? status : null;
}

/** Overlay a status + its recommended flags onto real settings (display/access only). */
export function settingsWithStatusPreview(
  settings: StoreSettingsRow,
  status: StoreStatus
): StoreSettingsRow {
  const flags = recommendedFlagsForStatus(status);
  const trimmed = settings.maintenance_message?.trim() || "";
  return {
    ...settings,
    store_status: status,
    ...flags,
    maintenance_message:
      status === "soft_close"
        ? trimmed
        : trimmed || defaultMessageForStatus(status),
  };
}

export function resolveControlWithStatusPreview(
  settings: StoreSettingsRow,
  status: StoreStatus,
  banners: StoreBannerRow[] = [],
  opts?: { waitlistCount?: number }
): EffectiveStoreControl {
  return resolveEffectiveStoreControl(settingsWithStatusPreview(settings, status), banners, opts);
}

/** Where an admin should land when previewing a status (does not publish). */
export function previewHrefForStatus(status: StoreStatus): string {
  const flags = recommendedFlagsForStatus(status);
  if (!flags.browsing_enabled) {
    const slug = closedPageSlugForStatus(status) ?? "maintenance";
    return `/closed/${slug}`;
  }
  // Browse-on statuses (presale, soft close, live, private access): real storefront chrome.
  return "/";
}

export function previewLabelForStatus(status: StoreStatus): string {
  return STORE_STATUS_LABELS[status];
}
