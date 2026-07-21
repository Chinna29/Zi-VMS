export const ROUTE_PERMISSIONS: Record<string, string[]> = {
  "/visitors/logins": ["ADMIN", "HR"],
  "/visitors": ["ADMIN", "HR", "VISITOR"],
  "/messages": ["ADMIN", "HR"],
  "/settings": ["ADMIN", "HR"],
};

export const NAV_ITEMS = [
  { label: "Visitors", href: "/visitors", icon: "ClipboardList", roles: ["ADMIN", "HR", "VISITOR"] },
  { label: "Messages", href: "/messages", icon: "Mail", roles: ["ADMIN", "HR"] },
  { label: "Settings", href: "/settings", icon: "Settings", roles: ["ADMIN", "HR"] },
];
