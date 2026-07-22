import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function canAccessVisitors(role: string) {
  return role === "ADMIN" || role === "HR" || role === "VISITOR";
}

/**
 * GET /api/employees/lookup?empId=<number>
 *
 * Verifies a single employee number for the forgot-card entry flow and
 * returns the matching directory record. Deliberately returns one exact
 * match only — the kiosk never sees the full employee list.
 */
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canAccessVisitors((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const empId = new URL(req.url).searchParams.get("empId")?.trim();
  if (!empId) {
    return NextResponse.json({ error: "empId is required" }, { status: 400 });
  }

  const employee = await prisma.employee.findUnique({
    where: { empId },
    select: { empId: true, name: true, designation: true, department: true, isActive: true },
  });
  if (!employee || !employee.isActive) {
    return NextResponse.json({ error: "Employee number not found" }, { status: 404 });
  }

  const { isActive, ...data } = employee;
  return NextResponse.json(data);
}
