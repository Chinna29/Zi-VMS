"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Bell, CheckCheck, Inbox } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface NotificationItem {
  id: string;
  subject: string | null;
  preview: string;
  unread: boolean;
  createdAt: string;
  senderName: string;
}

const POLL_INTERVAL_MS = 30_000;

export function NotificationBell() {
  const router = useRouter();
  const pathname = usePathname();
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications");
      if (!res.ok) return;
      const data = await res.json();
      setUnreadCount(data.unreadCount);
      setNotifications(data.notifications);
    } catch {
      // Background poll - ignore network hiccups
    }
  }, []);

  // Initial load + poll, and refresh on navigation (e.g. after reading a
  // message in the Messages page).
  useEffect(() => {
    load();
  }, [load, pathname]);

  useEffect(() => {
    const timer = setInterval(load, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [load]);

  async function openNotification(n: NotificationItem) {
    setOpen(false);
    if (n.unread) {
      // Optimistic: clear locally, then persist
      setUnreadCount((c) => Math.max(0, c - 1));
      setNotifications((list) =>
        list.map((item) =>
          item.id === n.id ? { ...item, unread: false } : item
        )
      );
      fetch(`/api/messages/${n.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "READ" }),
      }).catch(() => {});
    }
    router.push("/messages");
  }

  async function markAllRead() {
    setUnreadCount(0);
    setNotifications((list) =>
      list.map((item) => ({ ...item, unread: false }))
    );
    try {
      await fetch("/api/notifications", { method: "PATCH" });
    } catch {
      // Re-sync on next poll
    }
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="size-5 text-muted-foreground" />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold leading-none text-white">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
          <span className="sr-only">Notifications</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-4 py-2.5">
          <p className="text-sm font-semibold">Notifications</p>
          {unreadCount > 0 && (
            <button
              onClick={markAllRead}
              className="flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-primary"
            >
              <CheckCheck className="size-3.5" />
              Mark all read
            </button>
          )}
        </div>

        <div className="max-h-[360px] overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="px-4 py-10 text-center text-muted-foreground">
              <Inbox className="mx-auto mb-2 size-7 text-muted-foreground/40" />
              <p className="text-sm">No notifications yet</p>
            </div>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                onClick={() => openNotification(n)}
                className={`flex w-full flex-col gap-0.5 border-b px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-muted/50 ${
                  n.unread ? "bg-cyan-50/60" : ""
                }`}
              >
                <span className="flex w-full items-start justify-between gap-2">
                  <span
                    className={`text-sm leading-snug ${
                      n.unread ? "font-semibold" : "font-medium"
                    }`}
                  >
                    {n.subject || "(no subject)"}
                  </span>
                  {n.unread && (
                    <span className="mt-1 size-2 shrink-0 rounded-full bg-cyan-500" />
                  )}
                </span>
                <span className="line-clamp-2 text-xs text-muted-foreground">
                  {n.preview}
                </span>
                <span className="text-[11px] text-muted-foreground/70">
                  {n.senderName} ·{" "}
                  {formatDistanceToNow(new Date(n.createdAt), {
                    addSuffix: true,
                  })}
                </span>
              </button>
            ))
          )}
        </div>

        <div className="border-t px-4 py-2">
          <button
            onClick={() => {
              setOpen(false);
              router.push("/messages");
            }}
            className="w-full text-center text-xs font-medium text-primary hover:underline"
          >
            View all messages
          </button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
