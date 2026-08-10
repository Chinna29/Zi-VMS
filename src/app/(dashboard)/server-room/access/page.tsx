"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Server, Loader2, CheckCircle2, ShieldCheck, ShieldAlert, Clock,
  DoorOpen, LogOut, RotateCcw, Send,
} from "lucide-react";
import { toast } from "sonner";
import { FocusModeToggle } from "@/components/visitors/focus-mode-toggle";
import { CompanyWatermark } from "@/components/visitors/company-watermark";
import { APP_TIMEZONE } from "@/lib/visitor-helpers";

interface StatusDTO {
  employee: {
    empId: string;
    name: string;
    designation: string | null;
    department: string | null;
  };
  activeEntry: { id: string; inTime: string } | null;
  hasStandingAccess: boolean;
  approvedRequest: { id: string; purpose: string } | null;
  pendingRequest: { id: string; purpose: string; requestedAt: string } | null;
}

/**
 * Server-room door kiosk. One flow for everyone:
 *   verify employee number → check out if inside → enter if authorized →
 *   otherwise submit a one-time access request (IT Support is notified).
 */
export default function ServerRoomAccessPage() {
  const [empId, setEmpId] = useState("");
  const [status, setStatus] = useState<StatusDTO | null>(null);
  const [purpose, setPurpose] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [busy, setBusy] = useState(false);

  function reset() {
    setEmpId("");
    setStatus(null);
    setPurpose("");
  }

  async function refreshStatus(id: string): Promise<StatusDTO | null> {
    const res = await fetch(`/api/server-room/status?empId=${encodeURIComponent(id)}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || "Employee number not found");
    }
    const data: StatusDTO = await res.json();
    setStatus(data);
    return data;
  }

  async function verify() {
    const id = empId.trim();
    if (!id) {
      toast.error("Enter the employee number first");
      return;
    }
    setVerifying(true);
    try {
      await refreshStatus(id);
    } catch (err: any) {
      setStatus(null);
      toast.error(err.message || "Verification failed");
    } finally {
      setVerifying(false);
    }
  }

  async function enter() {
    if (!status) return;
    setBusy(true);
    try {
      const res = await fetch("/api/server-room/entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ empId: status.employee.empId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Entry refused");
      toast.success(`${status.employee.name} checked in to the server room`);
      await refreshStatus(status.employee.empId);
    } catch (err: any) {
      toast.error(err.message || "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function checkOut() {
    if (!status?.activeEntry) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/server-room/entries/${status.activeEntry.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "checkout" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Check-out failed");
      toast.success(`${status.employee.name} checked out — thank you`);
      reset();
    } catch (err: any) {
      toast.error(err.message || "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function requestAccess() {
    if (!status) return;
    if (!purpose.trim()) {
      toast.error("Please describe the purpose of the visit");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/server-room/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ empId: status.employee.empId, purpose: purpose.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to submit request");
      toast.success("Request sent — IT Support has been notified");
      setPurpose("");
      await refreshStatus(status.employee.empId);
    } catch (err: any) {
      toast.error(err.message || "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  const isAuthorized =
    !!status && !status.activeEntry && (status.hasStandingAccess || !!status.approvedRequest);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <CompanyWatermark />
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex size-10 items-center justify-center rounded-lg bg-slate-900 text-white">
            <Server className="size-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Server Room Entry</h1>
            <p className="text-sm text-muted-foreground">
              Authorized personnel only. All entries and exits are logged.
            </p>
          </div>
        </div>
        <FocusModeToggle />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Employee Verification</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="sr-empid">Employee Number *</Label>
            <div className="flex gap-2">
              <Input
                id="sr-empid"
                placeholder="e.g. 10001"
                autoComplete="off"
                value={empId}
                onChange={(e) => { setEmpId(e.target.value); setStatus(null); }}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); verify(); } }}
              />
              <Button type="button" variant="secondary" onClick={verify} disabled={verifying || !empId.trim()}>
                {verifying ? <Loader2 className="size-4 animate-spin" /> : "Verify"}
              </Button>
            </div>
          </div>

          {status && (
            <div className="flex items-center gap-2 rounded-md border border-green-600/40 bg-green-500/10 px-3 py-2">
              <CheckCircle2 className="size-4 shrink-0 text-green-600" />
              <div className="text-sm">
                <span className="font-medium">{status.employee.name}</span>
                {(status.employee.designation || status.employee.department) && (
                  <span className="text-muted-foreground">
                    {" — "}
                    {[status.employee.designation, status.employee.department]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Currently inside → check out */}
      {status?.activeEntry && (
        <Card className="border-green-600/40">
          <CardContent className="space-y-4 p-5">
            <div className="flex items-center gap-2 text-sm">
              <DoorOpen className="size-4 text-green-600" />
              <span>
                Inside the server room since{" "}
                <span className="font-medium">
                  {new Date(status.activeEntry.inTime).toLocaleTimeString("en-IN", {
                    hour: "2-digit", minute: "2-digit", timeZone: APP_TIMEZONE,
                  })}
                </span>
                .
              </span>
            </div>
            <Button className="w-full" size="lg" onClick={checkOut} disabled={busy}>
              {busy ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <LogOut className="mr-1.5 size-4" />}
              Check Out of Server Room
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Authorized → enter */}
      {isAuthorized && (
        <Card className="border-green-600/40">
          <CardContent className="space-y-4 p-5">
            <div className="flex items-center gap-2 text-sm">
              <ShieldCheck className="size-4 text-green-600" />
              {status!.hasStandingAccess ? (
                <span>
                  <span className="font-medium">Standing access</span> — authorized personnel.
                </span>
              ) : (
                <span>
                  <span className="font-medium">Approved for one entry</span>
                  {status!.approvedRequest?.purpose && (
                    <span className="text-muted-foreground"> — {status!.approvedRequest.purpose}</span>
                  )}
                </span>
              )}
            </div>
            <Button className="w-full" size="lg" onClick={enter} disabled={busy}>
              {busy ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <DoorOpen className="mr-1.5 size-4" />}
              Enter Server Room
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Pending → wait */}
      {status && !status.activeEntry && !isAuthorized && status.pendingRequest && (
        <Card className="border-amber-500/40">
          <CardContent className="space-y-2 p-5 text-sm">
            <div className="flex items-center gap-2">
              <Clock className="size-4 text-amber-600" />
              <span className="font-medium">Awaiting IT Support approval</span>
            </div>
            <p className="text-muted-foreground">
              A request was submitted{" "}
              {new Date(status.pendingRequest.requestedAt).toLocaleString("en-IN", {
                day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: APP_TIMEZONE,
              })}
              {" — "}please wait for IT Support to approve it, then verify again.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Not authorized → request access */}
      {status && !status.activeEntry && !isAuthorized && !status.pendingRequest && (
        <Card className="border-red-500/40">
          <CardContent className="space-y-4 p-5">
            <div className="flex items-center gap-2 text-sm">
              <ShieldAlert className="size-4 text-red-600" />
              <span>
                <span className="font-medium">Not authorized.</span>{" "}
                <span className="text-muted-foreground">
                  Submit a request below — IT Support will be notified and must approve
                  before you can enter.
                </span>
              </span>
            </div>
            <div className="space-y-2">
              <Label htmlFor="sr-purpose">Purpose of visit *</Label>
              <Textarea
                id="sr-purpose"
                rows={2}
                placeholder="e.g. Replace faulty switch in rack B2"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
              />
            </div>
            <Button className="w-full" size="lg" onClick={requestAccess} disabled={busy}>
              {busy ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : <Send className="mr-1.5 size-4" />}
              Request Access from IT Support
            </Button>
          </CardContent>
        </Card>
      )}

      {status && (
        <div className="flex justify-center">
          <Button variant="ghost" onClick={reset}>
            <RotateCcw className="mr-1.5 size-4" /> Done — next person
          </Button>
        </div>
      )}
    </div>
  );
}
