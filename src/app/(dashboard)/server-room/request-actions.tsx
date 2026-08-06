"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Check, X, Loader2 } from "lucide-react";
import { toast } from "sonner";

/**
 * Approve / Reject controls for one pending server-room request. Both actions
 * open a confirm dialog with an optional note.
 */
export function RequestActions({ requestId, name }: { requestId: string; name: string }) {
  const router = useRouter();
  const [action, setAction] = useState<"approve" | "reject" | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function decide() {
    if (!action) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/server-room/requests/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, note }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to update request");
      }
      toast.success(
        action === "approve"
          ? `${name} approved for one server-room entry`
          : `Request from ${name} rejected`
      );
      setAction(null);
      setNote("");
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex justify-end gap-2">
        <Button size="sm" onClick={() => setAction("approve")}>
          <Check className="mr-1 size-4" /> Approve
        </Button>
        <Button size="sm" variant="outline" onClick={() => setAction("reject")}>
          <X className="mr-1 size-4" /> Reject
        </Button>
      </div>

      <Dialog open={action !== null} onOpenChange={(open) => { if (!open) setAction(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {action === "approve" ? "Approve" : "Reject"} server-room access for {name}?
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-sm">
            {action === "approve" ? (
              <p className="text-muted-foreground">
                This authorizes <span className="font-medium text-foreground">one entry</span>.
                The approval is consumed when they check in at the server room.
              </p>
            ) : (
              <p className="text-muted-foreground">
                The person will not be able to enter the server room.
              </p>
            )}
            <div className="space-y-2">
              <Label htmlFor="decision-note">Note (optional)</Label>
              <Textarea
                id="decision-note"
                rows={2}
                placeholder="e.g. Accompanied by IT Support only"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAction(null)} disabled={busy}>
                Cancel
              </Button>
              <Button
                onClick={decide}
                disabled={busy}
                variant={action === "reject" ? "destructive" : "default"}
              >
                {busy ? (
                  <Loader2 className="mr-1 size-4 animate-spin" />
                ) : action === "approve" ? (
                  <Check className="mr-1 size-4" />
                ) : (
                  <X className="mr-1 size-4" />
                )}
                {action === "approve" ? "Approve Entry" : "Reject Request"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
