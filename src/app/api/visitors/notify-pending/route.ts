import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sendNotification } from "@/lib/notifications";
import { getVisitorAlertEmails } from "@/lib/app-settings";
import { todayKey, ymdInTimezone, APP_TIMEZONE } from "@/lib/visitor-helpers";

function fmtInTime(value: Date): string {
  return value.toLocaleString("en-IN", {
    timeZone: APP_TIMEZONE,
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/**
 * GET /api/visitors/notify-pending
 *
 * Finds visitor-log entries that never checked out by end of day and sends a
 * single summary alert: an email to the admin-configured address list and an
 * in-app notification to every active ADMIN/HR user. Each entry is alerted at
 * most once (overstayAlertAt).
 *
 * Eligible entries: outTime null AND visitDate is a past day (IST). The office
 * runs 10am–10pm IST, so anyone still "in" after local midnight is a problem;
 * the cron fires at 4:00 AM IST and picks up the previous day's stragglers.
 *
 * Callable by the Vercel cron (Authorization: Bearer CRON_SECRET) or by any
 * signed-in session (fired once per session from the dashboard, like the
 * anniversary/maternity checks).
 */
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const isCron =
    !!cronSecret && req.headers.get("authorization") === `Bearer ${cronSecret}`;

  if (!isCron) {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const today = todayKey();

  const pending = await prisma.visitor.findMany({
    where: {
      outTime: null,
      overstayAlertAt: null,
      visitDate: { lt: today },
    },
    orderBy: [{ visitDate: "asc" }, { serialNo: "asc" }],
  });

  if (pending.length === 0) {
    return NextResponse.json({ message: "No pending checkouts", alerted: 0 });
  }

  // System sender + in-app recipients: all active ADMIN/HR users.
  const hrAdmins = await prisma.user.findMany({
    where: { role: { in: ["ADMIN", "HR"] }, isActive: true },
    select: { id: true },
  });
  if (hrAdmins.length === 0) {
    return NextResponse.json({ message: "No HR/Admin users to notify", alerted: 0 });
  }
  const senderId = hrAdmins[0].id;

  const alertEmails = await getVisitorAlertEmails();

  const lines = pending.map((v) => {
    const kind = v.visitorType === "EMPLOYEE" ? "Employee (temp card)" : "Visitor";
    const extras = [
      v.phone ? `Phone: ${v.phone}` : null,
      v.whomToMeet ? `Meeting: ${v.whomToMeet}` : null,
      `In: ${fmtInTime(v.inTime)}`,
    ]
      .filter(Boolean)
      .join(" | ");
    return `#${v.serialNo} (${ymdInTimezone(v.visitDate)}) ${kind}: ${v.name} — ${extras}`;
  });

  const subject = `Visitor checkout pending — ${pending.length} not checked out (${ymdInTimezone()})`;
  const body =
    `The following visitor-log entries were not checked out by end of day:\n\n` +
    lines.join("\n") +
    `\n\nPlease verify they have left the premises and mark them out in the Visitor Management System.`;

  // In-app messages to HR/Admins (no direct email to them — the email goes to
  // the admin-configured alert address list), plus the configured emails.
  const result = await sendNotification({
    senderId,
    recipients: hrAdmins.map((u) => ({ userId: u.id })),
    subject,
    body,
    extraEmails: alertEmails,
  });

  await prisma.visitor.updateMany({
    where: { id: { in: pending.map((v) => v.id) } },
    data: { overstayAlertAt: new Date() },
  });

  return NextResponse.json({
    message: `Alerted ${pending.length} pending checkout(s)`,
    alerted: pending.length,
    emailsSent: result.emailsSent,
    messagesCreated: result.messagesCreated,
    emailConfigured: alertEmails.length > 0,
  });
}
