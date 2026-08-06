import { prisma } from "@/lib/prisma";
import { sendNotification } from "@/lib/notifications";

/** Roles that may operate the server-room access kiosk (verify / request / check in-out). */
export function canUseServerRoomKiosk(role: string) {
  return role === "ADMIN" || role === "HR" || role === "ITSUPPORT" || role === "VISITOR";
}

/** Roles that manage the server room (approvals, entry log, authorized list). */
export function canManageServerRoom(role: string) {
  return role === "ADMIN" || role === "ITSUPPORT";
}

export interface ServerRoomStatus {
  employee: {
    empId: string;
    name: string;
    designation: string | null;
    department: string | null;
  };
  /** Entry currently open (inside the server room), if any. */
  activeEntry: { id: string; inTime: Date } | null;
  /** On the standing authorized list (IT Support staff by default). */
  hasStandingAccess: boolean;
  /** Oldest approved, not-yet-used one-time request, if any. */
  approvedRequest: { id: string; purpose: string; decidedAt: Date | null } | null;
  /** Pending request awaiting IT Support, if any. */
  pendingRequest: { id: string; purpose: string; requestedAt: Date } | null;
}

/**
 * Resolves the full server-room authorization state for one employee number.
 * Returns null if the employee number is unknown or inactive.
 */
export async function getServerRoomStatus(empId: string): Promise<ServerRoomStatus | null> {
  const employee = await prisma.employee.findUnique({
    where: { empId },
    select: { empId: true, name: true, designation: true, department: true, isActive: true },
  });
  if (!employee || !employee.isActive) return null;

  const [activeEntry, standing, approvedRequest, pendingRequest] = await Promise.all([
    prisma.serverRoomEntry.findFirst({
      where: { empId, outTime: null },
      select: { id: true, inTime: true },
      orderBy: { inTime: "desc" },
    }),
    prisma.serverRoomAccess.findUnique({ where: { empId }, select: { id: true } }),
    prisma.serverRoomRequest.findFirst({
      where: { empId, status: "APPROVED" },
      select: { id: true, purpose: true, decidedAt: true },
      orderBy: { decidedAt: "asc" },
    }),
    prisma.serverRoomRequest.findFirst({
      where: { empId, status: "PENDING" },
      select: { id: true, purpose: true, requestedAt: true },
      orderBy: { requestedAt: "desc" },
    }),
  ]);

  return {
    employee: {
      empId: employee.empId,
      name: employee.name,
      designation: employee.designation,
      department: employee.department,
    },
    activeEntry,
    hasStandingAccess: !!standing,
    approvedRequest,
    pendingRequest,
  };
}

/**
 * Notifies every active IT Support (and Admin) user, in-app + email.
 * Fail-safe: notification errors never abort the calling request.
 */
export async function notifyServerRoomManagers(
  senderId: string,
  subject: string,
  body: string
) {
  try {
    const managers = await prisma.user.findMany({
      where: { role: { in: ["ITSUPPORT", "ADMIN"] }, isActive: true },
      select: { id: true, email: true },
    });
    if (managers.length === 0) return;
    await sendNotification({
      senderId,
      recipients: managers.map((m) => ({ userId: m.id, email: m.email })),
      subject,
      body,
    });
  } catch (error) {
    console.error("[server-room] Failed to notify managers:", error);
  }
}
