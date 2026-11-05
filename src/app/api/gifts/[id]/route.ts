import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function isHR(role: string) {
  return role === "ADMIN" || role === "HR";
}

/** GET /api/gifts/[id] — gift with its full recipient list (ADMIN/HR only). */
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isHR((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const gift = await prisma.gift.findUnique({
    where: { id: params.id },
    include: {
      recipients: {
        orderBy: { name: "asc" },
        select: {
          id: true, personType: true, empId: true, name: true, department: true,
          designation: true, givenAt: true, givenByName: true, noShowAt: true,
        },
      },
    },
  });

  if (!gift) return NextResponse.json({ error: "Gift not found" }, { status: 404 });
  return NextResponse.json(gift);
}

/** DELETE /api/gifts/[id] — delete a gift and its history (ADMIN/HR only). */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isHR((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Recipients cascade-delete with the gift.
  const { count } = await prisma.gift.deleteMany({ where: { id: params.id } });
  if (count === 0) {
    return NextResponse.json({ error: "Gift not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
