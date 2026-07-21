/**
 * Helpers for the digital visitor logbook.
 *
 * The visitor "day" is anchored to a configurable timezone (default Asia/Kolkata)
 * so the daily serial number resets at local midnight rather than UTC midnight.
 * Every visitor row stores `visitDate` as a date-only value (UTC midnight of the
 * local calendar day), which lets us filter by day/week/month using plain date
 * comparisons with no instant/timezone math.
 */

export const APP_TIMEZONE = process.env.APP_TIMEZONE || "Asia/Kolkata";

/**
 * Masks a phone number down to its last 4 digits (kiosk / VISITOR-role
 * sessions only see e.g. "••••••3210"; Admin/HR see the full number).
 */
export function maskPhone(phone: string | null): string | null {
  if (!phone) return phone;
  const digits = phone.replace(/\D/g, "");
  const last4 = digits.slice(-4);
  return last4 ? `••••••${last4}` : "••••";
}

/** How long a kiosk (VISITOR-role) session may open an entry's details. */
export const KIOSK_VIEW_WINDOW_MS = 2 * 60 * 1000;

export type VisitorPeriod = "today" | "week" | "month" | "custom" | "all";

/** Returns YYYY-MM-DD for an instant, evaluated in the app timezone. */
export function ymdInTimezone(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Converts a YYYY-MM-DD string into a UTC-midnight Date for the visitDate column. */
export function dayKeyFromYmd(ymd: string): Date {
  return new Date(`${ymd}T00:00:00.000Z`);
}

/** The date-only key (UTC midnight) for the current local calendar day. */
export function todayKey(now: Date = new Date()): Date {
  return dayKeyFromYmd(ymdInTimezone(now));
}

/**
 * Builds a Prisma `visitDate` range filter for the requested period.
 * Returns an empty object for "all" (no date filtering).
 */
export function getVisitDateRange(
  period: VisitorPeriod,
  from?: string,
  to?: string
): { gte?: Date; lte?: Date } {
  const todayYmd = ymdInTimezone();
  const today = dayKeyFromYmd(todayYmd);

  switch (period) {
    case "today":
      return { gte: today, lte: today };

    case "week": {
      // Start of the current week (Monday) through today.
      const dow = today.getUTCDay(); // 0 = Sunday .. 6 = Saturday
      const diffToMonday = (dow + 6) % 7;
      const monday = new Date(today);
      monday.setUTCDate(today.getUTCDate() - diffToMonday);
      return { gte: monday, lte: today };
    }

    case "month": {
      const monthStart = dayKeyFromYmd(`${todayYmd.slice(0, 8)}01`);
      return { gte: monthStart, lte: today };
    }

    case "custom": {
      const range: { gte?: Date; lte?: Date } = {};
      if (from) range.gte = dayKeyFromYmd(from);
      if (to) range.lte = dayKeyFromYmd(to);
      return range;
    }

    case "all":
    default:
      return {};
  }
}
