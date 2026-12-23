import postgres from "postgres";
import { loadDotEnv } from "../src/config.js";
import { runMigrations } from "../src/db/migrate.js";

/**
 * Runs once before the whole test run (vitest globalSetup). Creates the dedicated test database if it is
 * missing and applies migrations, so tests always see the schema in ./drizzle, never the dev database.
 */
export default async function globalSetup(): Promise<void> {
  loadDotEnv();
  const url = process.env.TEST_DATABASE_URL ?? "postgres://ops:ops@localhost:5433/ops_agent_test";
  const parsed = new URL(url);
  const dbName = parsed.pathname.slice(1);
  if (!dbName.endsWith("_test")) {
    throw new Error(`refusing to run tests against "${dbName}": the test database name must end with _test`);
  }

  // Connect to the maintenance database to create the test database (CREATE DATABASE cannot run in a transaction).
  const admin = postgres({ ...connOpts(parsed), database: "postgres", max: 1, onnotice: () => {} });
  try {
    const exists = await admin`select 1 from pg_database where datname = ${dbName}`;
    if (exists.length === 0) await admin.unsafe(`create database "${dbName}"`);
  } finally {
    await admin.end();
  }

  await runMigrations(url);
  process.env.DATABASE_URL = url;
  process.env.REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6380";
  process.env.NODE_ENV = "test";
  // Quiet by default; `TEST_LOG_LEVEL=info npm test` shows request logs while debugging.
  process.env.LOG_LEVEL = process.env.TEST_LOG_LEVEL ?? "silent";
}

function connOpts(u: URL) {
  return {
    host: u.hostname,
    port: Number(u.port || 5432),
    username: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
  };
}
