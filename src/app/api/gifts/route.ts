import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function isHR(role: string) {
  return role === "ADMIN" || role === "HR";
}

/** GET /api/gifts — list gifts with recipient/given counts (ADMIN/HR only). */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isHR((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [gifts, givenCounts] = await Promise.all([
    prisma.gift.findMany({
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { recipients: true } } },
    }),
    prisma.giftRecipient.groupBy({
      by: ["giftId"],
      where: { givenAt: { not: null } },
      _count: { _all: true },
    }),
  ]);

  const givenByGift = new Map(givenCounts.map((g) => [g.giftId, g._count._all]));

  return NextResponse.json(
    gifts.map((g) => ({
      id: g.id,
      name: g.name,
      occasion: g.occasion,
      createdAt: g.createdAt,
      total: g._count.recipients,
      given: givenByGift.get(g.id) ?? 0,
    }))
  );
}

/**
 * POST /api/gifts — create a gift (ADMIN/HR only). Body: { name, occasion? }
 * Snapshots every active employee from the directory as a recipient.
 */
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isHR((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const name = String(body.name || "").trim();
  const occasion = String(body.occasion || "").trim() || null;

  if (!name) {
    return NextResponse.json({ error: "Gift name is required" }, { status: 400 });
  }

  const [employees, otherPeople] = await Promise.all([
    prisma.employee.findMany({
      where: { isActive: true },
      select: { empId: true, name: true, department: true, designation: true },
      orderBy: { name: "asc" },
    }),
    prisma.otherPerson.findMany({
      where: { isActive: true },
      select: { name: true, role: true },
      orderBy: { name: "asc" },
    }),
  ]);

  if (employees.length === 0 && otherPeople.length === 0) {
    return NextResponse.json(
      { error: "No active employees or other people — import employees or add people first" },
      { status: 400 }
    );
  }

  const gift = await prisma.gift.create({
    data: {
      name,
      occasion,
      createdById: (session.user as any).id || null,
      recipients: {
        createMany: {
          data: [
            ...employees.map((e) => ({
              personType: "EMPLOYEE",
              empId: e.empId,
              name: e.name,
              department: e.department,
              designation: e.designation,
            })),
            ...otherPeople.map((p) => ({
              personType: "OTHER",
              empId: null,
              name: p.name,
              designation: p.role,
            })),
          ],
        },
      },
    },
    include: { _count: { select: { recipients: true } } },
  });

  return NextResponse.json(
    { id: gift.id, name: gift.name, total: gift._count.recipients },
    { status: 201 }
  );
}
