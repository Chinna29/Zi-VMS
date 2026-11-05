import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function isHR(role: string) {
  return role === "ADMIN" || role === "HR";
}

/**
 * PATCH /api/other-people/[id] — update a person (ADMIN/HR only).
 * Body: { active? } and/or { name?, role? }. Existing gift snapshots are untouched.
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isHR((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const data: { isActive?: boolean; name?: string; role?: string | null } = {};
  if (typeof body.active === "boolean") data.isActive = body.active;
  if (typeof body.name === "string" && body.name.trim()) data.name = body.name.trim();
  if (typeof body.role === "string") data.role = body.role.trim() || null;

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  }

  const person = await prisma.otherPerson
    .update({ where: { id: params.id }, data })
    .catch(() => null);
  if (!person) return NextResponse.json({ error: "Person not found" }, { status: 404 });
  return NextResponse.json(person);
}

/** DELETE /api/other-people/[id] — remove from the list (ADMIN/HR only). */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isHR((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Gift snapshots are independent rows, so past gifts keep their records.
  const { count } = await prisma.otherPerson.deleteMany({ where: { id: params.id } });
  if (count === 0) {
    return NextResponse.json({ error: "Person not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
