import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function isHR(role: string) {
  return role === "ADMIN" || role === "HR";
}

/**
 * POST /api/gifts/[id]/recipients — add people from the Other People list to an
 * existing gift. Body: { otherPersonIds: string[] }  (ADMIN/HR only)
 * People whose name is already on the gift are skipped.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isHR((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const ids: string[] = Array.isArray(body.otherPersonIds)
    ? body.otherPersonIds.filter((x: unknown) => typeof x === "string")
    : [];
  if (ids.length === 0) {
    return NextResponse.json({ error: "otherPersonIds is required" }, { status: 400 });
  }

  const gift = await prisma.gift.findUnique({
    where: { id: params.id },
    include: { recipients: { select: { name: true, personType: true } } },
  });
  if (!gift) return NextResponse.json({ error: "Gift not found" }, { status: 404 });

  const people = await prisma.otherPerson.findMany({ where: { id: { in: ids } } });
  const onGift = new Set(
    gift.recipients
      .filter((r) => r.personType === "OTHER")
      .map((r) => r.name.trim().toLowerCase())
  );
  const toAdd = people.filter((p) => !onGift.has(p.name.trim().toLowerCase()));

  if (toAdd.length > 0) {
    await prisma.giftRecipient.createMany({
      data: toAdd.map((p) => ({
        giftId: params.id,
        personType: "OTHER",
        empId: null,
        name: p.name,
        designation: p.role,
      })),
    });
  }

  return NextResponse.json({ added: toAdd.length, skipped: people.length - toAdd.length });
}

/**
 * PATCH /api/gifts/[id]/recipients — mark a recipient's gift as given / not given.
 * Body: { recipientId, given: boolean }  (ADMIN/HR only)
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
  const recipientId = String(body.recipientId || "");
  const given = Boolean(body.given);

  if (!recipientId) {
    return NextResponse.json({ error: "recipientId is required" }, { status: 400 });
  }

  // giftId in the WHERE clause so a recipient can only be updated via its own gift.
  const { count } = await prisma.giftRecipient.updateMany({
    where: { id: recipientId, giftId: params.id },
    data: given
      ? {
          givenAt: new Date(),
          givenByName:
            (session.user as any).name || (session.user as any).email || null,
        }
      : { givenAt: null, givenByName: null },
  });

  if (count === 0) {
    return NextResponse.json({ error: "Recipient not found" }, { status: 404 });
  }

  const recipient = await prisma.giftRecipient.findUnique({
    where: { id: recipientId },
    select: {
      id: true, personType: true, empId: true, name: true, department: true,
      designation: true, givenAt: true, givenByName: true,
    },
  });
  return NextResponse.json(recipient);
}
