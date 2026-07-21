import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

/**
 * Seeds the standalone VMS with an admin account and a front-desk kiosk
 * login. Change both passwords after the first sign-in.
 */
async function main() {
  const passwordHash = await bcrypt.hash("Password123!", 12);

  await prisma.user.upsert({
    where: { email: "admin@zivms.com" },
    update: {},
    create: {
      email: "admin@zivms.com",
      passwordHash,
      role: "ADMIN",
      name: "VMS Admin",
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { email: "frontdesk@zivms.com" },
    update: {},
    create: {
      email: "frontdesk@zivms.com",
      passwordHash,
      role: "VISITOR",
      name: "Front Desk",
      isActive: true,
    },
  });

  console.log("Seeded: admin@zivms.com and frontdesk@zivms.com (Password123!)");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
