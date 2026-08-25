import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { ArrowLeft, IdCard, TrendingUp, Users } from "lucide-react";
import { getVisitDateRange, type VisitorPeriod } from "@/lib/visitor-helpers";
import { ForgotIdTrendsChart, type TrendBarDatum } from "@/components/visitors/forgot-id-trends-chart";
import { CompanyWatermark } from "@/components/visitors/company-watermark";

export const dynamic = "force-dynamic";

type TrendRow = {
  employeeCode: string | null;
  name: string;
  department: string | null;
  count: number;
  lastDate: Date;
};

function fmtDate(value: Date) {
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit", month: "short", year: "numeric", timeZone: "UTC",
  });
}

export default async function IdTrendsPage({
  searchParams,
}: {
  searchParams: { period?: string };
}) {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  const isHR = role === "ADMIN" || role === "HR";

  // Defensive guard — middleware already restricts this route to ADMIN/HR.
  if (!isHR) {
    return (
      <div className="p-6 text-center text-muted-foreground">
        You do not have access to ID trends.
      </div>
    );
  }

  const period: VisitorPeriod = searchParams.period === "month" ? "month" : "week";
  const range = getVisitDateRange(period);

  const entries = await prisma.visitor.findMany({
    where: { visitorType: "EMPLOYEE", visitDate: range },
    orderBy: { visitDate: "asc" },
    select: { employeeCode: true, name: true, visitDate: true },
  });

  // Group by employee number (name as fallback for entries missing a number).
  // Same-day duplicates still count once each — every entry is a forgotten ID.
  const byEmployee = new Map<string, TrendRow>();
  for (const e of entries) {
    const code = e.employeeCode?.trim() || null;
    const key = code ? `code:${code.toUpperCase()}` : `name:${e.name.trim().toLowerCase()}`;
    const row = byEmployee.get(key);
    if (row) {
      row.count += 1;
      row.lastDate = e.visitDate;
      row.name = e.name; // keep the latest spelling
    } else {
      byEmployee.set(key, {
        employeeCode: code,
        name: e.name,
        department: null,
        count: 1,
        lastDate: e.visitDate,
      });
    }
  }

  const rows = [...byEmployee.values()].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name)
  );

  // Enrich with department from the employee directory where the number matches.
  const codes = rows.map((r) => r.employeeCode).filter((c): c is string => !!c);
  if (codes.length > 0) {
    const directory = await prisma.employee.findMany({
      where: { empId: { in: codes } },
      select: { empId: true, department: true },
    });
    const deptByCode = new Map(directory.map((d) => [d.empId, d.department]));
    for (const r of rows) {
      if (r.employeeCode) r.department = deptByCode.get(r.employeeCode) ?? null;
    }
  }

  const totalEntries = entries.length;
  const uniqueEmployees = rows.length;
  const repeatOffenders = rows.filter((r) => r.count > 1).length;
  const top = rows[0];

  const chartData: TrendBarDatum[] = rows.slice(0, 10).map((r) => ({
    label: r.employeeCode ? `${r.name} (${r.employeeCode})` : r.name,
    count: r.count,
  }));

  const periodLabel = period === "week" ? "this week" : "this month";

  const stats = [
    { label: `Forgot-ID Entries (${periodLabel})`, value: totalEntries, icon: IdCard, color: "text-amber-600 bg-amber-50" },
    { label: "Employees Involved", value: uniqueEmployees, icon: Users, color: "text-blue-600 bg-blue-50" },
    { label: "Repeat Offenders (2+)", value: repeatOffenders, icon: TrendingUp, color: "text-rose-600 bg-rose-50" },
  ];

  return (
    <div className="space-y-6">
      <CompanyWatermark />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Forgot-ID Trends</h1>
          <p className="text-sm text-muted-foreground">
            Employees who entered without their ID card, ranked by how often — {periodLabel}.
          </p>
        </div>
        <Link href="/visitors?type=employee">
          <Button variant="outline">
            <ArrowLeft className="mr-1.5 size-4" /> Employee Register
          </Button>
        </Link>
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

      {/* Period tabs: current week (Mon–today) vs current calendar month. */}
      <div className="inline-flex rounded-lg border bg-muted/40 p-1">
        <Link
          href="/visitors/trends?period=week"
          className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${
            period === "week" ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          This Week
        </Link>
        <Link
          href="/visitors/trends?period=month"
          className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${
            period === "month" ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          This Month
        </Link>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Top 10 — most forgotten IDs {periodLabel}</CardTitle>
        </CardHeader>
        <CardContent>
          <ForgotIdTrendsChart data={chartData} />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-14">Rank</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Employee No</TableHead>
                <TableHead>Department</TableHead>
                <TableHead className="text-right">Times Forgot</TableHead>
                <TableHead className="text-right">Last Forgot On</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                    No employee forgot-ID entries {periodLabel}.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((r, i) => (
                  <TableRow key={`${r.employeeCode ?? r.name}-${i}`}>
                    <TableCell className="font-medium">{i + 1}</TableCell>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm">{r.employeeCode || "—"}</TableCell>
                    <TableCell className="text-sm">{r.department || "—"}</TableCell>
                    <TableCell className="text-right">
                      <Badge
                        variant="secondary"
                        className={
                          r.count >= 3
                            ? "bg-rose-50 text-rose-700"
                            : r.count === 2
                              ? "bg-amber-50 text-amber-700"
                              : "bg-slate-100 text-slate-600"
                        }
                      >
                        {r.count}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right text-sm text-muted-foreground">
                      {fmtDate(r.lastDate)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
