import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { canUseServerRoomKiosk, getServerRoomStatus } from "@/lib/server-room";

/**
 * GET /api/server-room/status?empId=<number>
 *
 * Resolves one employee's server-room authorization state for the access
 * kiosk: directory record, standing access, approved/pending requests and
 * whether they are currently inside.
 */
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canUseServerRoomKiosk((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const empId = new URL(req.url).searchParams.get("empId")?.trim();
  if (!empId) {
    return NextResponse.json({ error: "empId is required" }, { status: 400 });
  }

  const status = await getServerRoomStatus(empId);
  if (!status) {
    return NextResponse.json({ error: "Employee number not found" }, { status: 404 });
  }

  return NextResponse.json(status);
}
