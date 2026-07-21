import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  BRAND_COLOR_KEY,
  COMPANY_LOGO_KEY,
  TEMP_ID_CARD_MAX_KEY,
  VISITOR_ID_CARD_MAX_KEY,
  getCompanyLogo,
  getIdCardMax,
  getOrgSettings,
  hexToHslTriplet,
  setSetting,
} from "@/lib/app-settings";

function isAdmin(role: string | undefined) {
  return role === "ADMIN";
}

/** GET /api/settings/organization — current org settings (admin only). */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const settings = await getOrgSettings();
  return NextResponse.json({
    ...settings,
    visitorIdCardMax: await getIdCardMax("VISITOR"),
    tempIdCardMax: await getIdCardMax("EMPLOYEE"),
    companyLogo: await getCompanyLogo(),
  });
}

/**
 * PUT /api/settings/organization (admin only)
 * Body: {
 *   brandColor?: string        — "#rrggbb" or "" to reset to the default theme
 *   companyLogo?: string       — image data URL or "" to remove
 *   visitorIdCardMax?: number  — size of the physical Visitor ID card pool (1..N)
 *   tempIdCardMax?: number     — size of the physical Temp ID card pool (1..N)
 * }
 */
export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();

  if (body.brandColor !== undefined) {
    const color = String(body.brandColor).trim();
    if (color !== "" && !hexToHslTriplet(color)) {
      return NextResponse.json(
        { error: "Brand color must be a hex value like #f97316" },
        { status: 400 }
      );
    }
    await setSetting(BRAND_COLOR_KEY, color === "" ? "" : color.startsWith("#") ? color : `#${color}`);
  }

  if (body.companyLogo !== undefined) {
    const logo = String(body.companyLogo);
    if (logo !== "" && !/^data:image\/[a-z+.-]+;base64,/i.test(logo)) {
      return NextResponse.json({ error: "Logo must be an image (data URL)" }, { status: 400 });
    }
    if (logo.length > 500_000) {
      return NextResponse.json(
        { error: "Logo image is too large — please use a smaller image" },
        { status: 400 }
      );
    }
    await setSetting(COMPANY_LOGO_KEY, logo);
  }

  for (const [field, key] of [
    ["visitorIdCardMax", VISITOR_ID_CARD_MAX_KEY],
    ["tempIdCardMax", TEMP_ID_CARD_MAX_KEY],
  ] as const) {
    if (body[field] !== undefined) {
      const max = Number(body[field]);
      if (!Number.isInteger(max) || max < 1 || max > 500) {
        return NextResponse.json(
          { error: "ID card pool size must be a whole number between 1 and 500" },
          { status: 400 }
        );
      }
      await setSetting(key, String(max));
    }
  }

  const settings = await getOrgSettings();
  return NextResponse.json({
    ...settings,
    visitorIdCardMax: await getIdCardMax("VISITOR"),
    tempIdCardMax: await getIdCardMax("EMPLOYEE"),
    companyLogo: await getCompanyLogo(),
  });
}
