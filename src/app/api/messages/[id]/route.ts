import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = (session.user as any)?.id;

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

  if (!message) {
    return NextResponse.json({ error: "Message not found" }, { status: 404 });
  }

  // Ensure user is sender or receiver
  if (message.senderId !== userId && message.receiverId !== userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json(message);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = (session.user as any)?.id;

  const message = await prisma.message.findUnique({
    where: { id: params.id },
  });

  if (!message) {
    return NextResponse.json({ error: "Message not found" }, { status: 404 });
  }

  // Only the receiver can mark a message as read
  if (message.receiverId !== userId) {
    return NextResponse.json(
      { error: "Only the recipient can update message status" },
      { status: 403 }
    );
  }

  const body = await req.json();
  const { status } = body;

  if (!status || !["READ", "ARCHIVED"].includes(status)) {
    return NextResponse.json(
      { error: "Invalid status. Must be READ or ARCHIVED" },
      { status: 400 }
    );
  }

  const updated = await prisma.message.update({
    where: { id: params.id },
    data: { status },
  });

  return NextResponse.json(updated);
}
