import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseEmailList } from "@/lib/notifications";
import { VISITOR_ALERT_EMAILS_KEY, getVisitorAlertEmailsRaw } from "@/lib/app-settings";

function isAdmin(role: string | undefined) {
  return role === "ADMIN";
}

/** GET /api/settings/visitor-alerts — current alert email list (admin only). */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({ emails: await getVisitorAlertEmailsRaw() });
}

/**
 * PUT /api/settings/visitor-alerts — save the alert email list (admin only).
 * Body: { emails: string } — comma/semicolon/newline separated. An empty
 * string disables the email alert (in-app notifications still go out).
 */
export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const raw = typeof body.emails === "string" ? body.emails : "";
  const emails = parseEmailList(raw);

  const invalid = emails.filter((e) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
  if (invalid.length > 0) {
    return NextResponse.json(
      { error: `Invalid email address: ${invalid.join(", ")}` },
      { status: 400 }
    );
  }

  const value = emails.join(", ");
  await prisma.appSetting.upsert({
    where: { key: VISITOR_ALERT_EMAILS_KEY },
    update: { value },
    create: { key: VISITOR_ALERT_EMAILS_KEY, value },
  });

  return NextResponse.json({ emails: value });
}
