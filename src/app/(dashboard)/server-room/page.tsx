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
import { Server, DoorOpen, ClipboardList, ShieldCheck, Users } from "lucide-react";
import { CompanyWatermark } from "@/components/visitors/company-watermark";
import { APP_TIMEZONE } from "@/lib/visitor-helpers";
import { RequestActions } from "./request-actions";
import { EntryCheckoutButton } from "./entry-checkout-button";
import { AuthorizedManager } from "./authorized-manager";

export const dynamic = "force-dynamic";

function fmtTime(value: Date | null) {
  if (!value) return "—";
  return new Date(value).toLocaleTimeString("en-IN", {
    hour: "2-digit", minute: "2-digit", timeZone: APP_TIMEZONE,
  });
}

function fmtDateTime(value: Date | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-IN", {
    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: APP_TIMEZONE,
  });
}

const STATUS_BADGE: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  APPROVED: "bg-green-100 text-green-800",
  REJECTED: "bg-red-100 text-red-800",
  USED: "bg-slate-100 text-slate-600",
};

export default async function ServerRoomPage() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  const canManage = role === "ADMIN" || role === "ITSUPPORT";

  // Defensive guard — middleware already restricts this route to ADMIN/ITSUPPORT.
  if (!canManage) {
    return (
      <div className="p-6 text-center text-muted-foreground">
        You do not have access to the server room dashboard.
      </div>
    );
  }

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [pendingRequests, recentRequests, entries, authorized, insideCount, todayCount] =
    await Promise.all([
      prisma.serverRoomRequest.findMany({
        where: { status: "PENDING" },
        orderBy: { requestedAt: "asc" },
      }),
      prisma.serverRoomRequest.findMany({
        where: { status: { not: "PENDING" } },
        orderBy: { requestedAt: "desc" },
        take: 30,
        include: { decidedBy: { select: { name: true, email: true } } },
      }),
      prisma.serverRoomEntry.findMany({
        orderBy: { inTime: "desc" },
        take: 50,
        include: { request: { select: { purpose: true } } },
      }),
      prisma.serverRoomAccess.findMany({
        orderBy: { createdAt: "asc" },
        include: { addedBy: { select: { name: true, email: true } } },
      }),
      prisma.serverRoomEntry.count({ where: { outTime: null } }),
      prisma.serverRoomEntry.count({ where: { inTime: { gte: startOfToday } } }),
    ]);

  const stats = [
    { label: "Pending Requests", value: pendingRequests.length, icon: ClipboardList, color: "text-amber-600 bg-amber-50" },
    { label: "Currently Inside", value: insideCount, icon: DoorOpen, color: "text-green-600 bg-green-50" },
    { label: "Entries Today", value: todayCount, icon: Server, color: "text-blue-600 bg-blue-50" },
    { label: "Authorized Personnel", value: authorized.length, icon: ShieldCheck, color: "text-violet-600 bg-violet-50" },
  ];

  return (
    <div className="space-y-6">
      <CompanyWatermark />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Server Room Access</h1>
          <p className="text-sm text-muted-foreground">
            Only authorized personnel may enter. Approvals are one-time — each visit needs a
            fresh request unless the person is on the standing authorized list.
          </p>
        </div>
        <Link href="/server-room/access">
          <Button>
            <DoorOpen className="mr-1.5 size-4" /> Entry Kiosk
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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

      {/* Pending approvals */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ClipboardList className="size-4" /> Pending Approvals
            {pendingRequests.length > 0 && (
              <Badge className="bg-amber-100 text-amber-800">{pendingRequests.length}</Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Emp No</TableHead>
                <TableHead>Purpose</TableHead>
                <TableHead>Requested</TableHead>
                <TableHead className="text-right">Decision</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pendingRequests.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                    No requests waiting for approval.
                  </TableCell>
                </TableRow>
              ) : (
                pendingRequests.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">
                      {r.name}
                      {(r.designation || r.department) && (
                        <p className="text-xs text-muted-foreground">
                          {[r.designation, r.department].filter(Boolean).join(", ")}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">{r.empId}</TableCell>
                    <TableCell className="max-w-[260px] truncate text-sm">{r.purpose}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                      {fmtDateTime(r.requestedAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <RequestActions requestId={r.id} name={r.name} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Entry / exit log */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <DoorOpen className="size-4" /> Entry Log
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Emp No</TableHead>
                <TableHead>Access</TableHead>
                <TableHead>In</TableHead>
                <TableHead>Out</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                    No server-room entries recorded yet.
                  </TableCell>
                </TableRow>
              ) : (
                entries.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="font-medium">{e.name}</TableCell>
                    <TableCell className="text-sm">{e.empId}</TableCell>
                    <TableCell className="max-w-[220px] text-sm">
                      {e.requestId ? (
                        <span className="truncate" title={e.request?.purpose || undefined}>
                          One-time{e.request?.purpose ? ` — ${e.request.purpose}` : ""}
                        </span>
                      ) : (
                        <Badge variant="secondary" className="bg-violet-100 text-violet-800">
                          Standing access
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm">{fmtDateTime(e.inTime)}</TableCell>
                    <TableCell className="whitespace-nowrap text-sm">
                      {e.outTime ? (
                        fmtTime(e.outTime)
                      ) : (
                        <Badge className="bg-green-100 text-green-800">Inside</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {!e.outTime && <EntryCheckoutButton entryId={e.id} name={e.name} />}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Standing authorized list */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="size-4" /> Authorized Personnel (standing access)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <AuthorizedManager
            initial={authorized.map((a) => ({
              id: a.id,
              empId: a.empId,
              name: a.name,
              note: a.note,
              addedBy: a.addedBy?.name || a.addedBy?.email || null,
            }))}
          />
        </CardContent>
      </Card>

      {/* Decision history */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="size-4" /> Request History
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Purpose</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Decided By</TableHead>
                <TableHead>Requested</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentRequests.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                    No decided requests yet.
                  </TableCell>
                </TableRow>
              ) : (
                recentRequests.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">
                      {r.name}
                      <p className="text-xs text-muted-foreground">{r.empId}</p>
                    </TableCell>
                    <TableCell className="max-w-[260px] truncate text-sm">{r.purpose}</TableCell>
                    <TableCell>
                      <Badge className={STATUS_BADGE[r.status] || ""} variant="secondary">
                        {r.status}
                      </Badge>
                      {r.decisionNote && (
                        <p className="mt-0.5 max-w-[200px] truncate text-xs text-muted-foreground" title={r.decisionNote}>
                          {r.decisionNote}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">
                      {r.decidedBy?.name || r.decidedBy?.email || "—"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                      {fmtDateTime(r.requestedAt)}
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
