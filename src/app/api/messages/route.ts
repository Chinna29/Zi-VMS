import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = (session.user as any)?.id;

  // Fetch received messages (top-level, not replies) for the current user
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

  return NextResponse.json(messages);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = (session.user as any)?.id;
  if (!userId) {
    return NextResponse.json(
      { error: "User ID not found in session" },
      { status: 400 }
    );
  }

  const body = await req.json();
  const { receiverId, subject, body: messageBody, parentId } = body;

  // Validation
  if (!receiverId) {
    return NextResponse.json(
      { error: "Recipient is required" },
      { status: 400 }
    );
  }

  if (!messageBody || !messageBody.trim()) {
    return NextResponse.json(
      { error: "Message body is required" },
      { status: 400 }
    );
  }

  // Verify recipient exists
  const recipient = await prisma.user.findUnique({
    where: { id: receiverId },
  });

  if (!recipient) {
    return NextResponse.json(
      { error: "Recipient not found" },
      { status: 404 }
    );
  }

  // If parentId is provided, verify it exists
  if (parentId) {
    const parentMessage = await prisma.message.findUnique({
      where: { id: parentId },
    });
    if (!parentMessage) {
      return NextResponse.json(
        { error: "Parent message not found" },
        { status: 404 }
      );
    }
  }

  const message = await prisma.message.create({
    data: {
      senderId: userId,
      receiverId,
      subject: subject || null,
      body: messageBody.trim(),
      status: "SENT",
      parentId: parentId || null,
    },
    include: {
      sender: { select: { name: true, email: true } },
      receiver: { select: { name: true, email: true } },
    },
  });

  return NextResponse.json(message, { status: 201 });
}
