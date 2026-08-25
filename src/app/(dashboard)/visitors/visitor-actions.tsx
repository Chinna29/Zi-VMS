"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Eye, LogOut, Loader2, IdCard, Trash2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { APP_TIMEZONE } from "@/lib/visitor-helpers";

export interface VisitorDTO {
  id: string;
  serialNo: number;
  visitorType: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  purpose: string;
  employeeCode: string | null;
  tempCardNumber: string | null;
  idCardNo: number | null;
  whomToMeet: string | null;
  hasDevices: boolean;
  devices: string | null;
  inTime: string;
  outTime: string | null;
  photoData: string | null;
  signatureData: string | null;
  govtIdPhotoData: string | null;
}

function fmtTime(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: APP_TIMEZONE,
  });
}

export function VisitorActions({
  visitor,
  canView = true,
  canDelete = false,
}: {
  visitor: VisitorDTO;
  /** Kiosk sessions lose the details view 2 minutes after check-in. */
  canView?: boolean;
  /** ADMIN/HR only — removes a duplicate entry logged by mistake. */
  canDelete?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Physical card that must be returned at checkout (pool number or legacy).
  const cardNo = visitor.idCardNo != null ? String(visitor.idCardNo) : visitor.tempCardNumber;
  const cardLabel = visitor.visitorType === "EMPLOYEE" ? "Temp ID" : "Visitor ID";
  const entryLabel = visitor.visitorType === "EMPLOYEE" ? "Employee" : "Visitor";

  /** Opens the return-card reminder first when a card is out; else checks out. */
  function requestCheckout() {
    if (cardNo) setConfirmOpen(true);
    else checkout();
  }

  async function checkout() {
    setCheckingOut(true);
    try {
      const res = await fetch(`/api/visitors/${visitor.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "checkout" }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to check out");
      }
      setConfirmOpen(false);
      toast.success(
        cardNo
          ? `${visitor.name} checked out — ${cardLabel} card ${cardNo} returned to the pool`
          : `${visitor.name} checked out`
      );
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Something went wrong");
    } finally {
      setCheckingOut(false);
    }
  }

  /** Permanently removes the entry (duplicate check-in correction). */
  async function remove() {
    setDeleting(true);
    try {
      const res = await fetch(`/api/visitors/${visitor.id}`, { method: "DELETE" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to delete entry");
      }
      setDeleteOpen(false);
      setOpen(false);
      toast.success(`${entryLabel} #${visitor.serialNo} — ${visitor.name} deleted`);
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Something went wrong");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex items-center justify-end gap-1.5">
      {canView && (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="ghost" size="sm">
            <Eye className="size-4" />
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {entryLabel} #{visitor.serialNo} — {visitor.name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {visitor.visitorType === "EMPLOYEE" && (
              <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-3 text-sm">
                <Detail label="Employee Number" value={visitor.employeeCode || "—"} />
                <Detail
                  label="Temp ID Card"
                  value={visitor.idCardNo != null ? String(visitor.idCardNo) : visitor.tempCardNumber || "—"}
                />
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 text-sm">
              <Detail label="Phone" value={visitor.phone || "—"} />
              <Detail label="Email" value={visitor.email || "—"} />
              <Detail label={visitor.visitorType === "EMPLOYEE" ? "Remarks" : "Purpose"} value={visitor.purpose} />
              <Detail label="Status" value={visitor.outTime ? "Checked out" : "In premises"} />
              {visitor.visitorType !== "EMPLOYEE" && (
                <>
                  <Detail label="Whom to Meet" value={visitor.whomToMeet || "—"} />
                  <Detail
                    label="Visitor ID Card"
                    value={visitor.idCardNo != null ? String(visitor.idCardNo) : visitor.tempCardNumber || "—"}
                  />
                </>
              )}
              <Detail label="In Time" value={fmtTime(visitor.inTime)} />
              <Detail label="Out Time" value={fmtTime(visitor.outTime)} />
              <div className="col-span-2">
                <Detail label="Address" value={visitor.address || "—"} />
              </div>
              <div className="col-span-2">
                <Detail
                  label="Electronic Devices"
                  value={visitor.hasDevices ? visitor.devices || "Yes" : "None"}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground">Photo</p>
                {visitor.photoData ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={visitor.photoData} alt="Visitor" className="w-full rounded-lg border object-cover" />
                ) : (
                  <div className="flex h-32 items-center justify-center rounded-lg border text-xs text-muted-foreground">
                    No photo
                  </div>
                )}
              </div>
              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground">Signature</p>
                {visitor.signatureData ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={visitor.signatureData} alt="Signature" className="w-full rounded-lg border bg-white object-contain" />
                ) : (
                  <div className="flex h-32 items-center justify-center rounded-lg border text-xs text-muted-foreground">
                    No signature
                  </div>
                )}
              </div>
              {visitor.visitorType !== "EMPLOYEE" && (
                <div className="col-span-2">
                  <p className="mb-1 text-xs font-medium text-muted-foreground">Govt ID</p>
                  {visitor.govtIdPhotoData ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={visitor.govtIdPhotoData} alt="Govt ID" className="max-h-56 w-full rounded-lg border object-contain" />
                  ) : (
                    <div className="flex h-20 items-center justify-center rounded-lg border text-xs text-muted-foreground">
                      No govt ID captured
                    </div>
                  )}
                </div>
              )}
            </div>

            <p className="text-[11px] text-muted-foreground">
              Stored data (photos, govt ID and signature) is automatically deleted after 3 months
              (90 days).
            </p>

            {(canDelete || !visitor.outTime) && (
              <div className="flex items-center justify-between gap-2">
                {canDelete ? (
                  <Button
                    variant="ghost"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => setDeleteOpen(true)}
                  >
                    <Trash2 className="mr-1.5 size-4" /> Delete Entry
                  </Button>
                ) : (
                  <span />
                )}
                {!visitor.outTime && (
                  <Button onClick={requestCheckout} disabled={checkingOut}>
                    {checkingOut ? (
                      <><Loader2 className="mr-1.5 size-4 animate-spin" /> Checking out…</>
                    ) : (
                      <><LogOut className="mr-1.5 size-4" /> Check Out</>
                    )}
                  </Button>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
      )}

      {visitor.outTime ? (
        <Badge variant="outline" className="border-slate-200 bg-slate-100 text-slate-600">
          Out
        </Badge>
      ) : (
        <Button variant="outline" size="sm" onClick={requestCheckout} disabled={checkingOut}>
          {checkingOut ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <><LogOut className="mr-1.5 size-4" /> Out</>
          )}
        </Button>
      )}

      {/* Duplicate-entry removal (Admin/HR only). */}
      {canDelete && (
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          onClick={() => setDeleteOpen(true)}
          title="Delete this entry"
        >
          <Trash2 className="size-4" />
        </Button>
      )}

      {/* Return-card reminder shown before checkout when a card is out. */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <IdCard className="size-5" /> Return ID Card
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm">
              Please return <span className="font-semibold">{cardLabel} card</span>
              {" "}
              <span className="inline-block rounded-md bg-primary px-2.5 py-0.5 text-base font-bold text-primary-foreground">
                {cardNo}
              </span>{" "}
              at the front desk before checking out.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={checkingOut}>
                Cancel
              </Button>
              <Button onClick={checkout} disabled={checkingOut}>
                {checkingOut ? (
                  <><Loader2 className="mr-1.5 size-4 animate-spin" /> Checking out…</>
                ) : (
                  <>Card returned — Check Out</>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation — irreversible, so the entry is spelled out. */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="size-5 text-destructive" /> Delete Entry
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm">
              Permanently delete{" "}
              <span className="font-semibold">
                {entryLabel} #{visitor.serialNo} — {visitor.name}
              </span>{" "}
              (checked in {fmtTime(visitor.inTime)})?
            </p>
            <p className="text-xs text-muted-foreground">
              The photo, signature{visitor.visitorType !== "EMPLOYEE" && " and govt ID"} are
              erased with it and this cannot be undone.
              {cardNo && (
                <> {cardLabel} card {cardNo} goes back to the pool.</>
              )}
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDeleteOpen(false)} disabled={deleting}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={remove} disabled={deleting}>
                {deleting ? (
                  <><Loader2 className="mr-1.5 size-4 animate-spin" /> Deleting…</>
                ) : (
                  <><Trash2 className="mr-1.5 size-4" /> Delete Entry</>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="font-medium">{value}</p>
    </div>
  );
}
