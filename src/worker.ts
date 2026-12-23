import pino from "pino";
import { loadConfig, loadDotEnv } from "./config.js";
import { createRedis } from "./queue/connection.js";
import { createHeartbeatWorker, HEARTBEAT_QUEUE } from "./queue/heartbeat.js";

/**
 * Worker process entry point: consumes jobs from Redis. Graceful shutdown matters here more than in the API:
 * `worker.close()` waits for the jobs currently being processed to finish (or be re-queued by BullMQ's stall
 * detection if we are killed hard), so a deploy does not lose work.
 */
loadDotEnv();
const config = loadConfig();
const log = pino({
  level: config.LOG_LEVEL,
  ...(config.NODE_ENV === "development" ? { transport: { target: "pino-pretty" } } : {}),
});

const connection = createRedis(config.REDIS_URL);
const worker = createHeartbeatWorker(connection);

worker.on("completed", (job, result) => log.info({ jobId: job.id, result }, "job completed"));
worker.on("failed", (job, err) => log.error({ jobId: job?.id, err }, "job failed"));
worker.on("error", (err) => log.error(err, "worker error"));

const shutdown = async (signal: string) => {
  log.info({ signal }, "worker shutting down");
  await worker.close();
  await connection.quit();
  process.exit(0);
};
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));

log.info({ queue: HEARTBEAT_QUEUE, concurrency: worker.opts.concurrency }, "worker started");
