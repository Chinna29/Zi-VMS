"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { ArrowLeft, Loader2, Save, User, IdCard, CheckCircle2, AlertCircle, Laptop, Info, ShieldCheck } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { WebcamCapture } from "@/components/visitors/webcam-capture";
import { SignaturePad } from "@/components/visitors/signature-pad";
import { FocusModeToggle } from "@/components/visitors/focus-mode-toggle";
import { IdCardAssigner } from "@/components/visitors/id-card-assigner";
import { CompanyWatermark } from "@/components/visitors/company-watermark";

interface VisitorFormData {
  name: string;
  phone: string;
  email: string;
  address: string;
  whomToMeet: string;
}

const PURPOSE_OPTIONS = ["Meeting", "Official", "Personal", "Interview", "Service Technician", "Other"] as const;

type EntryType = "VISITOR" | "EMPLOYEE";

export default function NewVisitorPage() {
  const router = useRouter();
  const [entryType, setEntryType] = useState<EntryType>("VISITOR");
  const [photo, setPhoto] = useState<string | null>(null);
  const [govtIdPhoto, setGovtIdPhoto] = useState<string | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [hasDevices, setHasDevices] = useState(false);
  const [devicesList, setDevicesList] = useState("");
  const [purpose, setPurpose] = useState("");
  const [purposeOther, setPurposeOther] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Physical ID card number assigned from the pool (Visitor ID / Temp ID set).
  const [idCardNo, setIdCardNo] = useState<number | null>(null);

  // Employee-without-card fields — the number must be verified against the
  // employee directory; the name/designation are displayed, never typed.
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

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<VisitorFormData>({ shouldUnregister: true });

  // Data-storage consent: the policy popup opens as soon as the page does
  // (visitor entry is the default tab) — opening it mid-typing interrupted
  // the on-screen keyboard on kiosk tablets. Employee entries don't need it;
  // declining keeps the page usable for the Employees tab.
  const [consentOpen, setConsentOpen] = useState(false);
  const [consentGiven, setConsentGiven] = useState(false);
  const visitorName = watch("name") || "";

  useEffect(() => {
    setConsentOpen(true);
  }, []);

  // Fallback: if consent was declined but a visitor name is typed anyway,
  // the popup returns — a visitor can never be recorded without consent.
  useEffect(() => {
    if (entryType === "VISITOR" && visitorName.trim().length > 0 && !consentGiven && !consentOpen) {
      setConsentOpen(true);
    }
  }, [entryType, visitorName, consentGiven, consentOpen]);

  function declineConsent() {
    setConsentOpen(false);
    setValue("name", "");
    toast.info("Check-in cancelled — consent is required to proceed");
  }

  // The visitor's card number appears once their name is entered (and the
  // policy is accepted); the employee's once their number is verified.
  const idCardActive =
    entryType === "VISITOR"
      ? visitorName.trim().length > 0 && consentGiven
      : verifiedEmp !== null;

  async function onSubmit(data: VisitorFormData) {
    let payload: Record<string, any>;

    if (hasDevices && !devicesList.trim()) {
      toast.error("Please list the electronic devices being carried");
      return;
    }

    if (entryType === "VISITOR" && !consentGiven) {
      setConsentOpen(true);
      return;
    }
    if (!photo) {
      toast.error("Photo is required — capture it with the webcam");
      return;
    }
    if (entryType === "VISITOR" && !govtIdPhoto) {
      toast.error("Govt ID photo is required — capture it with the rear camera");
      return;
    }
    if (!signature) {
      toast.error("Signature is required");
      return;
    }

    if (entryType === "EMPLOYEE") {
      if (!verifiedEmp) {
        toast.error("Verify the employee number first");
        return;
      }
      payload = {
        visitorType: "EMPLOYEE",
        employeeCode: verifiedEmp.empId,
        name: verifiedEmp.name,
        purpose: empRemarks.trim(),
        photoData: photo,
        signatureData: signature,
      };
    } else {
      if (!purpose) {
        toast.error("Please select the purpose of visit");
        return;
      }
      if (purpose === "Other" && !purposeOther.trim()) {
        toast.error("Please enter the reason for the visit");
        return;
      }
      payload = {
        ...data,
        visitorType: "VISITOR",
        purpose: purpose === "Other" ? purposeOther.trim() : purpose,
        photoData: photo,
        signatureData: signature,
        govtIdPhotoData: govtIdPhoto,
      };
    }

    payload.hasDevices = hasDevices;
    payload.devices = hasDevices ? devicesList.trim() : null;
    payload.idCardNo = idCardNo;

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
      const cardNote =
        visitor.idCardNo != null
          ? ` — ${entryType === "EMPLOYEE" ? "Temp" : "Visitor"} ID card ${visitor.idCardNo}`
          : "";
      toast.success(
        entryType === "EMPLOYEE"
          ? `Employee entry #${visitor.serialNo} recorded${cardNote}`
          : `Visitor #${visitor.serialNo} checked in${cardNote}`
      );
      router.push("/visitors");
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
        <Link href="/visitors">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-1.5 size-4" /> Back to Visitor Management
          </Button>
        </Link>
        <FocusModeToggle />
      </div>

      <div>
        <h1 className="text-2xl font-bold tracking-tight">New Entry</h1>
        <p className="text-sm text-muted-foreground">
          Record a visitor, or an employee who forgot their ID card. The serial number and
          check-in time are assigned automatically.
        </p>
      </div>

      {/* Entry type toggle */}
      <div className="inline-flex rounded-lg border bg-muted/40 p-1">
        <button
          type="button"
          onClick={() => setEntryType("VISITOR")}
          className={`flex items-center gap-1.5 rounded-md px-4 py-1.5 text-sm font-medium transition ${
            entryType === "VISITOR" ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <User className="size-4" /> Visitor
        </button>
        <button
          type="button"
          onClick={() => setEntryType("EMPLOYEE")}
          className={`flex items-center gap-1.5 rounded-md px-4 py-1.5 text-sm font-medium transition ${
            entryType === "EMPLOYEE" ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <IdCard className="size-4" /> Employees
        </button>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {entryType === "VISITOR" ? (
          <Card>
            <CardHeader>
              <CardTitle>Visitor Details</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="name">Full Name *</Label>
                <Input id="name" placeholder="Visitor name" {...register("name", { required: "Name is required" })} />
                {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number *</Label>
                <Input id="phone" placeholder="+91 98765 43210" {...register("phone", { required: "Phone is required" })} />
                {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" placeholder="visitor@example.com" {...register("email")} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="whomToMeet">Whom to Meet *</Label>
                <Input
                  id="whomToMeet"
                  placeholder="Person / department they are visiting"
                  {...register("whomToMeet", { required: "Please enter whom they are visiting" })}
                />
                {errors.whomToMeet && <p className="text-xs text-destructive">{errors.whomToMeet.message}</p>}
              </div>

              <div className="space-y-2">
                <Label>Visitor ID Card</Label>
                <IdCardAssigner
                  type="VISITOR"
                  active={entryType === "VISITOR" && idCardActive}
                  value={idCardNo}
                  onChange={setIdCardNo}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="purpose">Purpose of Visit *</Label>
                <Select value={purpose} onValueChange={setPurpose}>
                  <SelectTrigger id="purpose">
                    <SelectValue placeholder="Select purpose" />
                  </SelectTrigger>
                  <SelectContent>
                    {PURPOSE_OPTIONS.map((p) => (
                      <SelectItem key={p} value={p}>{p}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {purpose === "Other" && (
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="purposeOther">Reason *</Label>
                  <Input
                    id="purposeOther"
                    placeholder="Enter the reason for the visit"
                    value={purposeOther}
                    onChange={(e) => setPurposeOther(e.target.value)}
                  />
                </div>
              )}

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="address">Address/Company</Label>
                <Textarea id="address" rows={2} placeholder="Visitor address or company" {...register("address")} />
              </div>
            </CardContent>
          </Card>
        ) : (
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
                      {verifying ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        "Verify"
                      )}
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
                    active={entryType === "EMPLOYEE" && idCardActive}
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
                This is recorded in the visitor log only — it does not change the employee&apos;s
                attendance.
              </p>
            </CardContent>
          </Card>
        )}

        {/* Electronic devices — applies to both visitors and employees */}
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

        <div className={`grid grid-cols-1 gap-6 sm:grid-cols-2 ${entryType === "VISITOR" ? "lg:grid-cols-3" : ""}`}>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Photo (Webcam) *</CardTitle>
            </CardHeader>
            <CardContent>
              <WebcamCapture value={photo} onCapture={setPhoto} />
            </CardContent>
          </Card>

          {entryType === "VISITOR" && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Govt ID (Rear Camera) *</CardTitle>
              </CardHeader>
              <CardContent>
                <WebcamCapture
                  value={govtIdPhoto}
                  onCapture={setGovtIdPhoto}
                  facingMode="environment"
                  captureLabel="Captured govt ID"
                />
              </CardContent>
            </Card>
          )}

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
          Privacy notice: the data collected here (including photos, govt ID and signature) is
          stored for security purposes only and is automatically deleted after 3 months (90 days).
        </p>

        <div className="flex justify-end gap-3">
          <Link href="/visitors">
            <Button type="button" variant="outline">Cancel</Button>
          </Link>
          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="mr-1.5 size-4 animate-spin" /> Saving…
              </>
            ) : (
              <>
                <Save className="mr-1.5 size-4" />
                {entryType === "EMPLOYEE" ? "Record Employee Entry" : "Check In Visitor"}
              </>
            )}
          </Button>
        </div>
      </form>

      {/* Data-storage policy consent — gates the visitor check-in. */}
      <Dialog open={consentOpen} onOpenChange={(open) => { if (!open) declineConsent(); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-primary" /> Visitor Information Storage Policy
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <p>To register your visit, we collect and store the following information:</p>
            <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
              <li>Your name, phone number and the purpose of your visit</li>
              <li>Your photograph and a photo of your government ID</li>
              <li>Your signature and any electronic devices you declare</li>
            </ul>
            <p className="text-muted-foreground">
              This data is used only for the security and safety of the premises, is kept
              confidential, and is <span className="font-medium text-foreground">automatically
              deleted after 3 months (90 days)</span>.
            </p>
            <p>By continuing, you consent to this information being collected and stored.</p>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={declineConsent}>
                Decline
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setConsentGiven(true);
                  setConsentOpen(false);
                }}
              >
                <ShieldCheck className="mr-1.5 size-4" /> I Accept
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
