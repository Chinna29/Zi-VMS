"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { LogOut, Loader2 } from "lucide-react";
import { toast } from "sonner";

/** Marks an open server-room entry as checked out (dashboard-side override). */
export function EntryCheckoutButton({ entryId, name }: { entryId: string; name: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function checkout() {
    setBusy(true);
    try {
      const res = await fetch(`/api/server-room/entries/${entryId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "checkout" }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to check out");
      }
      toast.success(`${name} checked out of the server room`);
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button size="sm" variant="outline" onClick={checkout} disabled={busy}>
      {busy ? <Loader2 className="mr-1 size-4 animate-spin" /> : <LogOut className="mr-1 size-4" />}
      Mark Out
    </Button>
  );
}
