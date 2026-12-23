import Fastify, { type FastifyInstance } from "fastify";
import sensible from "@fastify/sensible";
import type { Config } from "./config.js";
import { closeDb, createDb, type Db, type Sql } from "./db/client.js";
import { createRedis } from "./queue/connection.js";
import { createHeartbeatQueue } from "./queue/heartbeat.js";
import { healthRoutes } from "./routes/health.js";
import { jobRoutes } from "./routes/jobs.js";

/**
 * Fastify "decorators" attach shared resources to the app instance once, so route handlers reach them through
 * `app.db`, `app.redis` ... instead of importing module-level singletons. That keeps the app a pure function of
 * its config, which is what lets tests build an isolated instance against a test database.
 */
declare module "fastify" {
  interface FastifyInstance {
    config: Config;
    db: Db;
    sql: Sql;
    redis: ReturnType<typeof createRedis>;
    heartbeatQueue: ReturnType<typeof createHeartbeatQueue>;
  }
}

export async function buildApp(config: Config): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: config.LOG_LEVEL,
      ...(config.NODE_ENV === "development" ? { transport: { target: "pino-pretty" } } : {}),
      // Never log secrets, even if a header or body carries them.
      redact: ["req.headers.authorization", "req.headers.cookie"],
    },
    // Every request gets an id (X-Request-Id honoured if the caller sent one) → appears in every log line.
    requestIdHeader: "x-request-id",
    genReqId: () => crypto.randomUUID(),
  });

  // Echo the request id so a client (or a support engineer) can find every log line of one request.
  app.addHook("onSend", async (req, reply) => {
    reply.header("x-request-id", req.id);
  });

  await app.register(sensible); // httpErrors helpers (app.httpErrors.notFound() etc.)

  const { db, sql } = createDb(config.DATABASE_URL);
  const redis = createRedis(config.REDIS_URL);
  const heartbeatQueue = createHeartbeatQueue(redis);

  app.decorate("config", config);
  app.decorate("db", db);
  app.decorate("sql", sql);
  app.decorate("redis", redis);
  app.decorate("heartbeatQueue", heartbeatQueue);

  // onClose hooks run in reverse registration order on app.close(): release everything we opened.
  app.addHook("onClose", async () => {
    await heartbeatQueue.close();
    await redis.quit();
    await closeDb(sql);
  });

  await app.register(healthRoutes);
  await app.register(jobRoutes, { prefix: "/jobs" });

  return app;
}
