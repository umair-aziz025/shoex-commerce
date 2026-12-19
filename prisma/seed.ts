import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

/** Creates the admin (and optional demo customer) accounts. Catalogue seeding runs on first request. */
async function main() {
  const email = (process.env.ADMIN_EMAIL ?? "[REDACTED]").toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "[REDACTED]";
  const admin = await prisma.user.upsert({
    where: { email },
    create: { email, name: "Store Manager", passwordHash: await bcrypt.hash(password, 10), role: "admin" },
    update: { role: "admin" },
  });
  const customer = await prisma.user.upsert({
    where: { email: "[REDACTED]" },
    create: {
      email: "[REDACTED]",
      name: "Demo Customer",
      passwordHash: await bcrypt.hash("[REDACTED]", 10),
      role: "customer",
    },
    update: {},
  });
  console.log(`Admin: ${admin.email}\nCustomer: ${customer.email}`);
}

main()
  .finally(() => prisma.$disconnect())
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
