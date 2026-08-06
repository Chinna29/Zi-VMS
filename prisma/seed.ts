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
    where: { email: "admin@tsqa.vms" },
    update: {},
    create: {
      email: "admin@tsqa.vms",
      passwordHash,
      role: "ADMIN",
      name: "VMS Admin",
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { email: "frontdesk@tsqa.vms" },
    update: {},
    create: {
      email: "frontdesk@tsqa.vms",
      passwordHash,
      role: "VISITOR",
      name: "Front Desk",
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { email: "itsupport@tsqa.vms" },
    update: {},
    create: {
      email: "itsupport@tsqa.vms",
      passwordHash,
      role: "ITSUPPORT",
      name: "IT Support",
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { email: "serverroom@tsqa.vms" },
    update: {},
    create: {
      email: "serverroom@tsqa.vms",
      passwordHash,
      role: "SERVERROOM",
      name: "Server Room Kiosk",
      isActive: true,
    },
  });

  console.log(
    "Seeded: admin@tsqa.vms, frontdesk@tsqa.vms, itsupport@tsqa.vms and serverroom@tsqa.vms (Password123!)"
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
