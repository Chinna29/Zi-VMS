"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Loader2, Save, CheckCircle2, AlertCircle, Laptop, Info } from "lucide-react";
import { toast } from "sonner";
import { WebcamCapture } from "@/components/visitors/webcam-capture";
import { SignaturePad } from "@/components/visitors/signature-pad";
import { FocusModeToggle } from "@/components/visitors/focus-mode-toggle";
import { IdCardAssigner } from "@/components/visitors/id-card-assigner";
import { CompanyWatermark } from "@/components/visitors/company-watermark";

/**
 * Employee temp-ID check-in — an employee who forgot their ID card. The
 * employee number must verify against the directory; the entry lands in the
 * shared register with visitorType EMPLOYEE.
 */
export default function NewEmployeeEntryPage() {
  const router = useRouter();
  const [photo, setPhoto] = useState<string | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [hasDevices, setHasDevices] = useState(false);
  const [devicesList, setDevicesList] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [idCardNo, setIdCardNo] = useState<number | null>(null);

  const [empCode, setEmpCode] = useState("");
  const [empRemarks, setEmpRemarks] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verifiedEmp, setVerifiedEmp] = useState<{
    empId: string;
    name: string;
    designation: string | null;
    department: string | null;
  } | null>(null);

  async function verifyEmployee() {
    const empId = empCode.trim();
    if (!empId) {
      toast.error("Enter the employee number first");
      return;
    }
    setVerifying(true);
    try {
      const res = await fetch(`/api/employees/lookup?empId=${encodeURIComponent(empId)}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Employee number not found");
      }
      setVerifiedEmp(await res.json());
    } catch (err: any) {
      setVerifiedEmp(null);
      toast.error(err.message || "Verification failed");
    } finally {
      setVerifying(false);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!verifiedEmp) {
      toast.error("Verify the employee number first");
      return;
    }
    if (hasDevices && !devicesList.trim()) {
      toast.error("Please list the electronic devices being carried");
      return;
    }
    if (!photo) {
      toast.error("Photo is required — capture it with the webcam");
      return;
    }
    if (!signature) {
      toast.error("Signature is required");
      return;
    }

    const payload = {
      visitorType: "EMPLOYEE",
      employeeCode: verifiedEmp.empId,
      name: verifiedEmp.name,
      purpose: empRemarks.trim(),
      photoData: photo,
      signatureData: signature,
      hasDevices,
      devices: hasDevices ? devicesList.trim() : null,
      idCardNo,
    };

    setSubmitting(true);
    try {
      const res = await fetch("/api/visitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to record entry");
      }
      const visitor = await res.json();
      const cardNote = visitor.idCardNo != null ? ` — Temp ID card ${visitor.idCardNo}` : "";
      toast.success(`Employee entry #${visitor.serialNo} recorded${cardNote}`);
      router.push("/employees");
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <CompanyWatermark />
      <div className="flex items-center justify-between gap-2">
        <Link href="/employees">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-1.5 size-4" /> Back to Employee Register
          </Button>
        </Link>
        <FocusModeToggle />
      </div>

      <div>
        <h1 className="text-2xl font-bold tracking-tight">New Employee Entry</h1>
        <p className="text-sm text-muted-foreground">
          For employees who forgot their ID card. The serial number and check-in time are
          assigned automatically.
        </p>
      </div>

      <form onSubmit={onSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Employee Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="empCode">Employee Number *</Label>
                <div className="flex gap-2">
                  <Input
                    id="empCode"
                    placeholder="e.g. 10001"
                    autoComplete="off"
                    value={empCode}
                    onChange={(e) => {
                      setEmpCode(e.target.value);
                      setVerifiedEmp(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        verifyEmployee();
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={verifyEmployee}
                    disabled={verifying || !empCode.trim()}
                  >
                    {verifying ? <Loader2 className="size-4 animate-spin" /> : "Verify"}
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Employee</Label>
                {verifiedEmp ? (
                  <div className="flex items-center gap-2 rounded-md border border-green-600/40 bg-green-500/10 px-3 py-2">
                    <CheckCircle2 className="size-4 shrink-0 text-green-600" />
                    <div className="text-sm">
                      <span className="font-medium">{verifiedEmp.name}</span>
                      {(verifiedEmp.designation || verifiedEmp.department) && (
                        <span className="text-muted-foreground">
                          {" — "}
                          {[verifiedEmp.designation, verifiedEmp.department]
                            .filter(Boolean)
                            .join(", ")}
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground">
                    <AlertCircle className="size-4 shrink-0" />
                    Verify the employee number to display the name
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label>Temp ID Card</Label>
                <IdCardAssigner
                  type="EMPLOYEE"
                  active={verifiedEmp !== null}
                  value={idCardNo}
                  onChange={setIdCardNo}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="empRemarks">Remarks (optional)</Label>
              <Input
                id="empRemarks"
                placeholder="e.g. Left card at home"
                value={empRemarks}
                onChange={(e) => setEmpRemarks(e.target.value)}
              />
            </div>

            <p className="text-xs text-muted-foreground">
              This is recorded in the register only — it does not change the employee&apos;s
              attendance.
            </p>
          </CardContent>
        </Card>

        {/* Electronic devices */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Laptop className="size-4" /> Electronic Devices
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <Label className="text-sm">Carrying electronic devices?</Label>
              <div className="inline-flex rounded-lg border bg-muted/40 p-1">
                <button
                  type="button"
                  onClick={() => { setHasDevices(false); setDevicesList(""); }}
                  className={`rounded-md px-4 py-1 text-sm font-medium transition ${
                    !hasDevices
                      ? "bg-red-600 text-white shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  No
                </button>
                <button
                  type="button"
                  onClick={() => setHasDevices(true)}
                  className={`rounded-md px-4 py-1 text-sm font-medium transition ${
                    hasDevices
                      ? "bg-green-600 text-white shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Yes
                </button>
              </div>
            </div>

            {hasDevices && (
              <div className="space-y-2">
                <Label htmlFor="devicesList">List the devices *</Label>
                <Textarea
                  id="devicesList"
                  rows={2}
                  placeholder="e.g. Pendrive, Hard disc, Laptop"
                  value={devicesList}
                  onChange={(e) => setDevicesList(e.target.value)}
                />
              </div>
            )}
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Photo (Webcam) *</CardTitle>
            </CardHeader>
            <CardContent>
              <WebcamCapture value={photo} onCapture={setPhoto} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Signature *</CardTitle>
            </CardHeader>
            <CardContent>
              <SignaturePad onChange={setSignature} />
            </CardContent>
          </Card>
        </div>

        <p className="flex items-start gap-1.5 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          Privacy notice: the data collected here (including photos and signature) is stored
          for security purposes only and is automatically deleted after 3 months (90 days).
        </p>

        <div className="flex justify-end gap-3">
          <Link href="/employees">
            <Button type="button" variant="outline">Cancel</Button>
          </Link>
          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="mr-1.5 size-4 animate-spin" /> Saving…
              </>
            ) : (
              <>
                <Save className="mr-1.5 size-4" /> Record Employee Entry
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
