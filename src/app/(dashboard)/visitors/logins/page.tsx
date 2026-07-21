import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { VisitorLoginsManager } from "./visitor-logins-manager";

export const dynamic = "force-dynamic";

export default async function VisitorLoginsPage() {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;
  const isHR = role === "ADMIN" || role === "HR";

  if (!isHR) {
    return (
      <div className="p-6 text-center text-muted-foreground">
        You do not have access to visitor login management.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link href="/visitors">
        <Button variant="ghost" size="sm">
          <ArrowLeft className="mr-1.5 size-4" /> Back to Visitor Management
        </Button>
      </Link>

      <div>
        <h1 className="text-2xl font-bold tracking-tight">Visitor Logins</h1>
        <p className="text-sm text-muted-foreground">
          Create login accounts for visitors / front-desk users. These accounts can access
          only the visitor log — every other module stays hidden.
        </p>
      </div>

      <VisitorLoginsManager />
    </div>
  );
}
