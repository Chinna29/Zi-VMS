import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getVisitDateRange,
  todayKey,
  maskPhone,
  type VisitorPeriod,
} from "@/lib/visitor-helpers";
import { getIdCardsInUse, getIdCardMax, pickAvailableIdCard } from "@/lib/app-settings";

// ADMIN, HR and VISITOR-login accounts can use the visitor log.
function canAccessVisitors(role: string) {
  return role === "ADMIN" || role === "HR" || role === "VISITOR";
}

/**
 * GET /api/visitors
 * Lists visitor entries with optional filtering.
 * Query params:
 *   period = today | week | month | custom | all  (default: today)
 *   from, to = YYYY-MM-DD (used when period = custom)
 *   search = matches name / phone / purpose / email / whom-to-meet / employee no
 *   type = VISITOR | EMPLOYEE (optional — no type filter when omitted)
 *   compact = 1 → text fields only (no photo/signature blobs; used for exports)
 */
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canAccessVisitors((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const sp = new URL(req.url).searchParams;
  const period = (sp.get("period") || "today") as VisitorPeriod;
  const from = sp.get("from") || undefined;
  const to = sp.get("to") || undefined;
  const search = (sp.get("search") || "").trim();
  const type = sp.get("type");
  const compact = sp.get("compact") === "1";

  const where: any = {};
  if (type === "VISITOR" || type === "EMPLOYEE") where.visitorType = type;

  const range = getVisitDateRange(period, from, to);
  if (range.gte || range.lte) where.visitDate = range;

  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { phone: { contains: search } },
      { purpose: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
      { whomToMeet: { contains: search, mode: "insensitive" } },
      { employeeCode: { contains: search, mode: "insensitive" } },
    ];
  }

  const visitors = await prisma.visitor.findMany({
    where,
    orderBy: [{ visitDate: "desc" }, { serialNo: "desc" }],
    ...(compact
      ? {
          select: {
            id: true, serialNo: true, visitDate: true, visitorType: true,
            name: true, phone: true, email: true, purpose: true,
            whomToMeet: true, employeeCode: true, tempCardNumber: true,
            idCardNo: true, hasDevices: true, devices: true,
            inTime: true, outTime: true,
          },
        }
      : {}),
  });

  // Kiosk (VISITOR-role) sessions only ever see masked phone numbers.
  if ((session.user as any).role === "VISITOR") {
    return NextResponse.json(
      visitors.map((v: any) => ({ ...v, phone: maskPhone(v.phone) }))
    );
  }

  return NextResponse.json(visitors);
}

/**
 * POST /api/visitors
 * Creates a visitor entry. The serial number resets each day and is assigned
 * automatically. signatureData / photoData are optional base64 data URLs.
 */
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canAccessVisitors((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const visitorType = body.visitorType === "EMPLOYEE" ? "EMPLOYEE" : "VISITOR";

  // Photo, signature (and for visitors, govt ID) are mandatory.
  if (!body.photoData) {
    return NextResponse.json({ error: "Photo is required" }, { status: 400 });
  }
  if (!body.signatureData) {
    return NextResponse.json({ error: "Signature is required" }, { status: 400 });
  }
  if (visitorType === "VISITOR" && !body.govtIdPhotoData) {
    return NextResponse.json({ error: "Govt ID photo is required" }, { status: 400 });
  }

  const visitDate = todayKey();
  const createdById = (session.user as any).id || null;

  // Electronic devices apply to both visitors and employees; a "yes" without a
  // list is rejected so the register always says *what* was brought in.
  const hasDevices = body.hasDevices === true;
  const devices = hasDevices ? (body.devices || "").trim() : "";
  if (hasDevices && !devices) {
    return NextResponse.json(
      { error: "Please list the electronic devices being carried" },
      { status: 400 }
    );
  }

  // Physical ID card assignment (Visitor ID set for visitors, Temp ID set for
  // employees). The client sends the suggested number; re-validate it against
  // the pool and pick another random free card if it was taken meanwhile.
  // null = pool exhausted (entry is still recorded, just without a card).
  let idCardNo: number | null = null;
  {
    const requested = Number(body.idCardNo);
    const max = await getIdCardMax(visitorType);
    const inUse = await getIdCardsInUse(visitorType);
    if (Number.isInteger(requested) && requested >= 1 && requested <= max && !inUse.has(requested)) {
      idCardNo = requested;
    } else {
      idCardNo = (await pickAvailableIdCard(visitorType)).number;
    }
  }

  // Base fields common to both entry types.
  const data: any = {
    visitorType,
    email: (body.email || "").trim() || null,
    address: (body.address || "").trim() || null,
    signatureData: body.signatureData || null,
    photoData: body.photoData || null,
    govtIdPhotoData: visitorType === "VISITOR" ? body.govtIdPhotoData || null : null,
    hasDevices,
    devices: devices || null,
    createdById,
    visitDate,
    employeeCode: null,
    tempCardNumber: null,
    idCardNo,
    whomToMeet: null,
  };

  if (visitorType === "EMPLOYEE") {
    // Employee who forgot their ID card. Standalone VMS has no employee
    // directory — the number and name are entered by the front desk.
    const employeeCodeInput = (body.employeeCode || "").trim();
    const employeeName = (body.name || "").trim();
    if (!employeeCodeInput || !employeeName) {
      return NextResponse.json(
        { error: "Employee number and name are required" },
        { status: 400 }
      );
    }

    data.name = employeeName;
    data.phone = (body.phone || "").trim() || null;
    data.purpose = (body.purpose || "").trim() || "Employee entry — forgot ID card";
    data.employeeCode = employeeCodeInput;
  } else {
    // Regular visitor.
    const name = (body.name || "").trim();
    const phone = (body.phone || "").trim();
    const purpose = (body.purpose || "").trim();
    const whomToMeet = (body.whomToMeet || "").trim();
    if (!name || !phone || !purpose || !whomToMeet) {
      return NextResponse.json(
        { error: "Name, phone, purpose and whom to meet are required" },
        { status: 400 }
      );
    }
    data.name = name;
    data.phone = phone;
    data.purpose = purpose;
    data.whomToMeet = whomToMeet;
  }

  // Assign the next per-day serial number, counted separately per register
  // (visitor vs employee). Retry on the rare unique-constraint collision
  // caused by two simultaneous check-ins.
  for (let attempt = 0; attempt < 5; attempt++) {
    const last = await prisma.visitor.findFirst({
      where: { visitDate, visitorType },
      orderBy: { serialNo: "desc" },
      select: { serialNo: true },
    });
    const serialNo = (last?.serialNo ?? 0) + 1;

    try {
      const visitor = await prisma.visitor.create({
        data: { ...data, serialNo },
      });
      return NextResponse.json(visitor, { status: 201 });
    } catch (e: any) {
      if (e?.code === "P2002") continue; // serial taken, recompute and retry
      console.error("Error creating visitor:", e);
      return NextResponse.json({ error: "Failed to record visitor" }, { status: 500 });
    }
  }

  return NextResponse.json(
    { error: "Could not assign a serial number, please retry" },
    { status: 409 }
  );
}
