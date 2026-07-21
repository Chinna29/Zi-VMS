import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getCompanyLogo } from "@/lib/app-settings";

/**
 * GET /api/company-logo — serves the admin-uploaded logo as a real image
 * (used by the letterhead watermark on the visitor pages). 404 when no logo
 * is configured.
 */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const logo = await getCompanyLogo();
  const m = /^data:(image\/[a-z+.-]+);base64,(.+)$/i.exec(logo);
  if (!m) return new NextResponse(null, { status: 404 });

  return new NextResponse(Buffer.from(m[2], "base64"), {
    headers: {
      "Content-Type": m[1],
      "Cache-Control": "private, max-age=300",
    },
  });
}
