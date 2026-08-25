import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { UserPlus, ClipboardList, LogIn, Users, KeyRound, User, IdCard, TrendingUp } from "lucide-react";
import {
  getVisitDateRange,
  todayKey,
  maskPhone,
  APP_TIMEZONE,
  KIOSK_VIEW_WINDOW_MS,
  type VisitorPeriod,
} from "@/lib/visitor-helpers";
import { VisitorFilters } from "./visitor-filters";
import { VisitorActions, type VisitorDTO } from "./visitor-actions";
import { FocusModeToggle } from "@/components/visitors/focus-mode-toggle";
import { ExportButton } from "@/components/visitors/export-button";
import { CompanyWatermark } from "@/components/visitors/company-watermark";

export const dynamic = "force-dynamic";

function fmtTime(value: Date | null) {
  if (!value) return "—";
  return new Date(value).toLocaleTimeString("en-IN", {
    hour: "2-digit", minute: "2-digit", timeZone: APP_TIMEZONE,
  });
}

function fmtDate(value: Date) {
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit", month: "short", year: "numeric", timeZone: "UTC",
  });
}

export default async function VisitorsPage({
  searchParams,
}: {
  searchParams: { period?: string; from?: string; to?: string; search?: string; type?: string };
}) {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  const isHR = role === "ADMIN" || role === "HR";
  const isKiosk = role === "VISITOR";
  const canAccess = isHR || isKiosk;

  // Defensive guard — middleware already restricts this route to ADMIN/HR/VISITOR.
  if (!canAccess) {
    return (
      <div className="p-6 text-center text-muted-foreground">
        You do not have access to the visitor register.
      </div>
    );
  }

  const period = (searchParams.period || "today") as VisitorPeriod;
  const search = (searchParams.search || "").trim();
  const activeType = searchParams.type === "employee" ? "EMPLOYEE" : "VISITOR";
  const isEmployeeTab = activeType === "EMPLOYEE";

  const where: any = { visitorType: activeType };
  const range = getVisitDateRange(period, searchParams.from, searchParams.to);
  if (range.gte || range.lte) where.visitDate = range;
  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { phone: { contains: search } },
      { purpose: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
      { whomToMeet: { contains: search, mode: "insensitive" } },
      { employeeCode: { contains: search, mode: "insensitive" } },
    ];
  }

  const today = todayKey();

  const [visitors, todayCount, inPremises] = await Promise.all([
    prisma.visitor.findMany({
      where,
      orderBy: [{ visitDate: "desc" }, { serialNo: "desc" }],
    }),
    prisma.visitor.count({ where: { visitorType: activeType, visitDate: today } }),
    prisma.visitor.count({ where: { visitorType: activeType, outTime: null } }),
  ]);

  const stats = isEmployeeTab
    ? [
        { label: "Employee Entries Today", value: todayCount, icon: Users, color: "text-blue-600 bg-blue-50" },
        { label: "Temp ID Cards Out", value: inPremises, icon: IdCard, color: "text-amber-600 bg-amber-50" },
        { label: "Showing", value: visitors.length, icon: ClipboardList, color: "text-violet-600 bg-violet-50" },
      ]
    : [
        { label: "Visitors Today", value: todayCount, icon: Users, color: "text-blue-600 bg-blue-50" },
        { label: "Currently In Premises", value: inPremises, icon: LogIn, color: "text-green-600 bg-green-50" },
        { label: "Showing", value: visitors.length, icon: ClipboardList, color: "text-violet-600 bg-violet-50" },
      ];

  // Tab links preserve the active filters.
  function tabHref(type: "visitor" | "employee") {
    const qp = new URLSearchParams();
    if (searchParams.period) qp.set("period", searchParams.period);
    if (searchParams.from) qp.set("from", searchParams.from);
    if (searchParams.to) qp.set("to", searchParams.to);
    if (searchParams.search) qp.set("search", searchParams.search);
    if (type === "employee") qp.set("type", "employee");
    const qs = qp.toString();
    return `/visitors${qs ? `?${qs}` : ""}`;
  }

  return (
    <div className="space-y-6">
      <CompanyWatermark />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Visitor Management System</h1>
          <p className="text-sm text-muted-foreground">
            Digital visitor register, filterable by date. Stored data is automatically deleted
            after 3 months (90 days).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FocusModeToggle />
          {isHR && <ExportButton type={activeType} />}
          {isHR && (
            <Link href="/visitors/trends">
              <Button variant="outline">
                <TrendingUp className="mr-1.5 size-4" /> ID Trends
              </Button>
            </Link>
          )}
          {isHR && (
            <Link href="/visitors/logins">
              <Button variant="outline">
                <KeyRound className="mr-1.5 size-4" /> Visitor Logins
              </Button>
            </Link>
          )}
          <Link href="/visitors/new">
            <Button>
              <UserPlus className="mr-1.5 size-4" /> New Visitor
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardContent className="flex items-center gap-4 p-4">
              <div className={`flex size-10 items-center justify-center rounded-lg ${s.color}`}>
                <s.icon className="size-5" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{s.label}</p>
                <p className="text-xl font-bold">{s.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Separator />

      {/* Register tabs: visitors and employee temp-ID entries are separate views. */}
      <div className="inline-flex rounded-lg border bg-muted/40 p-1">
        <Link
          href={tabHref("visitor")}
          className={`flex items-center gap-1.5 rounded-md px-4 py-1.5 text-sm font-medium transition ${
            !isEmployeeTab ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <User className="size-4" /> Visitors
        </Link>
        <Link
          href={tabHref("employee")}
          className={`flex items-center gap-1.5 rounded-md px-4 py-1.5 text-sm font-medium transition ${
            isEmployeeTab ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <IdCard className="size-4" /> Employees
        </Link>
      </div>

      <VisitorFilters />

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-14">Sl. No</TableHead>
                <TableHead className="w-14">Photo</TableHead>
                <TableHead>Name</TableHead>
                {isEmployeeTab ? (
                  <>
                    <TableHead>Employee No</TableHead>
                    <TableHead>Temp ID</TableHead>
                    <TableHead>Remarks</TableHead>
                  </>
                ) : (
                  <>
                    <TableHead>Phone</TableHead>
                    <TableHead>Purpose</TableHead>
                    <TableHead>To Meet</TableHead>
                  </>
                )}
                <TableHead>Date</TableHead>
                <TableHead>In</TableHead>
                <TableHead>Out</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visitors.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="py-10 text-center text-sm text-muted-foreground">
                    No {isEmployeeTab ? "employee entries" : "visitors"} found for the selected filters.
                  </TableCell>
                </TableRow>
              ) : (
                visitors.map((v) => {
                  // Kiosk sessions: mask phone numbers and only allow opening
                  // an entry's details within 2 minutes of check-in.
                  const phoneShown = isKiosk ? maskPhone(v.phone) : v.phone;
                  const canView =
                    !isKiosk || Date.now() - v.inTime.getTime() < KIOSK_VIEW_WINDOW_MS;
                  const dto: VisitorDTO = {
                    id: v.id,
                    serialNo: v.serialNo,
                    visitorType: v.visitorType,
                    name: v.name,
                    phone: phoneShown,
                    email: v.email,
                    address: v.address,
                    purpose: v.purpose,
                    employeeCode: v.employeeCode,
                    tempCardNumber: v.tempCardNumber,
                    idCardNo: v.idCardNo,
                    whomToMeet: v.whomToMeet,
                    hasDevices: v.hasDevices,
                    devices: v.devices,
                    inTime: v.inTime.toISOString(),
                    outTime: v.outTime ? v.outTime.toISOString() : null,
                    photoData: v.photoData,
                    signatureData: v.signatureData,
                    govtIdPhotoData: v.govtIdPhotoData,
                  };
                  return (
                    <TableRow key={v.id}>
                      <TableCell className="font-medium">{v.serialNo}</TableCell>
                      <TableCell>
                        {v.photoData ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={v.photoData} alt={v.name} className="size-9 rounded-full object-cover" />
                        ) : (
                          <div className="flex size-9 items-center justify-center rounded-full bg-muted text-xs text-muted-foreground">
                            {v.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="font-medium">
                        {v.name}
                        {!isEmployeeTab && v.idCardNo != null && (
                          <p className="text-xs text-muted-foreground">Visitor ID {v.idCardNo}</p>
                        )}
                      </TableCell>
                      {isEmployeeTab ? (
                        <>
                          <TableCell className="whitespace-nowrap text-sm">{v.employeeCode || "—"}</TableCell>
                          <TableCell className="whitespace-nowrap text-sm font-medium">
                            {v.idCardNo ?? v.tempCardNumber ?? "—"}
                          </TableCell>
                          <TableCell className="max-w-[240px] truncate text-sm">{v.purpose}</TableCell>
                        </>
                      ) : (
                        <>
                          <TableCell className="whitespace-nowrap text-sm">{phoneShown || "—"}</TableCell>
                          <TableCell className="max-w-[200px] truncate text-sm">{v.purpose}</TableCell>
                          <TableCell className="max-w-[160px] truncate text-sm">{v.whomToMeet || "—"}</TableCell>
                        </>
                      )}
                      <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                        {fmtDate(v.visitDate)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm">{fmtTime(v.inTime)}</TableCell>
                      <TableCell className="whitespace-nowrap text-sm">{fmtTime(v.outTime)}</TableCell>
                      <TableCell>
                        <VisitorActions visitor={dto} canView={canView} canDelete={isHR} />
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
