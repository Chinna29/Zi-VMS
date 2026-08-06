export const ROUTE_PERMISSIONS: Record<string, string[]> = {
  "/visitors/logins": ["ADMIN", "HR"],
  "/visitors": ["ADMIN", "HR", "VISITOR"],
  "/employees": ["ADMIN", "HR", "VISITOR"],
  "/server-room/access": ["ADMIN", "HR", "ITSUPPORT", "VISITOR"],
  "/server-room": ["ADMIN", "ITSUPPORT"],
  "/messages": ["ADMIN", "HR", "ITSUPPORT"],
  "/settings": ["ADMIN", "HR", "ITSUPPORT"],
};

// Landing page per role — IT Support lives on the server-room dashboard,
// everyone else on the visitor register.
export function homeForRole(role: string | null | undefined): string {
  return role === "ITSUPPORT" ? "/server-room" : "/visitors";
}

export const NAV_ITEMS = [
  { label: "Visitors", href: "/visitors", icon: "ClipboardList", roles: ["ADMIN", "HR", "VISITOR"] },
  { label: "Employees", href: "/employees", icon: "UserCheck", roles: ["ADMIN", "HR", "VISITOR"] },
  { label: "Server Room", href: "/server-room", icon: "Server", roles: ["ADMIN", "ITSUPPORT"] },
  { label: "Server Room Entry", href: "/server-room/access", icon: "DoorOpen", roles: ["ADMIN", "HR", "ITSUPPORT", "VISITOR"] },
  { label: "Messages", href: "/messages", icon: "Mail", roles: ["ADMIN", "HR", "ITSUPPORT"] },
  { label: "Settings", href: "/settings", icon: "Settings", roles: ["ADMIN", "HR", "ITSUPPORT"] },
];
