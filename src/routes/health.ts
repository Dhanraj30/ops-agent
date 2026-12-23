import type { FastifyInstance } from "fastify";

/**
 * Liveness vs readiness (same split as Flagship 1):
 *  - GET /health  → "the process is up". Never touches a dependency, so a slow DB cannot make an orchestrator
 *                    kill a healthy process.
 *  - GET /ready   → "I can serve traffic": Postgres answers SELECT 1 and Redis answers PING. 503 if either fails,
 *                    so a load balancer stops routing to this replica. Reports per-dependency latency.
 */
export async function healthRoutes(app: FastifyInstance): Promise<void> {
  app.get("/health", async () => ({ status: "ok" }));

  app.get("/ready", async (_req, reply) => {
    const [db, redis] = await Promise.all([
      probe(async () => {
        await app.sql`select 1`;
      }),
      probe(async () => {
        const pong = await app.redis.ping();
        if (pong !== "PONG") throw new Error("unexpected PING reply");
      }),
    ]);
    const ok = db.ok && redis.ok;
    return reply.code(ok ? 200 : 503).send({ status: ok ? "ready" : "degraded", checks: { db, redis } });
  });
}

interface Probe {
  ok: boolean;
  latencyMs: number;
  error?: string;
}

async function probe(fn: () => Promise<void>): Promise<Probe> {
  const start = performance.now();
  try {
    await fn();
    return { ok: true, latencyMs: round(performance.now() - start) };
  } catch (err) {
    return { ok: false, latencyMs: round(performance.now() - start), error: err instanceof Error ? err.message : String(err) };
  }
}

const round = (n: number) => Math.round(n * 100) / 100;
