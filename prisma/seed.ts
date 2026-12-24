import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { getSeedConfig } from "./seed-config";

/** Creates only explicitly configured accounts. Catalogue seeding runs on first request. */
async function main() {
  const { accounts, rotatePasswords } = getSeedConfig(process.env);
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("Set DATABASE_URL before seeding accounts.");

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const provisioned = await prisma.$transaction(async (tx) => {
      const results: { email: string; role: string; action: string }[] = [];
      for (const account of accounts) {
        const existing = await tx.user.findUnique({ where: { email: account.email } });
        if (existing) {
          if (existing.role !== account.role) {
            throw new Error(`Role mismatch for ${account.email}; refusing to change an existing account role.`);
          }
          const matches = await bcrypt.compare(account.password, existing.passwordHash);
          if (!matches && !rotatePasswords) {
            throw new Error(`An account already exists for ${account.email} with a different password. Set SEED_ROTATE_PASSWORDS=true only to intentionally rotate it.`);
          }
          if (!matches) {
            await tx.user.update({
              where: { id: existing.id },
              data: { passwordHash: await bcrypt.hash(account.password, 10) },
            });
          }
          results.push({ email: account.email, role: account.role, action: matches ? "unchanged" : "password rotated" });
        } else {
          await tx.user.create({
            data: {
              email: account.email,
              name: account.name,
              passwordHash: await bcrypt.hash(account.password, 10),
              role: account.role,
            },
          });
          results.push({ email: account.email, role: account.role, action: "created" });
        }
      }
      return results;
    });
    for (const entry of provisioned) console.log(`${entry.role}: ${entry.email} (${entry.action})`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
