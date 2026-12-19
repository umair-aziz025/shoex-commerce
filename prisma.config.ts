import "dotenv/config";
import { defineConfig, env } from "prisma/config";

// Prisma 7 reads the migration connection here instead of the schema file.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
