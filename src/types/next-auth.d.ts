import { DefaultSession } from "next-auth";

type AppRole = "ADMIN" | "HR" | "ITSUPPORT" | "VISITOR" | "SERVERROOM";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: AppRole;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role: AppRole;
  }
}
