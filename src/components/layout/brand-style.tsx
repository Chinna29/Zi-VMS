import { unstable_noStore as noStore } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  BRAND_COLOR_KEY,
  foregroundTripletFor,
  hexToHslTriplet,
} from "@/lib/app-settings";

/**
 * Injects the admin-configured brand color as theme CSS variables so the
 * whole app (buttons, active states, links, focus rings) follows it.
 * Renders nothing when no color is configured — the default theme applies.
 * Fail-safe: a DB error just falls back to the default theme.
 */
export async function BrandStyle() {
  noStore(); // read fresh per request so a saved color applies immediately

  let color = "";
  try {
    const setting = await prisma.appSetting.findUnique({
      where: { key: BRAND_COLOR_KEY },
    });
    color = setting?.value ?? "";
  } catch {
    return null;
  }

  const primary = hexToHslTriplet(color);
  if (!primary) return null;

  const css = `:root{--primary:${primary};--ring:${primary};--primary-foreground:${foregroundTripletFor(color)};}`;
  return <style dangerouslySetInnerHTML={{ __html: css }} />;
}
