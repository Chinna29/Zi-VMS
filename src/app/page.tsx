import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { homeForRole } from "@/lib/constants";

export default async function Home() {
  const session = await getServerSession(authOptions);

  if (session) {
    redirect(homeForRole((session.user as any)?.role));
  } else {
    redirect("/login");
  }
}
