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
          "group inline-flex items-center gap-2 pt-0.5 text-[10px] font-medium uppercase tracking-[0.2em] text-foreground/80",
          "transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/20 focus-visible:ring-offset-2 focus-visible:ring-offset-[#faf8f5]"
        )}
      >
        <span className="border-b border-foreground/25 pb-0.5 transition-[border-color] group-hover:border-foreground/60">
          {label}
        </span>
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
