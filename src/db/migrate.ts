import { migrate } from "drizzle-orm/postgres-js/migrator";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { closeDb, createDb } from "./client.js";
import { loadDotEnv } from "../config.js";

/**
 * Applies every SQL file in ./drizzle that is not yet recorded in the `__drizzle_migrations` table.
 * Safe to run on every boot: already-applied migrations are skipped. Used by `npm run db:migrate`,
 * the compose `migrate` one-shot service, and the test global setup.
 */
export async function runMigrations(databaseUrl: string): Promise<void> {
  const here = dirname(fileURLToPath(import.meta.url));
  // Works both from src/ (tsx) and dist/ (compiled): the migrations folder is always at the repo root.
  const migrationsFolder = resolve(here, "../../drizzle");
  const { db, sql } = createDb(databaseUrl, { max: 1 });
  try {
    await migrate(db, { migrationsFolder });
  } finally {
    await closeDb(sql);
  }
}

const isDirectRun = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  loadDotEnv();
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  await runMigrations(url);
  console.log("migrations applied");
}
