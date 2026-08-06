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
import { UserPlus, ClipboardList, Users, IdCard } from "lucide-react";
import {
  getVisitDateRange,
  todayKey,
  maskPhone,
  KIOSK_VIEW_WINDOW_MS,
  type VisitorPeriod,
} from "@/lib/visitor-helpers";
import { VisitorFilters } from "../visitors/visitor-filters";
import { VisitorActions, type VisitorDTO } from "../visitors/visitor-actions";
import { FocusModeToggle } from "@/components/visitors/focus-mode-toggle";
import { ExportButton } from "@/components/visitors/export-button";
import { CompanyWatermark } from "@/components/visitors/company-watermark";

export const dynamic = "force-dynamic";

function fmtTime(value: Date | null) {
  if (!value) return "—";
  return new Date(value).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

function fmtDate(value: Date) {
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit", month: "short", year: "numeric", timeZone: "UTC",
  });
}

export default async function EmployeesPage({
  searchParams,
}: {
  searchParams: { period?: string; from?: string; to?: string; search?: string };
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
        You do not have access to the employee register.
      </div>
    );
  }

  const period = (searchParams.period || "today") as VisitorPeriod;
  const search = (searchParams.search || "").trim();

  const where: any = { visitorType: "EMPLOYEE" };
  const range = getVisitDateRange(period, searchParams.from, searchParams.to);
  if (range.gte || range.lte) where.visitDate = range;
  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { purpose: { contains: search, mode: "insensitive" } },
      { employeeCode: { contains: search, mode: "insensitive" } },
    ];
  }

  const today = todayKey();

  const [entries, todayCount, cardsOut] = await Promise.all([
    prisma.visitor.findMany({
      where,
      orderBy: [{ visitDate: "desc" }, { serialNo: "desc" }],
    }),
    prisma.visitor.count({ where: { visitorType: "EMPLOYEE", visitDate: today } }),
    prisma.visitor.count({ where: { visitorType: "EMPLOYEE", outTime: null } }),
  ]);

  const stats = [
    { label: "Employee Entries Today", value: todayCount, icon: Users, color: "text-blue-600 bg-blue-50" },
    { label: "Temp ID Cards Out", value: cardsOut, icon: IdCard, color: "text-amber-600 bg-amber-50" },
    { label: "Showing", value: entries.length, icon: ClipboardList, color: "text-violet-600 bg-violet-50" },
  ];

  return (
    <div className="space-y-6">
      <CompanyWatermark />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Employee Temp-ID Register</h1>
          <p className="text-sm text-muted-foreground">
            Employees who forgot their ID card check in here and receive a temporary ID.
            Recorded in the register only — attendance is not affected.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FocusModeToggle />
          {isHR && <ExportButton type="EMPLOYEE" />}
          <Link href="/employees/new">
            <Button>
              <UserPlus className="mr-1.5 size-4" /> New Employee Entry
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

      <VisitorFilters />

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-14">Sl. No</TableHead>
                <TableHead className="w-14">Photo</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Employee No</TableHead>
                <TableHead>Temp ID</TableHead>
                <TableHead>Remarks</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>In</TableHead>
                <TableHead>Out</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="py-10 text-center text-sm text-muted-foreground">
                    No employee entries found for the selected filters.
                  </TableCell>
                </TableRow>
              ) : (
                entries.map((v) => {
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
                      <TableCell className="font-medium">{v.name}</TableCell>
                      <TableCell className="whitespace-nowrap text-sm">{v.employeeCode || "—"}</TableCell>
                      <TableCell className="whitespace-nowrap text-sm font-medium">
                        {v.idCardNo ?? v.tempCardNumber ?? "—"}
                      </TableCell>
                      <TableCell className="max-w-[240px] truncate text-sm">{v.purpose}</TableCell>
                      <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                        {fmtDate(v.visitDate)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm">{fmtTime(v.inTime)}</TableCell>
                      <TableCell className="whitespace-nowrap text-sm">{fmtTime(v.outTime)}</TableCell>
                      <TableCell>
                        <VisitorActions visitor={dto} canView={canView} />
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
