import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { testApp } from "./helpers.js";

describe("health endpoints", () => {
  let app: FastifyInstance;
  beforeAll(async () => {
    app = await testApp();
  });
  afterAll(async () => {
    await app.close();
  });

  it("GET /health is liveness only", async () => {
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: "ok" });
  });

  it("GET /ready probes Postgres and Redis", async () => {
    const res = await app.inject({ method: "GET", url: "/ready" });
    expect(res.statusCode).toBe(200);
    const body = res.json<{ status: string; checks: Record<string, { ok: boolean; latencyMs: number }> }>();
    expect(body.status).toBe("ready");
    expect(body.checks.db?.ok).toBe(true);
    expect(body.checks.redis?.ok).toBe(true);
    expect(body.checks.db?.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it("echoes the caller's request id, or generates one", async () => {
    const given = await app.inject({ method: "GET", url: "/health", headers: { "x-request-id": "abc-123" } });
    expect(given.headers["x-request-id"]).toBe("abc-123");
    const fresh = await app.inject({ method: "GET", url: "/health" });
    expect(fresh.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
  });
});
