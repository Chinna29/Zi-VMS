import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Label } from "@/components/ui/label";
import { User, Mail, Shield, Calendar } from "lucide-react";
import { redirect } from "next/navigation";
import { VisitorAlertSettings } from "@/components/settings/visitor-alert-settings";
import { OrganizationSettings } from "@/components/settings/organization-settings";
import { ChangePasswordCard } from "@/components/settings/change-password";

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Administrator",
  HR: "Human Resources",
  VISITOR: "Front Desk (Kiosk)",
};

const ROLE_COLORS: Record<string, string> = {
  ADMIN: "bg-red-100 text-red-700",
  HR: "bg-purple-100 text-purple-700",
  VISITOR: "bg-blue-100 text-blue-700",
};

export default async function SettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const userId = (session.user as any).id;
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) redirect("/login");

  const displayName = user.name || user.email;
  const initials = displayName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Account information and Visitor Management System configuration
        </p>
      </div>

      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <User className="size-4" />
            Account Information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center gap-4">
            <Avatar className="size-16">
              <AvatarFallback className="bg-primary/10 text-lg font-semibold text-primary">
                {initials.toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="text-lg font-semibold">{displayName}</p>
              <Badge className={`${ROLE_COLORS[user.role] || "bg-gray-100 text-gray-700"} text-xs`}>
                <Shield className="mr-0.5 size-2.5" />
                {ROLE_LABELS[user.role] || user.role}
              </Badge>
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-1">
              <Label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Mail className="size-3" /> Email Address
              </Label>
              <p className="text-sm font-medium">{user.email}</p>
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Calendar className="size-3" /> Account Created
              </Label>
              <p className="text-sm font-medium">
                {new Date(user.createdAt).toLocaleDateString("en-IN", {
                  month: "long", day: "numeric", year: "numeric", timeZone: "Asia/Kolkata",
                })}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Admin-only VMS configuration */}
      {user.role === "ADMIN" && (
        <>
          <OrganizationSettings />
          <VisitorAlertSettings />
        </>
      )}

      {/* Self-service password change (kiosk accounts excluded) */}
      {user.role !== "VISITOR" && <ChangePasswordCard />}
    </div>
  );
}
