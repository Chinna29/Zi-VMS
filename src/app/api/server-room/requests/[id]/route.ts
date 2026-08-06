import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManageServerRoom } from "@/lib/server-room";

/**
 * PATCH /api/server-room/requests/[id]   { action: "approve" | "reject", note? }
 *
 * IT Support / Admin decision on a pending request. Approval authorizes
 * exactly one entry at the access kiosk.
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canManageServerRoom((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const action = body.action;
  if (action !== "approve" && action !== "reject") {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }
  const note = (body.note || "").trim() || null;

  // Guard the status in the WHERE clause so two simultaneous decisions can
  // never both land on the same request.
  const { count } = await prisma.serverRoomRequest.updateMany({
    where: { id: params.id, status: "PENDING" },
    data: {
      status: action === "approve" ? "APPROVED" : "REJECTED",
      decidedById: (session.user as any).id || null,
      decidedAt: new Date(),
      decisionNote: note,
    },
  });

  if (count === 0) {
    return NextResponse.json(
      { error: "Request not found or already decided" },
      { status: 409 }
    );
  }

  const request = await prisma.serverRoomRequest.findUnique({
    where: { id: params.id },
    include: { decidedBy: { select: { name: true, email: true } } },
  });
  return NextResponse.json(request);
}
