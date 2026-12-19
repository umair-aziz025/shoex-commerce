import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";

const pg = new EmbeddedPostgres({
  databaseDir: "./.local-db/data",
  user: "postgres",
  password: "postgres",
  port: 55432,
  persistent: true,
  autoRehydrateSymlinks: true,
});

if (!existsSync("./.local-db/data/PG_VERSION")) {
  await pg.initialise();
}

await pg.start();
if (!existsSync("./.local-db/db-created")) {
  await pg.createDatabase("shoex");
  const { writeFileSync } = await import("node:fs");
  writeFileSync("./.local-db/db-created", "1");
}

console.log("EMBEDDED_POSTGRES_READY");

const shutdown = async () => {
  await pg.stop();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
setInterval(() => {}, 1 << 30);
