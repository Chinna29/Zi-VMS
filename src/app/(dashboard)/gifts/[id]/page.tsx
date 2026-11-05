import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { GiftDetailManager } from "./gift-detail-manager";
import { CompanyWatermark } from "@/components/visitors/company-watermark";

export const dynamic = "force-dynamic";

export default async function GiftDetailPage({
  params,
}: {
  params: { id: string };
}) {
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

  const gift = await prisma.gift.findUnique({
    where: { id: params.id },
    select: { id: true, name: true, occasion: true, createdAt: true },
  });

  if (!gift) {
    return (
      <div className="space-y-4 p-6 text-center text-muted-foreground">
        <p>Gift not found — it may have been deleted.</p>
        <Link href="/gifts">
          <Button variant="outline">
            <ArrowLeft className="mr-1.5 size-4" /> Back to Gifts
          </Button>
        </Link>
      </div>
    );
  }

  const createdOn = gift.createdAt.toLocaleDateString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
  });

  return (
    <div className="space-y-6">
      <CompanyWatermark />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{gift.name}</h1>
          <p className="text-sm text-muted-foreground">
            {gift.occasion ? `${gift.occasion} · ` : ""}Created {createdOn}. Mark
            each employee as given when they collect the gift.
          </p>
        </div>
        <Link href="/gifts">
          <Button variant="outline">
            <ArrowLeft className="mr-1.5 size-4" /> All Gifts
          </Button>
        </Link>
      </div>

      <GiftDetailManager giftId={gift.id} />
    </div>
  );
}
