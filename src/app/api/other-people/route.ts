import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function isHR(role: string) {
  return role === "ADMIN" || role === "HR";
}

/** GET /api/other-people — non-directory gift recipients list (ADMIN/HR only). */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isHR((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const people = await prisma.otherPerson.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json(people);
}

/** POST /api/other-people — add a person (ADMIN/HR only). Body: { name, role? } */
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isHR((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const name = String(body.name || "").trim();
  const role = String(body.role || "").trim() || null;

  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  const existing = await prisma.otherPerson.findFirst({
    where: { name: { equals: name, mode: "insensitive" } },
  });
  if (existing) {
    return NextResponse.json({ error: "A person with this name already exists" }, { status: 409 });
  }

  const person = await prisma.otherPerson.create({ data: { name, role } });
  return NextResponse.json(person, { status: 201 });
}
