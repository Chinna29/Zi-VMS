import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ArrowLeft, Mail, MailOpen } from "lucide-react";
import { redirect, notFound } from "next/navigation";
import { ReplyForm } from "./reply-form";

function formatDate(date: Date): string {
  return new Date(date).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function MessageDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const userId = (session.user as any).id;

  const message = await prisma.message.findUnique({
    where: { id: params.id },
    include: {
      sender: { select: { name: true, email: true } },
      receiver: { select: { name: true, email: true } },
      replies: {
        include: {
          sender: { select: { name: true, email: true } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!message) notFound();

  // Ensure user is the sender or receiver
  if (message.senderId !== userId && message.receiverId !== userId) {
    notFound();
  }

  // Mark as read if the current user is the receiver and message is unread
  if (message.receiverId === userId && message.status === "SENT") {
    await prisma.message.update({
      where: { id: message.id },
      data: { status: "READ" },
    });
  }

  const senderName = message.sender.name ? message.sender.name : message.sender.email;
  const senderInitials = message.sender.name ? message.sender.name.slice(0, 2) : message.sender.email[0];

  const receiverName = message.receiver.name ? message.receiver.name : message.receiver.email;

  // Determine the reply recipient: if I'm the receiver, I reply to the sender. Otherwise, to the receiver.
  const replyRecipientId =
    userId === message.receiverId ? message.senderId : message.receiverId;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/messages">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="size-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {message.subject || "(No subject)"}
          </h1>
          <p className="text-sm text-muted-foreground">
            Conversation with {userId === message.senderId ? receiverName : senderName}
          </p>
        </div>
      </div>

      {/* Original Message */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <Avatar className="size-10">
                <AvatarFallback className="bg-primary/10 text-primary">
                  {senderInitials.toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="text-sm font-semibold">{senderName}</p>
                <p className="text-xs text-muted-foreground">
                  To: {receiverName}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant={message.status === "SENT" ? "default" : "secondary"}
                className={
                  message.status === "SENT" ? "bg-blue-500 text-[10px]" : "text-[10px]"
                }
              >
                {message.status === "SENT" ? (
                  <Mail className="mr-0.5 size-2.5" />
                ) : (
                  <MailOpen className="mr-0.5 size-2.5" />
                )}
                {message.status === "READ" ? "Read" : message.status}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {formatDate(message.createdAt)}
              </span>
            </div>
          </div>
        </CardHeader>
        <Separator />
        <CardContent className="pt-4">
          <div className="whitespace-pre-wrap text-sm leading-relaxed">
            {message.body}
          </div>
        </CardContent>
      </Card>

      {/* Replies */}
      {message.replies.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-muted-foreground">
            Replies ({message.replies.length})
          </h2>
          {message.replies.map((reply) => {
            const replySenderName = reply.sender.name ? reply.sender.name : reply.sender.email;
            const replySenderInitials = reply.sender.name ? reply.sender.name.slice(0, 2) : reply.sender.email[0];
            const isOwnReply = reply.senderId === userId;

            return (
              <Card
                key={reply.id}
                className={isOwnReply ? "border-primary/20 bg-primary/5" : ""}
              >
                <CardContent className="py-4">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Avatar className="size-8">
                        <AvatarFallback
                          className={
                            isOwnReply
                              ? "bg-primary/20 text-xs text-primary"
                              : "bg-muted text-xs"
                          }
                        >
                          {replySenderInitials.toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-medium">
                          {replySenderName}
                          {isOwnReply && (
                            <span className="ml-1 text-xs text-muted-foreground">
                              (you)
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(reply.createdAt)}
                    </span>
                  </div>
                  <div className="whitespace-pre-wrap text-sm leading-relaxed">
                    {reply.body}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Reply Form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Write a Reply</CardTitle>
        </CardHeader>
        <CardContent>
          <ReplyForm
            parentId={message.id}
            receiverId={replyRecipientId}
            subject={message.subject}
          />
        </CardContent>
      </Card>
    </div>
  );
}
