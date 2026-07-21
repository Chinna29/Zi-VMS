import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Plus, Inbox, Mail, MailOpen } from "lucide-react";
import { redirect } from "next/navigation";

function timeAgo(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: diffDays > 365 ? "numeric" : undefined,
  });
}

export default async function MessagesPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const userId = (session.user as any).id;

  // Fetch received messages (top-level only, not replies)
  const messages = await prisma.message.findMany({
    where: {
      receiverId: userId,
      parentId: null,
    },
    include: {
      sender: { select: { name: true, email: true } },
      replies: {
        select: { id: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const unreadCount = messages.filter((m) => m.status === "SENT").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Messages</h1>
          <p className="text-sm text-muted-foreground">
            {messages.length} message{messages.length !== 1 ? "s" : ""}
            {unreadCount > 0 && (
              <span className="ml-1 font-medium text-blue-600">
                ({unreadCount} unread)
              </span>
            )}
          </p>
        </div>
        <Link href="/messages/compose">
          <Button>
            <Plus className="mr-1.5 size-4" />
            Compose
          </Button>
        </Link>
      </div>

      <Separator />

      {/* Message List */}
      {messages.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-16 text-center">
          <Inbox className="mb-3 size-10 text-muted-foreground/50" />
          <p className="text-sm font-medium text-muted-foreground">
            No messages yet
          </p>
          <p className="text-xs text-muted-foreground/70">
            Your inbox is empty. Start a conversation!
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {messages.map((message) => {
            const isUnread = message.status === "SENT";
            const senderName = message.sender.name ? message.sender.name : message.sender.email;
            const initials = message.sender.name ? message.sender.name.slice(0, 2) : message.sender.email[0];
            const bodyPreview =
              message.body.length > 100
                ? message.body.slice(0, 100) + "..."
                : message.body;
            const replyCount = message.replies.length;

            return (
              <Link key={message.id} href={`/messages/${message.id}`}>
                <Card
                  className={`transition-shadow hover:shadow-md ${
                    isUnread ? "border-blue-200 bg-blue-50/50" : ""
                  }`}
                >
                  <CardContent className="flex items-start gap-4 py-4">
                    {/* Unread indicator + Avatar */}
                    <div className="relative">
                      <Avatar className="size-10">
                        <AvatarFallback
                          className={
                            isUnread
                              ? "bg-blue-100 text-blue-700"
                              : "bg-primary/10 text-primary"
                          }
                        >
                          {initials.toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      {isUnread && (
                        <span className="absolute -right-0.5 -top-0.5 size-3 rounded-full border-2 border-white bg-blue-500" />
                      )}
                    </div>

                    {/* Content */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`truncate text-sm ${
                            isUnread ? "font-bold" : "font-medium"
                          }`}
                        >
                          {senderName}
                        </p>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {timeAgo(new Date(message.createdAt))}
                        </span>
                      </div>
                      <p
                        className={`truncate text-sm ${
                          isUnread
                            ? "font-semibold text-foreground"
                            : "text-muted-foreground"
                        }`}
                      >
                        {message.subject || "(No subject)"}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {bodyPreview}
                      </p>

                      {/* Badges */}
                      <div className="mt-2 flex items-center gap-2">
                        {isUnread ? (
                          <Badge variant="default" className="bg-blue-500 text-[10px]">
                            <Mail className="mr-0.5 size-2.5" />
                            Unread
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px]">
                            <MailOpen className="mr-0.5 size-2.5" />
                            Read
                          </Badge>
                        )}
                        {replyCount > 0 && (
                          <Badge variant="outline" className="text-[10px]">
                            {replyCount} {replyCount === 1 ? "reply" : "replies"}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
