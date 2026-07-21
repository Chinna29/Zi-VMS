import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/**
 * Lightweight feed for the topbar notification bell. Everything that notifies
 * a user in this app (direct messages, announcements, anniversary/birthday
 * wishes, helpdesk updates) is a Message record, so the bell is a view over
 * the user's received messages.
 */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = (session.user as any)?.id;

  const [unreadCount, notifications] = await Promise.all([
    prisma.message.count({
      where: { receiverId: userId, status: "SENT" },
    }),
    prisma.message.findMany({
      where: { receiverId: userId, parentId: null },
      select: {
        id: true,
        subject: true,
        body: true,
        status: true,
        createdAt: true,
        sender: {
          select: {
            name: true,
                      },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  return NextResponse.json({
    unreadCount,
    notifications: notifications.map((n) => ({
      id: n.id,
      subject: n.subject,
      preview: n.body.length > 90 ? `${n.body.slice(0, 90)}...` : n.body,
      unread: n.status === "SENT",
      createdAt: n.createdAt,
      senderName: n.sender.name ?? "System",
    })),
  });
}

/** Mark all of the current user's unread messages as read. */
export async function PATCH() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = (session.user as any)?.id;

  const result = await prisma.message.updateMany({
    where: { receiverId: userId, status: "SENT" },
    data: { status: "READ" },
  });

  return NextResponse.json({ marked: result.count });
}
