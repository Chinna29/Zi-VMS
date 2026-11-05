// Access matrix:
//   ADMIN      — everything
//   HR         — visitor/employee register + messages/settings (no server room)
//   VISITOR    — front-desk kiosk: visitor/employee entry only
//   ITSUPPORT  — server-room dashboard + entry kiosk (no visitor register)
//   SERVERROOM — server-room door kiosk: entry page only
export const ROUTE_PERMISSIONS: Record<string, string[]> = {
  "/visitors/logins": ["ADMIN", "HR"],
  "/visitors/trends": ["ADMIN", "HR"],
  "/visitors": ["ADMIN", "HR", "VISITOR"],
  "/gifts": ["ADMIN", "HR"],
  "/server-room/access": ["ADMIN", "ITSUPPORT", "SERVERROOM"],
  "/server-room": ["ADMIN", "ITSUPPORT"],
  "/messages": ["ADMIN", "HR", "ITSUPPORT"],
  "/settings": ["ADMIN", "HR", "ITSUPPORT"],
};

// Landing page per role.
export function homeForRole(role: string | null | undefined): string {
  if (role === "ITSUPPORT") return "/server-room";
  if (role === "SERVERROOM") return "/server-room/access";
  return "/visitors";
}

export const NAV_ITEMS = [
  { label: "Visitors", href: "/visitors", icon: "ClipboardList", roles: ["ADMIN", "HR", "VISITOR"] },
  { label: "Gifts", href: "/gifts", icon: "Gift", roles: ["ADMIN", "HR"] },
  { label: "Server Room", href: "/server-room", icon: "Server", roles: ["ADMIN", "ITSUPPORT"] },
  { label: "Server Room Entry", href: "/server-room/access", icon: "DoorOpen", roles: ["ADMIN", "ITSUPPORT", "SERVERROOM"] },
  { label: "Messages", href: "/messages", icon: "Mail", roles: ["ADMIN", "HR", "ITSUPPORT"] },
  { label: "Settings", href: "/settings", icon: "Settings", roles: ["ADMIN", "HR", "ITSUPPORT"] },
];
