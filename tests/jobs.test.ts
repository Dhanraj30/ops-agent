import type { FastifyInstance } from "fastify";
import { QueueEvents, type Worker } from "bullmq";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createRedis } from "../src/queue/connection.js";
import { createHeartbeatWorker, HEARTBEAT_QUEUE, type PingData, type PongResult } from "../src/queue/heartbeat.js";
import { testApp } from "./helpers.js";

/**
 * End-to-end over the real Redis: the API enqueues, an in-process Worker (same code as src/worker.ts) consumes,
 * and the API reads the result back. QueueEvents lets the test await completion instead of polling.
 */
describe("heartbeat jobs", () => {
  let app: FastifyInstance;
  let worker: Worker<PingData, PongResult>;
  let events: QueueEvents;

  beforeAll(async () => {
    app = await testApp();
    await app.heartbeatQueue.obliterate({ force: true }); // start from an empty queue
    worker = createHeartbeatWorker(createRedis(app.config.REDIS_URL));
    events = new QueueEvents(HEARTBEAT_QUEUE, { connection: createRedis(app.config.REDIS_URL) });
    await Promise.all([worker.waitUntilReady(), events.waitUntilReady()]);
  });
  afterAll(async () => {
    await events.close();
    await worker.close();
    await app.close();
  });

  it("POST /jobs/ping enqueues and the worker completes it", async () => {
    const posted = await app.inject({ method: "POST", url: "/jobs/ping" });
    expect(posted.statusCode).toBe(202);
    const { id } = posted.json<{ id: string }>();
    expect(id).toBeTruthy();

    const job = await app.heartbeatQueue.getJob(id);
    const result = await job!.waitUntilFinished(events, 10_000);
    expect(result.pong).toBe(true);
    expect(result.queueLatencyMs).toBeGreaterThanOrEqual(0);

    const got = await app.inject({ method: "GET", url: `/jobs/${id}` });
    expect(got.statusCode).toBe(200);
    const body = got.json<{ state: string; result: PongResult; attemptsMade: number }>();
    expect(body.state).toBe("completed");
    expect(body.result.pong).toBe(true);
    expect(body.attemptsMade).toBe(1);
  });

  it("GET /jobs/:id → 404 for an unknown job", async () => {
    const res = await app.inject({ method: "GET", url: "/jobs/does-not-exist" });
    expect(res.statusCode).toBe(404);
  });
});
