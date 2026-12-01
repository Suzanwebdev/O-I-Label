"use client";

import { useStoreControl } from "@/components/store-control/store-control-provider";
import { CountdownDisplay } from "@/components/store-control/countdown-display";
import { WaitlistStripCta } from "@/components/store-control/waitlist-dialog-cta";

export function PresaleLaunchStrip() {
  const control = useStoreControl();
  if (control.storeStatus !== "presale" || !control.countdownEnabled || !control.countdownTarget) {
    return null;
  }

  const waitlistLabel = control.presaleCtaLabel?.trim() || "Join waitlist";
  const showWaitlist = control.browsingAllowed && control.waitlistAllowed;

  return (
    <div className="border-b border-border/70 bg-[#faf8f5] px-4 py-3 sm:py-3.5">
      <div className="mx-auto max-w-2xl text-center">
        {control.maintenanceMessage.trim() ? (
          <p className="font-serif-display text-base leading-snug text-foreground sm:text-lg">
            {control.maintenanceMessage.trim()}
          </p>
        ) : null}
        {control.showWaitlistCount && control.waitlistCount > 0 ? (
          <p
            className={
              control.maintenanceMessage.trim()
                ? "mt-1.5 text-[10px] uppercase tracking-[0.16em] text-muted-foreground"
                : "text-[10px] uppercase tracking-[0.16em] text-muted-foreground"
            }
          >
            {control.waitlistCount.toLocaleString()} already on the list
          </p>
        ) : null}
        <CountdownDisplay
          targetIso={control.countdownTarget}
          className={
            control.maintenanceMessage.trim() ||
            (control.showWaitlistCount && control.waitlistCount > 0)
              ? "mx-auto mt-3 max-w-md"
              : "mx-auto max-w-md"
          }
          label="Purchasing opens in"
          variant="inline"
        />
        {showWaitlist ? (
          <div className="mt-3.5 flex justify-center">
            <WaitlistStripCta label={waitlistLabel} source="presale-strip" />
          </div>
        ) : null}
      </div>
    </div>
  );
}
