import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canUseServerRoomKiosk } from "@/lib/server-room";

/**
 * PATCH /api/server-room/entries/[id]   { action: "checkout" }
 * Stamps the exit time on an open entry.
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canUseServerRoomKiosk((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  if (body.action !== "checkout") {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  const { count } = await prisma.serverRoomEntry.updateMany({
    where: { id: params.id, outTime: null },
    data: { outTime: new Date() },
  });
  if (count === 0) {
    return NextResponse.json(
      { error: "Entry not found or already checked out" },
      { status: 409 }
    );
  }

  const entry = await prisma.serverRoomEntry.findUnique({ where: { id: params.id } });
  return NextResponse.json(entry);
}
