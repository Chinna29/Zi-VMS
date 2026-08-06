import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";
import { ROUTE_PERMISSIONS, homeForRole } from "@/lib/constants";

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const pathname = req.nextUrl.pathname;

    if (!token) {
      return NextResponse.redirect(new URL("/login", req.url));
    }

    const role = token.role as string;
    const home = homeForRole(role);

    // Match the most specific route only — a child route may allow roles its
    // parent does not (e.g. /server-room/access vs /server-room).
    const match = Object.entries(ROUTE_PERMISSIONS)
      .filter(([route]) => pathname.startsWith(route))
      .sort((a, b) => b[0].length - a[0].length)[0];

    if (match && !match[1].includes(role) && !pathname.startsWith(home)) {
      return NextResponse.redirect(new URL(home, req.url));
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token }) => !!token,
    },
  }
);

export const config = {
  matcher: [
    "/visitors/:path*",
    "/employees/:path*",
    "/server-room/:path*",
    "/messages/:path*",
    "/settings/:path*",
  ],
};
