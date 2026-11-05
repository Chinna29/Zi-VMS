import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function isHR(role: string) {
  return role === "ADMIN" || role === "HR";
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
      id: true, empId: true, name: true, department: true,
      designation: true, givenAt: true, givenByName: true,
    },
  });
  return NextResponse.json(recipient);
}
