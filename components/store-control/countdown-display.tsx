"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function CountdownDisplay({
  targetIso,
  className,
  label = "Launching in",
  tone = "default",
  variant = "cards",
}: {
  targetIso: string;
  className?: string;
  label?: string;
  /** `onMedia` keeps units legible over a full-bleed photograph. */
  tone?: "default" | "onMedia";
  /**
   * `cards` — bordered unit tiles (default; closed storefront / onMedia).
   * `inline` — compact editorial strip for the partially open presale banner.
   */
  variant?: "cards" | "inline";
}) {
  const target = React.useMemo(() => Date.parse(targetIso), [targetIso]);
  const [now, setNow] = React.useState(() => Date.now());

  React.useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const diff = Math.max(0, target - now);
  if (!Number.isFinite(target) || diff <= 0) return null;

  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);

  const units = [
    { label: "Days", value: days },
    { label: "Hours", value: hours },
    { label: "Minutes", value: minutes },
    { label: "Seconds", value: seconds },
  ];

  const onMedia = tone === "onMedia";

  if (variant === "inline") {
    return (
      <div className={className}>
        <p className="mb-2 text-[10px] font-medium uppercase tracking-[0.2em] text-muted-foreground">
          {label}
        </p>
        <div className="flex items-start justify-center gap-1.5 sm:gap-2.5">
          {units.map((u, index) => (
            <React.Fragment key={u.label}>
              {index > 0 ? (
                <span
                  aria-hidden
                  className="mt-0.5 select-none font-serif-display text-xl leading-none text-foreground/35 sm:mt-1 sm:text-2xl"
                >
                  :
                </span>
              ) : null}
              <div className="min-w-[2.75rem] text-center sm:min-w-[3.25rem]">
                <p className="font-serif-display text-2xl tabular-nums leading-none tracking-tight text-foreground sm:text-3xl">
                  {pad(u.value)}
                </p>
                <p className="mt-1.5 text-[9px] uppercase tracking-[0.16em] text-muted-foreground sm:text-[10px]">
                  {u.label}
                </p>
              </div>
            </React.Fragment>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={className}>
      <p
        className={cn(
          "mb-3 text-[10px] uppercase tracking-[0.2em]",
          onMedia ? "text-white/70" : "text-muted-foreground"
        )}
      >
        {label}
      </p>
      <div className="grid grid-cols-4 gap-2 sm:gap-3">
        {units.map((u) => (
          <div
            key={u.label}
            className={cn(
              "rounded-[var(--radius-md)] px-2 py-3 text-center",
              onMedia
                ? "border border-white/25 bg-white/10 backdrop-blur-[2px]"
                : "border border-border bg-background/80 shadow-[var(--shadow-soft)]"
            )}
          >
            <p
              className={cn(
                "font-serif-display text-2xl leading-none sm:text-3xl",
                onMedia ? "text-white" : "text-foreground"
              )}
            >
              {pad(u.value)}
            </p>
            <p
              className={cn(
                "mt-1 text-[10px] uppercase tracking-[0.16em]",
                onMedia ? "text-white/65" : "text-muted-foreground"
              )}
            >
              {u.label}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
