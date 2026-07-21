import { prisma } from "@/lib/prisma";
import { parseEmailList } from "@/lib/notifications";

/** AppSetting key holding the visitor overstay alert recipients. */
export const VISITOR_ALERT_EMAILS_KEY = "visitorAlertEmails";

/** Raw stored value (comma-separated string) of the visitor alert emails. */
export async function getVisitorAlertEmailsRaw(): Promise<string> {
  const setting = await prisma.appSetting.findUnique({
    where: { key: VISITOR_ALERT_EMAILS_KEY },
  });
  return setting?.value ?? "";
}

/** Parsed list of visitor overstay alert email addresses. */
export async function getVisitorAlertEmails(): Promise<string[]> {
  return parseEmailList(await getVisitorAlertEmailsRaw());
}

// ── Organization settings (admin-configurable) ──────────────────────────────

export const BRAND_COLOR_KEY = "brandColor";
export const VISITOR_ID_CARD_MAX_KEY = "visitorIdCardMax";
export const TEMP_ID_CARD_MAX_KEY = "tempIdCardMax";
export const COMPANY_LOGO_KEY = "companyLogo";

/** Company logo as a base64 data URL, or "" when not uploaded. */
export async function getCompanyLogo(): Promise<string> {
  const setting = await prisma.appSetting.findUnique({ where: { key: COMPANY_LOGO_KEY } });
  return setting?.value ?? "";
}

/** Physical ID card pools: 1..max per set. Defaults to 50 cards per set. */
export const ID_CARD_MAX_DEFAULT = 50;

export type IdCardType = "VISITOR" | "EMPLOYEE";

/** Max card number in the pool for the given entry type (Visitor ID / Temp ID). */
export async function getIdCardMax(type: IdCardType): Promise<number> {
  const key = type === "EMPLOYEE" ? TEMP_ID_CARD_MAX_KEY : VISITOR_ID_CARD_MAX_KEY;
  const setting = await prisma.appSetting.findUnique({ where: { key } });
  const n = Number(setting?.value);
  return Number.isInteger(n) && n > 0 ? n : ID_CARD_MAX_DEFAULT;
}

/**
 * Card numbers of the given set currently issued to someone still checked in.
 * A card returns to the pool automatically when its holder checks out.
 */
export async function getIdCardsInUse(type: IdCardType): Promise<Set<number>> {
  const rows = await prisma.visitor.findMany({
    where: { visitorType: type, outTime: null, idCardNo: { not: null } },
    select: { idCardNo: true },
  });
  return new Set(rows.map((r) => r.idCardNo as number));
}

/**
 * Picks a random available card number from the pool (1..max, minus cards in
 * use, minus `exclude` — the number the front desk couldn't find). Returns
 * null when every card is out.
 */
export async function pickAvailableIdCard(
  type: IdCardType,
  exclude?: number | null
): Promise<{ number: number | null; available: number; max: number }> {
  const max = await getIdCardMax(type);
  const inUse = await getIdCardsInUse(type);
  const pool: number[] = [];
  for (let n = 1; n <= max; n++) {
    if (!inUse.has(n) && n !== exclude) pool.push(n);
  }
  // If excluding leaves nothing but the excluded card is genuinely free,
  // fall back to it rather than claiming the pool is empty.
  if (pool.length === 0 && exclude && exclude >= 1 && exclude <= max && !inUse.has(exclude)) {
    pool.push(exclude);
  }
  const number = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
  return { number, available: pool.length, max };
}

export interface OrgSettings {
  /** Brand color as #rrggbb, or "" when not customized (default theme). */
  brandColor: string;
}

export async function getOrgSettings(): Promise<OrgSettings> {
  const setting = await prisma.appSetting.findUnique({ where: { key: BRAND_COLOR_KEY } });
  return { brandColor: setting?.value ?? "" };
}

export async function setSetting(key: string, value: string): Promise<void> {
  await prisma.appSetting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
}

/**
 * Converts #rrggbb to the "H S% L%" triplet used by the theme CSS variables.
 * Returns null for anything that is not a valid 6-digit hex color.
 */
export function hexToHslTriplet(hex: string): string | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const int = parseInt(m[1], 16);
  const r = ((int >> 16) & 255) / 255;
  const g = ((int >> 8) & 255) / 255;
  const b = (int & 255) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

/** Whether white or near-black text is readable on the given hex color. */
export function foregroundTripletFor(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "0 0% 98%";
  const int = parseInt(m[1], 16);
  const r = (int >> 16) & 255;
  const g = (int >> 8) & 255;
  const b = int & 255;
  // Perceived luminance (ITU-R BT.709).
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luminance > 0.6 ? "240 10% 3.9%" : "0 0% 98%";
}
