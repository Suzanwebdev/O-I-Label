"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Eye, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { STORE_STATUS_LABELS } from "@/lib/store-control/constants";
import type { StoreStatus } from "@/lib/store-control/types";

export function StorePreviewBanner({ status }: { status: StoreStatus }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  async function exitPreview() {
    setBusy(true);
    try {
      await fetch("/api/admin/store-control/preview", { method: "DELETE" });
      router.refresh();
      window.location.href = "/admin/store-control";
    } catch {
      setBusy(false);
    }
  }

  return (
    <div className="sticky top-0 z-[60] border-b border-amber-500/40 bg-amber-50 px-4 py-2 text-amber-950">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-xs font-medium sm:text-sm">
          <Eye className="h-3.5 w-3.5 shrink-0" />
          Previewing <span className="font-semibold">{STORE_STATUS_LABELS[status]}</span> — not
          published. Customers still see the live store.
        </p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          className="h-8 border-amber-700/30 bg-white text-xs"
          onClick={() => void exitPreview()}
        >
          <X className="mr-1.5 h-3.5 w-3.5" />
          Exit preview
        </Button>
      </div>
    </div>
  );
}
