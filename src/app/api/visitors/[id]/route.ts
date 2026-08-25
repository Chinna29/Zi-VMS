import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function canAccessVisitors(role: string) {
  return role === "ADMIN" || role === "HR" || role === "VISITOR";
}

/** Deleting register entries is an admin-desk action — never the kiosk. */
function canDeleteVisitors(role: string) {
  return role === "ADMIN" || role === "HR";
}

/**
 * PATCH /api/visitors/[id]
 * Primary use: check a visitor out by stamping outTime. Can also update editable
 * fields. Pass `{ action: "checkout" }` to set outTime to now.
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canAccessVisitors((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const existing = await prisma.visitor.findUnique({ where: { id: params.id } });
  if (!existing) return NextResponse.json({ error: "Visitor not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const data: any = {};

  if (body.action === "checkout") {
    if (existing.outTime) {
      return NextResponse.json({ error: "Visitor already checked out" }, { status: 409 });
    }
    data.outTime = new Date();
  } else {
    // Field edits (optional).
    for (const field of ["name", "phone", "email", "address", "purpose"] as const) {
      if (typeof body[field] === "string") data[field] = body[field].trim() || null;
    }
    if (body.outTime === null) data.outTime = null;
    else if (body.outTime) data.outTime = new Date(body.outTime);
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  }

  const updated = await prisma.visitor.update({ where: { id: params.id }, data });
  return NextResponse.json(updated);
}

/**
 * DELETE /api/visitors/[id]
 * Removes a register entry outright (ADMIN/HR only) — for duplicate check-ins
 * logged by mistake. Any ID card held by the entry returns to the pool, since
 * the pool is derived from live entries. Serial numbers are not resequenced:
 * deleting the newest entry frees its number for the next check-in, while
 * deleting an older one leaves a gap in that day's sequence.
 */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canDeleteVisitors((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const existing = await prisma.visitor.findUnique({ where: { id: params.id } });
  if (!existing) return NextResponse.json({ error: "Visitor not found" }, { status: 404 });

  await prisma.visitor.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
