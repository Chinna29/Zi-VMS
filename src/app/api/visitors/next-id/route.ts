import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { pickAvailableIdCard, type IdCardType } from "@/lib/app-settings";

function canAccessVisitors(role: string) {
  return role === "ADMIN" || role === "HR" || role === "VISITOR";
}

/**
 * GET /api/visitors/next-id?type=VISITOR|EMPLOYEE&exclude=<n>
 *
 * Suggests a random available physical ID card number (Visitor ID set for
 * visitors, Temp ID set for employees). `exclude` skips a number whose
 * physical card is missing at the desk. Assignment is finalized at check-in;
 * the number stays out of the pool until the holder checks out.
 */
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canAccessVisitors((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const sp = new URL(req.url).searchParams;
  const type: IdCardType = sp.get("type") === "EMPLOYEE" ? "EMPLOYEE" : "VISITOR";
  const excludeRaw = Number(sp.get("exclude"));
  const exclude = Number.isInteger(excludeRaw) && excludeRaw > 0 ? excludeRaw : null;

  const { number, available, max } = await pickAvailableIdCard(type, exclude);
  if (number === null) {
    return NextResponse.json(
      { error: `All ${type === "EMPLOYEE" ? "Temp" : "Visitor"} ID cards (1–${max}) are currently issued`, number: null, available: 0, max },
      { status: 409 }
    );
  }
  return NextResponse.json({ number, available, max });
}
