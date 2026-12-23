import type { FastifyInstance } from "fastify";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runs } from "../src/db/schema.js";
import { testApp } from "./helpers.js";

describe("database + migrations", () => {
  let app: FastifyInstance;
  beforeAll(async () => {
    app = await testApp();
    await app.db.delete(runs);
  });
  afterAll(async () => {
    await app.close();
  });

  it("migrations created the runs table with its enum default", async () => {
    const [row] = await app.db.insert(runs).values({ workflow: "smoke" }).returning();
    expect(row?.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(row?.status).toBe("queued");
    expect(row?.createdAt).toBeInstanceOf(Date);

    const [found] = await app.db.select().from(runs).where(eq(runs.id, row!.id));
    expect(found?.workflow).toBe("smoke");
  });

  it("the enum rejects unknown statuses at the database level", async () => {
    await expect(
      app.sql`insert into runs (workflow, status) values ('x', 'bogus')`,
    ).rejects.toThrow(/invalid input value for enum run_status/);
  });
});
