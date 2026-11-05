import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { GiftsManager } from "./gifts-manager";
import { OtherPeopleManager } from "./other-people-manager";
import { CompanyWatermark } from "@/components/visitors/company-watermark";

export const dynamic = "force-dynamic";

export default async function GiftsPage() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  const isHR = role === "ADMIN" || role === "HR";

  // Defensive guard — middleware already restricts this route to ADMIN/HR.
  if (!isHR) {
    return (
      <div className="p-6 text-center text-muted-foreground">
        You do not have access to gift management.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <CompanyWatermark />
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Gifts</h1>
        <p className="text-sm text-muted-foreground">
          Create a gift for an occasion (e.g. Diwali 2026), then track which
          employees have received it. Records stay until you delete the gift.
        </p>
      </div>

      <GiftsManager />

      <OtherPeopleManager />
    </div>
  );
}
