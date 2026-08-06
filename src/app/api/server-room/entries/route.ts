import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  canManageServerRoom,
  canUseServerRoomKiosk,
  getServerRoomStatus,
} from "@/lib/server-room";

/**
 * GET /api/server-room/entries
 * Lists the entry/exit log, newest first. IT Support / Admin only.
 */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canManageServerRoom((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const entries = await prisma.serverRoomEntry.findMany({
    orderBy: { inTime: "desc" },
    take: 200,
    include: { request: { select: { purpose: true } } },
  });
  return NextResponse.json(entries);
}

/**
 * POST /api/server-room/entries   { empId }
 *
 * Logs a server-room entry. Authorization is re-checked server-side: the
 * employee must be on the standing list or hold an approved one-time request
 * (which is consumed — status flips to USED).
 */
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canUseServerRoomKiosk((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const empId = (body.empId || "").trim();
  if (!empId) {
    return NextResponse.json({ error: "empId is required" }, { status: 400 });
  }

  const status = await getServerRoomStatus(empId);
  if (!status) {
    return NextResponse.json({ error: "Employee number not found" }, { status: 404 });
  }
  if (status.activeEntry) {
    return NextResponse.json(
      { error: "Already checked in to the server room — check out first" },
      { status: 409 }
    );
  }

  const createdById = ((session.user as any).id as string) || null;
  const base = {
    empId: status.employee.empId,
    name: status.employee.name,
    createdById,
  };

  // Standing access (IT Support staff) enters directly; everyone else consumes
  // their approved one-time request atomically.
  if (status.hasStandingAccess) {
    const entry = await prisma.serverRoomEntry.create({ data: base });
    return NextResponse.json(entry, { status: 201 });
  }

  if (!status.approvedRequest) {
    return NextResponse.json(
      { error: "Not authorized — submit an access request and wait for IT Support approval" },
      { status: 403 }
    );
  }

  const requestId = status.approvedRequest.id;
  try {
    const entry = await prisma.$transaction(async (tx) => {
      // Status guard makes the consume atomic: a second kiosk hitting the same
      // approved request loses the race and gets count 0.
      const { count } = await tx.serverRoomRequest.updateMany({
        where: { id: requestId, status: "APPROVED" },
        data: { status: "USED" },
      });
      if (count === 0) throw new Error("REQUEST_CONSUMED");
      return tx.serverRoomEntry.create({ data: { ...base, requestId } });
    });
    return NextResponse.json(entry, { status: 201 });
  } catch (e: any) {
    if (e?.message === "REQUEST_CONSUMED") {
      return NextResponse.json(
        { error: "This approval was already used — submit a new request" },
        { status: 409 }
      );
    }
    console.error("[server-room] Failed to record entry:", e);
    return NextResponse.json({ error: "Failed to record entry" }, { status: 500 });
  }
}
