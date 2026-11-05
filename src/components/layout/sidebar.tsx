"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import {
  LayoutDashboard,
  Clock,
  UserCheck,
  Calendar,
  Users,
  Building2,
  Package,
  IndianRupee,
  UserPlus,
  FileText,
  Star,
  Mail,
  ClipboardList,
  LifeBuoy,
  Award,
  ClipboardCheck,
  Settings,
  DoorOpen,
  Server,
  Gift,
  LogOut,
} from "lucide-react";
import { NAV_ITEMS } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Clock,
  UserCheck,
  Calendar,
  Users,
  Building2,
  Package,
  IndianRupee,
  UserPlus,
  FileText,
  Star,
  Mail,
  ClipboardList,
  LifeBuoy,
  Award,
  ClipboardCheck,
  Settings,
  DoorOpen,
  Server,
  Gift,
};

export function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const userRole = session?.user?.role ?? "EMPLOYEE";
  const designation = (session?.user as any)?.designation;

  const filteredItems = NAV_ITEMS.filter((item) => {
    if (!item.roles.includes(userRole)) return false;
    return true;
  });

  // Highlight only the most specific matching nav item (e.g. "/server-room/access"
  // must not also light up "/server-room").
  const activeHref = filteredItems
    .filter((i) => pathname === i.href || pathname.startsWith(i.href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <div className="flex h-full w-[260px] flex-col bg-[#0f172a] text-white">
      <div className="flex h-16 items-center px-6">
        <Link href="/dashboard" className="flex items-center gap-2">
          <span className="bg-gradient-to-r from-cyan-400 to-violet-400 bg-clip-text text-2xl font-bold text-transparent">
            ZI HR
          </span>
        </Link>
      </div>

      <Separator className="bg-slate-700/50" />

      <ScrollArea className="flex-1 px-3 py-4">
        <nav className="flex flex-col gap-1">
          {filteredItems.map((item) => {
            const Icon = iconMap[item.icon];
            const isActive = item.href === activeHref;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? "border-l-[3px] border-cyan-400 bg-slate-800/80 text-white"
                    : "border-l-[3px] border-transparent text-slate-400 hover:bg-slate-800/50 hover:text-white"
                }`}
              >
                {Icon && (
                  <Icon
                    className={`size-5 transition-colors duration-200 ${
                      isActive
                        ? "text-cyan-400"
                        : "text-slate-500 group-hover:text-slate-300"
                    }`}
                  />
                )}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </ScrollArea>

      <Separator className="bg-slate-700/50" />

      <div className="p-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-full bg-gradient-to-br from-cyan-500 to-violet-500 text-sm font-semibold text-white">
            {session?.user?.name
              ? session.user.name
                  .split(" ")
                  .map((n) => n[0])
                  .join("")
                  .toUpperCase()
                  .slice(0, 2)
              : "U"}
          </div>
          <div className="flex flex-1 flex-col overflow-hidden">
            <span className="truncate text-sm font-medium text-white">
              {session?.user?.name ?? "User"}
            </span>
            <Badge
              variant="secondary"
              className="mt-0.5 w-fit bg-slate-700 text-[10px] text-slate-300"
            >
              {userRole}
            </Badge>
          </div>
        </div>
        <Button
          variant="ghost"
          className="mt-3 w-full justify-start gap-2 text-slate-400 hover:bg-slate-800 hover:text-white"
          onClick={() => signOut({ callbackUrl: "/login" })}
        >
          <LogOut className="size-4" />
          <span>Sign Out</span>
        </Button>
      </div>
    </div>
  );
}
