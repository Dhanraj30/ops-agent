import { Queue, Worker, type Job } from "bullmq";
import type { Redis } from "ioredis";

/**
 * The smallest possible durable job: `ping` → `pong`. It proves the Redis + BullMQ path end to end
 * (API enqueues, a separate worker process consumes, the result is readable back through the API).
 * The real workflow runner in Milestone 4 follows the same shape.
 */
export const HEARTBEAT_QUEUE = "heartbeat";

export interface PingData {
  sentAt: string; // ISO timestamp set by the producer
}
export interface PongResult {
  pong: true;
  receivedAt: string;
  queueLatencyMs: number; // time between enqueue and the worker picking it up
}

export function createHeartbeatQueue(connection: Redis): Queue<PingData, PongResult> {
  return new Queue<PingData, PongResult>(HEARTBEAT_QUEUE, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: "exponential", delay: 500 },
      removeOnComplete: { age: 3600, count: 1000 }, // keep an hour of history for inspection
      removeOnFail: { age: 24 * 3600 },
    },
  });
}

export async function processPing(job: Job<PingData, PongResult>): Promise<PongResult> {
  const receivedAt = new Date();
  return {
    pong: true,
    receivedAt: receivedAt.toISOString(),
    queueLatencyMs: receivedAt.getTime() - new Date(job.data.sentAt).getTime(),
  };
}

export function createHeartbeatWorker(connection: Redis): Worker<PingData, PongResult> {
  return new Worker<PingData, PongResult>(HEARTBEAT_QUEUE, processPing, {
    connection,
    concurrency: 5,
  });
}
