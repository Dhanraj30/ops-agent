import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.js";

export type Db = ReturnType<typeof createDb>["db"];
export type Sql = ReturnType<typeof postgres>;

/**
 * One connection pool per process (postgres.js keeps up to `max` sockets open and lends them out per query).
 * Drizzle sits on top as a typed query builder; `sql` is kept for raw statements such as the readiness probe.
 */
export function createDb(url: string, opts: { max?: number } = {}) {
  const sql = postgres(url, {
    max: opts.max ?? 10,
    idle_timeout: 30, // seconds before an idle connection is closed
    connect_timeout: 10,
    onnotice: () => {}, // silence NOTICE chatter (e.g. "relation already exists") in logs
  });
  const db = drizzle(sql, { schema });
  return { db, sql };
}

export async function closeDb(sql: Sql): Promise<void> {
  await sql.end({ timeout: 5 });
}
