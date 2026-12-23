import { pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/**
 * Drizzle schema = the single source of truth for the database shape. `drizzle-kit generate` diffs this file
 * against the last snapshot in ./drizzle and writes a SQL migration; `src/db/migrate.ts` applies them.
 *
 * Milestone 1 has one table so the migration pipeline is proven end to end. Later milestones add
 * steps, tool_calls, proposals, approvals and audit_events around it.
 */
export const runStatus = pgEnum("run_status", ["queued", "running", "waiting_approval", "succeeded", "failed", "cancelled"]);

export const runs = pgTable("runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  workflow: text("workflow").notNull(),
  status: runStatus("status").notNull().default("queued"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Run = typeof runs.$inferSelect;
export type NewRun = typeof runs.$inferInsert;
