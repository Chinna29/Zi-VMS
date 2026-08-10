"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Download, FileDown, FileSpreadsheet, Loader2, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import type { VisitorReportRow } from "@/lib/visitor-report-pdf";
import { APP_TIMEZONE } from "@/lib/visitor-helpers";

const PERIOD_LABELS: Record<string, string> = {
  today: "Today",
  week: "This Week",
  month: "This Month",
  custom: "Custom Range",
  all: "All Time",
};

function fmtTime(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleTimeString("en-IN", {
    hour: "2-digit", minute: "2-digit", timeZone: APP_TIMEZONE,
  });
}

function fmtDate(value: string) {
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit", month: "short", year: "numeric", timeZone: "UTC",
  });
}

/**
 * Register download for admin/HR: PDF or Excel. Rows are fetched at click time
 * using the CURRENT URL filters (period / dates / search / tab), so the export
 * always matches exactly what the table shows.
 */
export function ExportButton({ type }: { type: "VISITOR" | "EMPLOYEE" }) {
  const params = useSearchParams();
  const [busy, setBusy] = useState(false);

  const isEmployee = type === "EMPLOYEE";

  async function fetchRows(): Promise<{ rows: VisitorReportRow[]; periodLabel: string; search?: string }> {
    const qp = new URLSearchParams();
    const period = params.get("period") || "today";
    qp.set("period", period);
    for (const key of ["from", "to", "search"] as const) {
      const v = params.get(key);
      if (v) qp.set(key, v);
    }
    qp.set("type", type);
    qp.set("compact", "1");

    const res = await fetch(`/api/visitors?${qp}`);
    if (!res.ok) throw new Error("Failed to load entries");
    const data = await res.json();

    const rows: VisitorReportRow[] = data.map((v: any) => ({
      serialNo: v.serialNo,
      name: v.name,
      phone: v.phone || "—",
      purpose: v.purpose,
      whomToMeet: v.whomToMeet || "—",
      employeeCode: v.employeeCode || "—",
      idCard: v.idCardNo != null ? String(v.idCardNo) : v.tempCardNumber || "—",
      devices: v.hasDevices ? v.devices || "Yes" : "None",
      date: fmtDate(v.visitDate),
      inTime: fmtTime(v.inTime),
      outTime: fmtTime(v.outTime),
    }));

    const from = params.get("from");
    const to = params.get("to");
    const periodLabel =
      period === "custom" && (from || to)
        ? `${from || "…"} to ${to || "…"}`
        : PERIOD_LABELS[period] || "Today";

    return { rows, periodLabel, search: params.get("search") || undefined };
  }

  async function downloadPdf() {
    setBusy(true);
    try {
      const { rows, periodLabel, search } = await fetchRows();
      const { generateVisitorReportPdf } = await import("@/lib/visitor-report-pdf");
      generateVisitorReportPdf(rows, { type, periodLabel, search });
    } catch {
      toast.error("Failed to generate the PDF");
    } finally {
      setBusy(false);
    }
  }

  async function downloadExcel() {
    setBusy(true);
    try {
      const { rows } = await fetchRows();
      const XLSX = await import("xlsx");

      const sheetRows = rows.map((r) =>
        isEmployee
          ? {
              "Sl. No": r.serialNo,
              Name: r.name,
              "Employee No": r.employeeCode,
              "Temp ID": r.idCard,
              Remarks: r.purpose,
              Devices: r.devices,
              Date: r.date,
              In: r.inTime,
              Out: r.outTime,
            }
          : {
              "Sl. No": r.serialNo,
              Name: r.name,
              Phone: r.phone,
              Purpose: r.purpose,
              "Whom to Meet": r.whomToMeet,
              "ID Card": r.idCard,
              Devices: r.devices,
              Date: r.date,
              In: r.inTime,
              Out: r.outTime,
            }
      );

      const ws = XLSX.utils.json_to_sheet(sheetRows);
      ws["!cols"] = Object.keys(sheetRows[0] ?? { a: 1 }).map((key) => ({
        wch: Math.max(key.length, ...sheetRows.map((r: any) => String(r[key] ?? "").length)) + 2,
      }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, isEmployee ? "Temp ID Register" : "Visitor Register");

      const stamp = new Date().toISOString().slice(0, 10);
      XLSX.writeFile(wb, `${isEmployee ? "temp-id" : "visitor"}-register-${stamp}.xlsx`);
    } catch {
      toast.error("Failed to generate the Excel file");
    } finally {
      setBusy(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" disabled={busy}>
          {busy ? (
            <Loader2 className="mr-1.5 size-4 animate-spin" />
          ) : (
            <Download className="mr-1.5 size-4" />
          )}
          Download
          <ChevronDown className="ml-1.5 size-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={downloadPdf}>
          <FileDown className="mr-2 size-4" /> PDF
        </DropdownMenuItem>
        <DropdownMenuItem onClick={downloadExcel}>
          <FileSpreadsheet className="mr-2 size-4" /> Excel
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
