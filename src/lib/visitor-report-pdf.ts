import jsPDF from "jspdf";
import { APP_TIMEZONE } from "@/lib/visitor-helpers";

export interface VisitorReportRow {
  serialNo: number;
  name: string;
  phone: string;
  purpose: string;
  whomToMeet: string;
  employeeCode: string;
  idCard: string;
  devices: string;
  date: string;
  inTime: string;
  outTime: string;
}

export interface VisitorReportOptions {
  /** Which register the rows belong to. */
  type: "VISITOR" | "EMPLOYEE";
  /** e.g. "Today", "01 Jul 2026 – 16 Jul 2026", "All Time". */
  periodLabel: string;
  /** Search term applied, if any. */
  search?: string;
}

interface Column {
  header: string;
  width: number;
  value: (r: VisitorReportRow) => string;
}

/**
 * Generates the visitor / employee temp-ID register as a landscape A4 PDF and
 * triggers the download. Text-only (no photos) so even large ranges stay small.
 */
export function generateVisitorReportPdf(rows: VisitorReportRow[], opts: VisitorReportOptions) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth(); // 297
  const pageHeight = doc.internal.pageSize.getHeight(); // 210
  const margin = 12;

  const isEmployee = opts.type === "EMPLOYEE";

  const columns: Column[] = isEmployee
    ? [
        { header: "Sl.", width: 12, value: (r) => String(r.serialNo) },
        { header: "Name", width: 52, value: (r) => r.name },
        { header: "Employee No", width: 30, value: (r) => r.employeeCode },
        { header: "Temp ID", width: 18, value: (r) => r.idCard },
        { header: "Remarks", width: 60, value: (r) => r.purpose },
        { header: "Devices", width: 40, value: (r) => r.devices },
        { header: "Date", width: 24, value: (r) => r.date },
        { header: "In", width: 18, value: (r) => r.inTime },
        { header: "Out", width: 18, value: (r) => r.outTime },
      ]
    : [
        { header: "Sl.", width: 12, value: (r) => String(r.serialNo) },
        { header: "Name", width: 42, value: (r) => r.name },
        { header: "Phone", width: 28, value: (r) => r.phone },
        { header: "Purpose", width: 36, value: (r) => r.purpose },
        { header: "Whom to Meet", width: 36, value: (r) => r.whomToMeet },
        { header: "ID Card", width: 16, value: (r) => r.idCard },
        { header: "Devices", width: 42, value: (r) => r.devices },
        { header: "Date", width: 24, value: (r) => r.date },
        { header: "In", width: 18, value: (r) => r.inTime },
        { header: "Out", width: 18, value: (r) => r.outTime },
      ];

  const title = "Visitor Management System";
  const subtitle = `${isEmployee ? "Employee Temp ID Register" : "Visitor Register"} — ${opts.periodLabel}${
    opts.search ? ` — search: "${opts.search}"` : ""
  }`;

  let y = 0;

  function drawPageHeader() {
    y = margin + 4;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(30, 30, 30);
    doc.text(title, margin, y);
    y += 6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(90, 90, 90);
    doc.text(subtitle, margin, y);
    y += 7;
    drawTableHeader();
  }

  function drawTableHeader() {
    doc.setFillColor(240, 240, 240);
    doc.rect(margin, y - 4.5, pageWidth - margin * 2, 7, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(40, 40, 40);
    let x = margin + 2;
    for (const col of columns) {
      doc.text(col.header, x, y);
      x += col.width;
    }
    y += 6;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(30, 30, 30);
  }

  /** Truncates a value so it fits its column width (with an ellipsis). */
  function fit(text: string, width: number): string {
    let t = (text || "—").replace(/\s+/g, " ").trim() || "—";
    const maxW = width - 3;
    if (doc.getTextWidth(t) <= maxW) return t;
    while (t.length > 1 && doc.getTextWidth(t + "…") > maxW) {
      t = t.slice(0, -1);
    }
    return t + "…";
  }

  drawPageHeader();

  doc.setFontSize(8.5);
  for (const row of rows) {
    if (y > pageHeight - margin - 6) {
      doc.addPage();
      drawPageHeader();
      doc.setFontSize(8.5);
    }
    let x = margin + 2;
    for (const col of columns) {
      doc.text(fit(col.value(row), col.width), x, y);
      x += col.width;
    }
    // Row separator line.
    doc.setDrawColor(225, 225, 225);
    doc.line(margin, y + 1.8, pageWidth - margin, y + 1.8);
    y += 6;
  }

  if (rows.length === 0) {
    doc.setTextColor(120, 120, 120);
    doc.text("No entries for the selected filters.", margin + 2, y);
    y += 6;
  }

  // Footer: totals + generation timestamp on every page.
  const generatedAt = new Date().toLocaleString("en-IN", {
    dateStyle: "medium", timeStyle: "short", timeZone: APP_TIMEZONE,
  });
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    doc.text(`Total entries: ${rows.length}`, margin, pageHeight - 6);
    doc.text(`Generated ${generatedAt} — page ${p} of ${pageCount}`, pageWidth - margin, pageHeight - 6, {
      align: "right",
    });
  }

  const stamp = new Date().toISOString().slice(0, 10);
  doc.save(`${isEmployee ? "temp-id" : "visitor"}-register-${stamp}.pdf`);
}
