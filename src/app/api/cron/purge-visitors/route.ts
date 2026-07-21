import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { todayKey } from "@/lib/visitor-helpers";

/** Retention window promised in the UI: 90 days. */
const RETENTION_DAYS = 90;

/**
 * GET /api/cron/purge-visitors
 *
 * Deletes visitor-register entries older than 90 days (IST calendar days),
 * fulfilling the retention promise shown throughout the UI. Callable by the
 * Vercel cron (Authorization: Bearer CRON_SECRET) or by a signed-in ADMIN.
 */
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const isCron =
    !!cronSecret && req.headers.get("authorization") === `Bearer ${cronSecret}`;

  if (!isCron) {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any).role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const cutoff = new Date(todayKey());
  cutoff.setUTCDate(cutoff.getUTCDate() - RETENTION_DAYS);

  const result = await prisma.visitor.deleteMany({
    where: { visitDate: { lt: cutoff } },
  });

  if (result.count > 0) {
    console.log(`[purge-visitors] Deleted ${result.count} entries older than ${RETENTION_DAYS} days`);
  }

  return NextResponse.json({
    message: `Purged ${result.count} entries older than ${RETENTION_DAYS} days`,
    deleted: result.count,
    cutoff: cutoff.toISOString().slice(0, 10),
  });
}
