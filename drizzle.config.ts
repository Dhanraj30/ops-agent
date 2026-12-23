import { defineConfig } from "drizzle-kit";

// Used by `drizzle-kit generate` (schema → SQL migration files in ./drizzle) and `drizzle-kit check`.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgres://ops:ops@localhost:5433/ops_agent",
  },
  strict: true,
  verbose: true,
});
