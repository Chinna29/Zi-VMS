import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  canManageServerRoom,
  canUseServerRoomKiosk,
  getServerRoomStatus,
  notifyServerRoomManagers,
} from "@/lib/server-room";

/**
 * GET /api/server-room/requests?status=PENDING|APPROVED|REJECTED|USED
 * Lists access requests, newest first. IT Support / Admin only.
 */
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canManageServerRoom((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const status = new URL(req.url).searchParams.get("status");
  const where: any = {};
  if (status && ["PENDING", "APPROVED", "REJECTED", "USED"].includes(status)) {
    where.status = status;
  }

  const requests = await prisma.serverRoomRequest.findMany({
    where,
    orderBy: { requestedAt: "desc" },
    take: 200,
    include: { decidedBy: { select: { name: true, email: true } } },
  });

  return NextResponse.json(requests);
}

/**
 * POST /api/server-room/requests   { empId, purpose }
 *
 * Creates a one-time access request for a verified employee and notifies all
 * IT Support / Admin users (in-app + email). Anyone who is not already
 * authorized goes through this — including walk-ups at the door kiosk.
 */
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canUseServerRoomKiosk((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const empId = (body.empId || "").trim();
  const purpose = (body.purpose || "").trim();
  if (!empId || !purpose) {
    return NextResponse.json(
      { error: "Employee number and purpose are required" },
      { status: 400 }
    );
  }

  const status = await getServerRoomStatus(empId);
  if (!status) {
    return NextResponse.json({ error: "Employee number not found" }, { status: 404 });
  }
  if (status.hasStandingAccess) {
    return NextResponse.json(
      { error: "This employee already has standing server-room access" },
      { status: 409 }
    );
  }
  if (status.approvedRequest) {
    return NextResponse.json(
      { error: "An approved entry is already available — no new request needed" },
      { status: 409 }
    );
  }
  if (status.pendingRequest) {
    return NextResponse.json(
      { error: "A request is already pending IT Support approval" },
      { status: 409 }
    );
  }

  const request = await prisma.serverRoomRequest.create({
    data: {
      empId: status.employee.empId,
      name: status.employee.name,
      designation: status.employee.designation,
      department: status.employee.department,
      purpose,
    },
  });

  const senderId = (session.user as any).id as string;
  const who = [
    status.employee.name,
    status.employee.designation,
    status.employee.department,
  ]
    .filter(Boolean)
    .join(", ");
  await notifyServerRoomManagers(
    senderId,
    `Server room access request — ${status.employee.name} (${status.employee.empId})`,
    `${who} (Emp No ${status.employee.empId}) has requested server-room access.\n\n` +
      `Purpose: ${purpose}\n\n` +
      `Approve or reject this request from the Server Room dashboard.`
  );

  return NextResponse.json(request, { status: 201 });
}
