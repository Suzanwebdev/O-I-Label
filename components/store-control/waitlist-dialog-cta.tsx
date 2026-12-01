"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { VipWaitlistForm } from "@/components/store-control/vip-waitlist-form";
import { cn } from "@/lib/utils";

/** Compact editorial CTA for the presale strip — opens the waitlist dialog. */
export function WaitlistStripCta({
  label,
  source = "presale-strip",
}: {
  label: string;
  source?: string;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "inline-flex items-center justify-center rounded-md bg-black px-3.5 py-1.5",
          "text-[10px] font-medium uppercase tracking-[0.14em] text-white",
          "transition-colors hover:bg-black/90",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#faf8f5]"
        )}
      >
        {label}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md gap-0 p-0 sm:max-w-md">
          <div className="space-y-4 p-6">
            <DialogHeader className="space-y-2 text-left">
              <DialogTitle className="font-serif-display text-xl tracking-tight">{label}</DialogTitle>
              <DialogDescription className="text-sm leading-relaxed">
                Leave your details and we&apos;ll be in touch before purchasing opens.
              </DialogDescription>
            </DialogHeader>
            {open ? (
              <VipWaitlistForm source={source.slice(0, 64)} ctaLabel={label} compact />
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
