import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: "ADMIN" | "HR" | "MANAGER" | "EMPLOYEE";
      employeeId: string | null;
      designation: string | null;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role: "ADMIN" | "HR" | "MANAGER" | "EMPLOYEE";
    employeeId: string | null;
    designation: string | null;
  }
}
