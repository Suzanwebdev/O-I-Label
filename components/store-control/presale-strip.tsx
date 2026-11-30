"use client";

import { useStoreControl } from "@/components/store-control/store-control-provider";
import { CountdownDisplay } from "@/components/store-control/countdown-display";

export function PresaleLaunchStrip() {
  const control = useStoreControl();
  if (control.storeStatus !== "presale" || !control.countdownEnabled || !control.countdownTarget) {
    return null;
  }

  return (
    <div className="border-b border-border/70 bg-[#faf8f5] px-4 py-3 sm:py-3.5">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
          Presale preview
        </p>
        {control.maintenanceMessage.trim() ? (
          <p className="mt-1.5 font-serif-display text-base leading-snug text-foreground sm:text-lg">
            {control.maintenanceMessage.trim()}
          </p>
        ) : null}
        {control.showWaitlistCount && control.waitlistCount > 0 ? (
          <p className="mt-1.5 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            Join {control.waitlistCount.toLocaleString()} subscribers waiting for launch
          </p>
        ) : null}
        <CountdownDisplay
          targetIso={control.countdownTarget}
          className="mx-auto mt-3 max-w-md"
          label="Purchasing opens in"
          variant="inline"
        />
      </div>
    </div>
  );
}
