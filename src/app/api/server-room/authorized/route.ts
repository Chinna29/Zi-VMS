import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManageServerRoom } from "@/lib/server-room";

/**
 * GET /api/server-room/authorized
 * Lists the standing authorized personnel. IT Support / Admin only.
 */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canManageServerRoom((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const list = await prisma.serverRoomAccess.findMany({
    orderBy: { createdAt: "asc" },
    include: { addedBy: { select: { name: true, email: true } } },
  });
  return NextResponse.json(list);
}

/**
 * POST /api/server-room/authorized   { empId, note? }
 * Adds an employee to the standing authorized list.
 */
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canManageServerRoom((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const empId = (body.empId || "").trim();
  if (!empId) {
    return NextResponse.json({ error: "empId is required" }, { status: 400 });
  }

  const employee = await prisma.employee.findUnique({
    where: { empId },
    select: { empId: true, name: true, isActive: true },
  });
  if (!employee || !employee.isActive) {
    return NextResponse.json({ error: "Employee number not found" }, { status: 404 });
  }

  try {
    const record = await prisma.serverRoomAccess.create({
      data: {
        empId: employee.empId,
        name: employee.name,
        note: (body.note || "").trim() || null,
        addedById: (session.user as any).id || null,
      },
    });
    return NextResponse.json(record, { status: 201 });
  } catch (e: any) {
    if (e?.code === "P2002") {
      return NextResponse.json(
        { error: "This employee is already on the authorized list" },
        { status: 409 }
      );
    }
    console.error("[server-room] Failed to add authorized personnel:", e);
    return NextResponse.json({ error: "Failed to add" }, { status: 500 });
  }
}

/**
 * DELETE /api/server-room/authorized?id=<id>
 * Removes someone from the standing authorized list.
 */
export async function DELETE(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canManageServerRoom((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

  const { count } = await prisma.serverRoomAccess.deleteMany({ where: { id } });
  if (count === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
