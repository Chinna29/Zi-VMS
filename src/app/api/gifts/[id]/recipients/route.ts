import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function isHR(role: string) {
  return role === "ADMIN" || role === "HR";
}

const RECIPIENT_SELECT = {
  id: true, personType: true, empId: true, name: true, department: true,
  designation: true, givenAt: true, givenByName: true, noShowAt: true,
} as const;

/**
 * POST /api/gifts/[id]/recipients — add a person outside the employee
 * directory (watchman, maid, …) to this gift only.
 * Body: { name, role? }  (ADMIN/HR only)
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
  const name = String(body.name || "").trim();
  const role = String(body.role || "").trim() || null;

  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  const gift = await prisma.gift.findUnique({
    where: { id: params.id },
    include: { recipients: { select: { name: true } } },
  });
  if (!gift) return NextResponse.json({ error: "Gift not found" }, { status: 404 });

  const exists = gift.recipients.some(
    (r) => r.name.trim().toLowerCase() === name.toLowerCase()
  );
  if (exists) {
    return NextResponse.json(
      { error: `"${name}" is already on this gift` },
      { status: 409 }
    );
  }

  const recipient = await prisma.giftRecipient.create({
    data: {
      giftId: params.id,
      personType: "OTHER",
      empId: null,
      name,
      designation: role,
    },
    select: RECIPIENT_SELECT,
  });
  return NextResponse.json(recipient, { status: 201 });
}

/**
 * PATCH /api/gifts/[id]/recipients — set a recipient's status.
 * Body: { recipientId, status: "given" | "no_show" | "pending" }  (ADMIN/HR only)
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
  const status = String(body.status || "");

  if (!recipientId) {
    return NextResponse.json({ error: "recipientId is required" }, { status: 400 });
  }
  if (!["given", "no_show", "pending"].includes(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const markerName =
    (session.user as any).name || (session.user as any).email || null;
  const data =
    status === "given"
      ? { givenAt: new Date(), givenByName: markerName, noShowAt: null }
      : status === "no_show"
        ? { givenAt: null, givenByName: null, noShowAt: new Date() }
        : { givenAt: null, givenByName: null, noShowAt: null };

  // giftId in the WHERE clause so a recipient can only be updated via its own gift.
  const { count } = await prisma.giftRecipient.updateMany({
    where: { id: recipientId, giftId: params.id },
    data,
  });

  if (count === 0) {
    return NextResponse.json({ error: "Recipient not found" }, { status: 404 });
  }

  const recipient = await prisma.giftRecipient.findUnique({
    where: { id: recipientId },
    select: RECIPIENT_SELECT,
  });
  return NextResponse.json(recipient);
}
